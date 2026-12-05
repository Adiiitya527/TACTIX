import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { DoubleSide, MeshBasicMaterial } from 'three'
import type { PressAssignment } from '../../engine'
import { useUiStore } from '../../state/uiStore'
import { buildRibbons } from '../pitch/markings'
import { livePosition } from '../players/liveTokens'
import { simHost } from '../sim/simHost'
import { ARROW_INDICES, ARROW_VERTICES, arrowPolylines } from './arrows'
import { DynamicGeometry } from './dynamicGeometry'

const HEIGHT = 0.024
const WIDTH = 0.35
/** Pressers only: the carrier presser plus at most counterMax − 1 lane blockers. */
const MAX_ARROWS = 6
const CARRIER_COLOR = '#e5484d'
const LANE_COLOR = '#f5a524'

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
        geom: new DynamicGeometry(ARROW_VERTICES, ARROW_INDICES),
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
      const lines = arrowPolylines(from, job.point)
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
