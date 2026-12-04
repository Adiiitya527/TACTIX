import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CircleGeometry, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, type Group } from 'three'
import { clampToPitch } from '../../engine'
import { usePlaybackStore } from '../../state/playbackStore'
import { toScene } from '../coords'
import { useGroundPicker } from '../interaction/useGroundPicker'
import { layFlat } from '../players/tokenAssets'
import { simHost } from '../sim/simHost'

// ASSUMPTION: drawn ~6× real size (0.11 m) so it reads at full-pitch zoom, like the tokens.
const BALL_RADIUS = 0.65
/** Invisible pick sphere: easier to grab than the visible ball. */
const PICK_RADIUS = 2

interface ControlsLike {
  enabled: boolean
}

function isControls(c: unknown): c is ControlsLike {
  return typeof c === 'object' && c !== null && 'enabled' in c
}

/**
 * The ball. Scrub mode (M3): drag it anywhere and the engine re-positions both
 * teams; orbit controls (registered with `makeDefault`) pause during the drag.
 * Simulate mode (M4): the engine moves it and it cannot be dragged.
 * Its position lives in `simHost`, never in React state.
 */
export function Ball() {
  const mode = usePlaybackStore((s) => s.mode)
  const get = useThree((s) => s.get)
  const gl = useThree((s) => s.gl)
  const groundAt = useGroundPicker()
  const ref = useRef<Group>(null)

  const assets = useMemo(
    () => ({
      sphere: new SphereGeometry(BALL_RADIUS, 24, 16),
      ballMat: new MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.55 }),
      shadow: layFlat(new CircleGeometry(BALL_RADIUS * 1.1, 24)),
      shadowMat: new MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.35, depthWrite: false }),
      pick: new SphereGeometry(PICK_RADIUS, 12, 8),
      // Invisible but raycastable (a `visible={false}` mesh would not be picked).
      pickMat: new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
    }),
    [],
  )
  useEffect(
    () => () => {
      for (const v of Object.values(assets)) v.dispose()
    },
    [assets],
  )

  useFrame(() => {
    const g = ref.current
    if (g) g.position.set(...toScene(simHost.liveBall))
  })

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0 || usePlaybackStore.getState().mode !== 'scrub') return
    e.stopPropagation()
    const controls = get().controls
    const wasEnabled = isControls(controls) ? controls.enabled : false
    if (isControls(controls)) controls.enabled = false
    gl.domElement.style.cursor = 'grabbing'

    const onMove = (ev: PointerEvent) => {
      const ground = groundAt(ev.clientX, ev.clientY)
      if (ground) {
        simHost.ball = clampToPitch(ground)
        simHost.liveBall = simHost.ball
      }
    }
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      if (isControls(controls)) controls.enabled = wasEnabled
      gl.domElement.style.cursor = ''
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  if (mode === 'edit') return null
  return (
    <group ref={ref}>
      <mesh geometry={assets.shadow} material={assets.shadowMat} position={[0, 0.03, 0]} renderOrder={1} />
      <mesh geometry={assets.sphere} material={assets.ballMat} position={[0, BALL_RADIUS, 0]} />
      <mesh
        geometry={assets.pick}
        material={assets.pickMat}
        position={[0, BALL_RADIUS, 0]}
        onPointerDown={onPointerDown}
        onPointerOver={(e) => {
          if (mode !== 'scrub') return
          e.stopPropagation()
          gl.domElement.style.cursor = 'grab'
        }}
        onPointerOut={() => {
          gl.domElement.style.cursor = ''
        }}
      />
    </group>
  )
}
