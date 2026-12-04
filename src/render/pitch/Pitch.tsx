import { useEffect, useMemo } from 'react'
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  NearestFilter,
  RGBAFormat,
  SRGBColorSpace,
} from 'three'
import { PITCH } from '../../engine'
import { buildGoalsGeometry } from './goals'
import { buildRibbons, pitchMarkingPolylines } from './markings'

// ASSUMPTION: 20 mowing stripes across the length (5.25 m each) — a common
// groundskeeping pattern, purely cosmetic.
const STRIPES = 20
const GRASS_A = '#2c5e37'
const GRASS_B = '#295733'
const SURROUND = '#1b3622'
/** Surround drawn around the field (m): large enough to fill every camera view. */
const SURROUND_MARGIN = 60

/** Small heights (m) keep coplanar layers from z-fighting. */
const LINE_HEIGHT = 0.015

/** sRGB bytes of a '#rrggbb' colour. */
function hexBytes(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** One texel per stripe, nearest-filtered: crisp stripes in a single texture. */
function makeStripeTexture(): DataTexture {
  const data = new Uint8Array(STRIPES * 4)
  for (let i = 0; i < STRIPES; i++) {
    data.set([...hexBytes(i % 2 === 0 ? GRASS_A : GRASS_B), 255], i * 4)
  }
  const tex = new DataTexture(data, STRIPES, 1, RGBAFormat)
  tex.colorSpace = SRGBColorSpace
  tex.magFilter = NearestFilter
  tex.minFilter = NearestFilter
  tex.needsUpdate = true
  return tex
}

function makeMarkingsGeometry(): BufferGeometry {
  const { positions, indices } = buildRibbons(pitchMarkingPolylines(), PITCH.lineWidth, LINE_HEIGHT)
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(positions, 3))
  g.setIndex(new BufferAttribute(indices, 1))
  return g
}

/** Static pitch: surround, striped grass, markings and goals (4 draw calls). */
export function Pitch() {
  const stripes = useMemo(() => makeStripeTexture(), [])
  const markings = useMemo(() => makeMarkingsGeometry(), [])
  const goals = useMemo(() => buildGoalsGeometry(), [])

  useEffect(
    () => () => {
      stripes.dispose()
      markings.dispose()
      goals.dispose()
    },
    [stripes, markings, goals],
  )

  return (
    <group>
      {/* Surround: slightly below the grass. */}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.01}>
        <planeGeometry args={[PITCH.length + 2 * SURROUND_MARGIN, PITCH.width + 2 * SURROUND_MARGIN]} />
        <meshBasicMaterial color={SURROUND} />
      </mesh>

      {/* Field with mowing stripes; plane u runs along engine +x. */}
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[PITCH.length, PITCH.width]} />
        <meshBasicMaterial map={stripes} />
      </mesh>

      <mesh geometry={markings}>
        <meshBasicMaterial color="#e9efe9" />
      </mesh>

      <mesh geometry={goals}>
        <meshStandardMaterial color="#f4f6f4" roughness={0.5} />
      </mesh>
    </group>
  )
}
