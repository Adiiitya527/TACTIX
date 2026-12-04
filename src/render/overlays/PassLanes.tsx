import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { Color, DoubleSide, MeshBasicMaterial } from 'three'
import type { PassOption, Vec2 } from '../../engine'
import { useUiStore } from '../../state/uiStore'
import { buildRibbons } from '../pitch/markings'
import { simHost } from '../sim/simHost'
import { DynamicGeometry } from './dynamicGeometry'

const HEIGHT = 0.021
const MAX_LANES = 10
const WIDTH = 0.3
const BEST_WIDTH = 0.6

// Colour scale for completion probability: red (likely lost) → amber → green (safe).
const RED = new Color('#e5484d')
const AMBER = new Color('#f5a524')
const GREEN = new Color('#46a758')

function laneColor(p: number, out: Color): Color {
  return p < 0.5 ? out.copy(RED).lerp(AMBER, p / 0.5) : out.copy(AMBER).lerp(GREEN, (p - 0.5) / 0.5)
}

/**
 * Passing-lanes overlay (M4): a line from the ball to each of the carrier's
 * options, coloured by the estimated completion probability p from the
 * interception race. The best-scoring option is drawn thicker. While a pass
 * travels, its path is drawn in white. In scrub mode the possession team's
 * player nearest the ball is treated as the carrier.
 */
export function PassLanes() {
  const on = useUiStore((s) => s.overlays.passes)
  const lanes = useMemo(
    () =>
      Array.from({ length: MAX_LANES + 1 }, () => ({
        geom: new DynamicGeometry(4, 6),
        mat: new MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, side: DoubleSide }),
      })),
    [],
  )
  useEffect(
    () => () => {
      for (const l of lanes) {
        l.geom.geometry.dispose()
        l.mat.dispose()
      }
    },
    [lanes],
  )

  useFrame(() => {
    const s = simHost.runner?.current
    const options: readonly PassOption[] = on && s ? s.passOptions : []
    const from: Vec2 = simHost.liveBall
    for (const [i, lane] of lanes.entries()) {
      if (i === MAX_LANES) {
        // The pass in flight, if any.
        const pass = on && s?.ball.mode === 'inFlight' ? s.pass : null
        if (pass) {
          const r = buildRibbons([{ points: [pass.origin, pass.target], closed: false }], WIDTH, HEIGHT)
          lane.geom.write(r.positions, r.indices)
          lane.mat.color.set('#ffffff')
        } else lane.geom.clear()
        continue
      }
      const o = options[i]
      if (!o) {
        lane.geom.clear()
        continue
      }
      const r = buildRibbons([{ points: [from, o.target], closed: false }], i === 0 ? BEST_WIDTH : WIDTH, HEIGHT)
      lane.geom.write(r.positions, r.indices)
      laneColor(o.p, lane.mat.color)
    }
  })

  return (
    <group>
      {lanes.map((l, i) => (
        <mesh key={i} geometry={l.geom.geometry} material={l.mat} frustumCulled={false} renderOrder={1} />
      ))}
    </group>
  )
}
