import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Color, Object3D, Plane, Raycaster, Vector2, Vector3, type InstancedBufferAttribute, type InstancedMesh } from 'three'
import { createInitialSnapshot, distance, playerRef, PLAYERS_PER_TEAM, type Vec2 } from '../../engine'
import { useTacticStore, type TeamConfig } from '../../state/tacticStore'
import { useUiStore } from '../../state/uiStore'
import { fromScene, headingToSceneYaw, toScene } from '../coords'
import { DRAG_THRESHOLD_M, dragToSlotOverride, dragWorldPosition } from '../interaction/drag'
import { createLiveTokens, livePosition } from './liveTokens'
import { SelectionRing } from './SelectionRing'
import { createTokenAssets, disposeTokenAssets, srgbTriplet, TOKEN } from './tokenAssets'

const COUNT = 2 * PLAYERS_PER_TEAM
const GROUND = new Plane(new Vector3(0, 1, 0), 0)

interface TokenStyle {
  readonly number: number
  readonly fill: string
  readonly ink: string
}

function styles(team: TeamConfig): TokenStyle[] {
  return team.players.map((p) => {
    const gk = p.role === 'goalkeeper'
    return { number: p.number, fill: gk ? team.kit.goalkeeper : team.kit.primary, ink: gk ? team.kit.goalkeeperInk : team.kit.ink }
  })
}

/**
 * All 22 players as instanced tokens (blob shadow, puck, facing wedge, shirt
 * number: 4 draw calls) plus the selection ring.
 *
 * Positions live in a render-local `LiveTokens` object and instance matrices
 * are written in useFrame when dirty, so dragging never goes through React or
 * Zustand (invariant 4). The store is written once, when a drag ends.
 *
 * Interaction: click a token to select it (any camera). In the edit camera,
 * press-and-drag moves the player's base slot (D-023).
 */
export function PlayerTokens() {
  const home = useTacticStore((s) => s.teams.home)
  const away = useTacticStore((s) => s.teams.away)
  const get = useThree((s) => s.get)
  const gl = useThree((s) => s.gl)

  const shadowRef = useRef<InstancedMesh>(null)
  const puckRef = useRef<InstancedMesh>(null)
  const wedgeRef = useRef<InstancedMesh>(null)
  const numberRef = useRef<InstancedMesh>(null)

  const assets = useMemo(() => createTokenAssets(COUNT), [])
  useEffect(() => () => disposeTokenAssets(assets), [assets])

  const live = useMemo(() => createLiveTokens(), [])

  // Config → live positions and per-instance colours/numbers (only when the tactic changes).
  useLayoutEffect(() => {
    const puck = puckRef.current
    const wedge = wedgeRef.current
    const num = numberRef.current
    if (!puck || !wedge || !num) return

    const snapshot = createInitialSnapshot(home, away)
    live.positions = snapshot.players.map((p) => p.pos)
    live.facings = snapshot.players.map((p) => p.facing)
    live.dirty = true

    const color = new Color()
    const cells = num.geometry.getAttribute('aCell') as InstancedBufferAttribute
    const inks = num.geometry.getAttribute('aInk') as InstancedBufferAttribute
    ;[...styles(home), ...styles(away)].forEach((style, i) => {
      puck.setColorAt(i, color.set(style.fill))
      wedge.setColorAt(i, color.set(style.fill))
      cells.setX(i, style.number)
      inks.setXYZ(i, ...srgbTriplet(style.ink))
    })
    for (const m of [puck, wedge]) if (m.instanceColor) m.instanceColor.needsUpdate = true
    cells.needsUpdate = true
    inks.needsUpdate = true
  }, [home, away, live])

  // Live positions → instance matrices, only when something moved.
  const dummy = useMemo(() => new Object3D(), [])
  useFrame(() => {
    const meshes = [shadowRef.current, puckRef.current, wedgeRef.current, numberRef.current]
    const [shadow, puck, wedge, num] = meshes
    if (!live.dirty || !shadow || !puck || !wedge || !num) return
    live.dirty = false

    for (let i = 0; i < COUNT; i++) {
      const pos = livePosition(live, i)
      if (!pos) continue
      const [x, , z] = toScene(pos)

      dummy.rotation.set(0, 0, 0)
      dummy.position.set(x, TOKEN.groundGap, z)
      dummy.updateMatrix()
      shadow.setMatrixAt(i, dummy.matrix)

      dummy.position.set(x, TOKEN.groundGap + TOKEN.puckHeight / 2, z)
      dummy.updateMatrix()
      puck.setMatrixAt(i, dummy.matrix)

      // Numbers stay screen-upright (engine +y up) whatever the facing.
      dummy.position.set(x, TOKEN.groundGap + TOKEN.puckHeight + 0.005, z)
      dummy.updateMatrix()
      num.setMatrixAt(i, dummy.matrix)

      dummy.position.set(x, TOKEN.groundGap + 0.01, z)
      dummy.rotation.set(0, headingToSceneYaw(live.facings[i] ?? 0), 0)
      dummy.updateMatrix()
      wedge.setMatrixAt(i, dummy.matrix)
    }
    for (const m of [shadow, puck, wedge, num]) {
      m.instanceMatrix.needsUpdate = true
      m.computeBoundingSphere()
    }
  })

  // --- Picking and dragging -------------------------------------------------

  const raycaster = useMemo(() => new Raycaster(), [])
  /** Ground point (engine coords) under a client-space pointer position. */
  const groundAt = (clientX: number, clientY: number): Vec2 | null => {
    const rect = gl.domElement.getBoundingClientRect()
    const ndc = new Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    raycaster.setFromCamera(ndc, get().camera)
    const hit = raycaster.ray.intersectPlane(GROUND, new Vector3())
    return hit ? fromScene(hit.x, hit.z) : null
  }

  const setCursor = (c: string) => {
    gl.domElement.style.cursor = c
  }

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    const id = e.instanceId
    if (id === undefined || e.button !== 0) return
    e.stopPropagation()
    useUiStore.getState().selectPlayer(id)
    if (useUiStore.getState().cameraMode !== 'edit') return

    const start = livePosition(live, id)
    const hit = e.ray.intersectPlane(GROUND, new Vector3())
    if (!start || !hit) return
    const pressPoint = fromScene(hit.x, hit.z)
    const grabOffset = { x: pressPoint.x - start.x, y: pressPoint.y - start.y }
    let dragging = false

    const onMove = (ev: PointerEvent) => {
      const ground = groundAt(ev.clientX, ev.clientY)
      if (!ground) return
      if (!dragging && distance(ground, pressPoint) < DRAG_THRESHOLD_M) return
      dragging = true
      setCursor('grabbing')
      live.drag = { id, pos: dragWorldPosition(ground, grabOffset) }
      live.dirty = true
    }
    const finish = (commit: boolean) => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('keydown', onKey)
      const drag = live.drag
      live.drag = null
      live.dirty = true
      setCursor('')
      if (commit && dragging && drag) {
        const { side, slotIndex } = playerRef(id)
        useTacticStore.getState().setSlotOverride(side, slotIndex, dragToSlotOverride(drag.pos, side))
      }
    }
    const onUp = () => finish(true)
    const onCancel = () => finish(false)
    // Escape aborts a drag and snaps the token back.
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') finish(false)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('keydown', onKey)
  }

  const onPointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    if (!live.drag) setCursor(useUiStore.getState().cameraMode === 'edit' ? 'grab' : 'pointer')
  }
  const onPointerOut = () => {
    if (!live.drag) setCursor('')
  }

  return (
    <group>
      <instancedMesh ref={shadowRef} args={[assets.shadowGeometry, assets.shadowMaterial, COUNT]} renderOrder={1} />
      <instancedMesh ref={wedgeRef} args={[assets.wedgeGeometry, assets.wedgeMaterial, COUNT]} />
      <instancedMesh
        ref={puckRef}
        args={[assets.puckGeometry, assets.puckMaterial, COUNT]}
        onPointerDown={onPointerDown}
        onPointerOver={onPointerOver}
        onPointerOut={onPointerOut}
      />
      <instancedMesh ref={numberRef} args={[assets.numberGeometry, assets.numberMaterial, COUNT]} renderOrder={2} />
      <SelectionRing live={live} />
    </group>
  )
}
