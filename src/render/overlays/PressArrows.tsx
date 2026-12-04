import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { DoubleSide, MeshBasicMaterial } from 'three'
import { add, distance, scale, sub, type PressAssignment, type Vec2 } from '../../engine'
import { useUiStore } from '../../state/uiStore'
import { buildRibbons } from '../pitch/markings'
import { livePosition } from '../players/liveTokens'
import { simHost } from '../sim/simHost'
import { DynamicGeometry } from './dynamicGeometry'

const HEIGHT = 0.024
const WIDTH = 0.35
const HEAD_LENGTH = 1.6
const HEAD_HALF_WIDTH = 1
/** Pressers only: the carrier presser plus at most counterMax − 1 lane blockers. */
const MAX_ARROWS = 6
const CARRIER_COLOR = '#e5484d'
const LANE_COLOR = '#f5a524'

/** Shaft plus an open arrowhead, as polylines in world metres. */
function arrow(from: Vec2, to: Vec2): { points: Vec2[]; closed: false }[] {
  const len = distance(from, to)
  if (len < 0.5) return []
  const dir = scale(sub(to, from), 1 / len)
  const perp = { x: -dir.y, y: dir.x }
  const back = sub(to, scale(dir, Math.min(HEAD_LENGTH, len / 2)))
  return [
    { points: [from, to], closed: false },
    { points: [add(back, scale(perp, HEAD_HALF_WIDTH)), to, add(back, scale(perp, -HEAD_HALF_WIDTH))], closed: false },
  ]
}

/**
 * Pressing overlay (M5): an arrow from each presser (where he is drawn now) to
 * the point the Hungarian assignment sent him to: red for the player pressing
 * the ball, amber for players blocking passing lanes (cover shadow). Arrows
 * show the current tick's assignment; there is no history.
 */
export function PressArrows() {
  const on = useUiStore((s) => s.overlays.press)
  const arrows = useMemo(
    () =>
      Array.from({ length: MAX_ARROWS }, () => ({
        geom: new DynamicGeometry(10, 18), // shaft 4 + head 6 vertices; 6 + 12 indices
        mat: new MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, side: DoubleSide }),
      })),
    [],
  )
  useEffect(
    () => () => {
      for (const a of arrows) {
        a.geom.geometry.dispose()
        a.mat.dispose()
      }
    },
    [arrows],
  )

  useFrame(() => {
    const s = simHost.runner?.current
    const assignments: readonly PressAssignment[] = on && s ? s.pressAssignments : []
    for (const [i, a] of arrows.entries()) {
      const job = assignments[i]
      const from = job && livePosition(simHost.live, job.presserId)
      if (!job || !from) {
        a.geom.clear()
        continue
      }
      const lines = arrow(from, job.point)
      if (lines.length === 0) {
        a.geom.clear()
        continue
      }
      const r = buildRibbons(lines, WIDTH, HEIGHT)
      a.geom.write(r.positions, r.indices)
      a.mat.color.set(job.kind === 'carrier' ? CARRIER_COLOR : LANE_COLOR)
    }
  })

  return (
    <group>
      {arrows.map((a, i) => (
        <mesh key={i} geometry={a.geom.geometry} material={a.mat} frustumCulled={false} renderOrder={1} />
      ))}
    </group>
  )
}
