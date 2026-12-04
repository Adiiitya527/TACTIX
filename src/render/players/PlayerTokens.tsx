import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import {
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  InstancedBufferAttribute,
  type InstancedMesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  ShaderMaterial,
} from 'three'
import { createInitialSnapshot, getFormation, PLAYERS_PER_TEAM, type Formation } from '../../engine'
import { useTacticStore, type Kit } from '../../state/tacticStore'
import { headingToSceneYaw, toScene } from '../coords'
import { ATLAS_GRID, createNumberAtlas } from './numberAtlas'

const COUNT = 2 * PLAYERS_PER_TEAM

// ASSUMPTION: token sizes are for readability at full-pitch zoom, not to scale
// (a real player's footprint is ~0.5 m).
const PUCK_RADIUS = 1.35
const PUCK_HEIGHT = 0.3
const GROUND_GAP = 0.02
const NUMBER_SIZE = 2.3
const SHADOW_RADIUS = 1.75
const WEDGE_INNER = 1.45
const WEDGE_TIP = 2.2
const WEDGE_HALF_WIDTH = 0.6

/** Builds a flat shape in engine-like (x, y) coords and lays it on the scene ground (XZ). */
function layFlat<T extends PlaneGeometry | ShapeGeometry | CircleGeometry>(g: T): T {
  // rotateX(−π/2) maps local (x, y, 0) → (x, 0, −y): exactly toScene's mapping.
  g.rotateX(-Math.PI / 2)
  return g
}

function makeWedgeGeometry(): ShapeGeometry {
  const s = new Shape()
  s.moveTo(WEDGE_INNER, -WEDGE_HALF_WIDTH)
  s.lineTo(WEDGE_TIP, 0)
  s.lineTo(WEDGE_INNER, WEDGE_HALF_WIDTH)
  s.closePath()
  return layFlat(new ShapeGeometry(s))
}

function makeNumberMaterial(atlas: ReturnType<typeof createNumberAtlas>): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uAtlas: { value: atlas } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float aCell;
      attribute vec3 aInk;
      varying vec2 vUv;
      varying vec3 vInk;
      void main() {
        float grid = ${ATLAS_GRID.toFixed(1)};
        float col = mod(aCell, grid);
        float row = floor(aCell / grid);
        vUv = (uv + vec2(col, grid - 1.0 - row)) / grid;
        vInk = aInk;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      varying vec2 vUv;
      varying vec3 vInk;
      void main() {
        float a = texture2D(uAtlas, vUv).a;
        if (a < 0.04) discard;
        // aInk is already sRGB, and this material skips colour management on purpose.
        gl_FragColor = vec4(vInk, a);
      }
    `,
  })
}

function srgbTriplet(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

interface TokenStyle {
  readonly number: number
  readonly fill: string
  readonly ink: string
}

function styles(formation: Formation, kit: Kit): TokenStyle[] {
  return formation.slots.map((s) => {
    const gk = s.role === 'goalkeeper'
    return { number: s.number, fill: gk ? kit.goalkeeper : kit.primary, ink: gk ? kit.goalkeeperInk : kit.ink }
  })
}

/**
 * All 22 players as instanced tokens: blob shadow, puck, facing wedge and
 * shirt number (4 draw calls in total).
 *
 * M1 renders the static initial snapshot and rewrites instance matrices only
 * when the tactic changes. From M3 the matrices are written every frame in
 * useFrame from the interpolated runner snapshot (never through React state).
 */
export function PlayerTokens() {
  const homeFormationId = useTacticStore((s) => s.teams.home.formationId)
  const awayFormationId = useTacticStore((s) => s.teams.away.formationId)
  const homeKit = useTacticStore((s) => s.teams.home.kit)
  const awayKit = useTacticStore((s) => s.teams.away.kit)

  const shadowRef = useRef<InstancedMesh>(null)
  const puckRef = useRef<InstancedMesh>(null)
  const wedgeRef = useRef<InstancedMesh>(null)
  const numberRef = useRef<InstancedMesh>(null)

  const assets = useMemo(() => {
    const atlas = createNumberAtlas()
    const numberGeometry = layFlat(new PlaneGeometry(NUMBER_SIZE, NUMBER_SIZE))
    numberGeometry.setAttribute('aCell', new InstancedBufferAttribute(new Float32Array(COUNT), 1))
    numberGeometry.setAttribute('aInk', new InstancedBufferAttribute(new Float32Array(COUNT * 3), 3))
    return {
      atlas,
      shadowGeometry: layFlat(new CircleGeometry(SHADOW_RADIUS, 32)),
      shadowMaterial: new MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.32, depthWrite: false }),
      puckGeometry: new CylinderGeometry(PUCK_RADIUS, PUCK_RADIUS, PUCK_HEIGHT, 40),
      puckMaterial: new MeshStandardMaterial({ roughness: 0.55, metalness: 0 }),
      wedgeGeometry: makeWedgeGeometry(),
      wedgeMaterial: new MeshBasicMaterial({ side: DoubleSide }),
      numberGeometry,
      numberMaterial: makeNumberMaterial(atlas),
    }
  }, [])

  useEffect(
    () => () => {
      for (const v of Object.values(assets)) v.dispose()
    },
    [assets],
  )

  useLayoutEffect(() => {
    const shadow = shadowRef.current
    const puck = puckRef.current
    const wedge = wedgeRef.current
    const num = numberRef.current
    if (!shadow || !puck || !wedge || !num) return

    const home = getFormation(homeFormationId)
    const away = getFormation(awayFormationId)
    const snapshot = createInitialSnapshot(home, away)
    const tokenStyles = [...styles(home, homeKit), ...styles(away, awayKit)]

    const dummy = new Object3D()
    const color = new Color()
    const cells = num.geometry.getAttribute('aCell') as InstancedBufferAttribute
    const inks = num.geometry.getAttribute('aInk') as InstancedBufferAttribute

    snapshot.players.forEach((p, i) => {
      const style = tokenStyles[i]
      if (!style) return
      const [x, , z] = toScene(p.pos)

      dummy.rotation.set(0, 0, 0)
      dummy.position.set(x, GROUND_GAP, z)
      dummy.updateMatrix()
      shadow.setMatrixAt(i, dummy.matrix)

      dummy.position.set(x, GROUND_GAP + PUCK_HEIGHT / 2, z)
      dummy.updateMatrix()
      puck.setMatrixAt(i, dummy.matrix)
      puck.setColorAt(i, color.set(style.fill))

      // Numbers stay screen-upright (engine +y up) whatever the facing.
      dummy.position.set(x, GROUND_GAP + PUCK_HEIGHT + 0.005, z)
      dummy.updateMatrix()
      num.setMatrixAt(i, dummy.matrix)
      cells.setX(i, style.number)
      inks.setXYZ(i, ...srgbTriplet(style.ink))

      dummy.position.set(x, GROUND_GAP + 0.01, z)
      dummy.rotation.set(0, headingToSceneYaw(p.facing), 0)
      dummy.updateMatrix()
      wedge.setMatrixAt(i, dummy.matrix)
      wedge.setColorAt(i, color.set(style.fill))
    })

    for (const m of [shadow, puck, wedge, num]) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
      m.computeBoundingSphere()
    }
    cells.needsUpdate = true
    inks.needsUpdate = true
  }, [homeFormationId, awayFormationId, homeKit, awayKit])

  return (
    <group>
      <instancedMesh ref={shadowRef} args={[assets.shadowGeometry, assets.shadowMaterial, COUNT]} renderOrder={1} />
      <instancedMesh ref={wedgeRef} args={[assets.wedgeGeometry, assets.wedgeMaterial, COUNT]} />
      <instancedMesh ref={puckRef} args={[assets.puckGeometry, assets.puckMaterial, COUNT]} />
      <instancedMesh ref={numberRef} args={[assets.numberGeometry, assets.numberMaterial, COUNT]} renderOrder={2} />
    </group>
  )
}
