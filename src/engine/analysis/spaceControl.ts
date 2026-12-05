import { Delaunay } from 'd3-delaunay'
import { PLAYERS_PER_TEAM } from '../formation/tactic'
import type { TeamSide } from '../geometry/frames'
import { PITCH } from '../geometry/pitch'
import type { Vec2 } from '../geometry/vec2'
import { polygonArea } from './metrics'

export interface SpaceCell {
  readonly playerId: number
  /** Convex polygon, world frame, counter-clockwise, not closed (first ≠ last). Empty if degenerate. */
  readonly polygon: readonly Vec2[]
  /** m². */
  readonly area: number
}

export interface SpaceControl {
  readonly cells: readonly SpaceCell[]
  /** Share of the pitch area nearest to each team's players, 0–1, summing to 1. */
  readonly share: Readonly<Record<TeamSide, number>>
}

/**
 * Voronoi space control (SIMULATION_ENGINE.md §9): every point of the pitch
 * belongs to the nearest player, whichever team he plays for.
 * ASSUMPTION: "nearest" is plain distance. Real pitch control weighs time to
 * reach (speed, heading, reaction) and is a post-MVP upgrade.
 *
 * Players standing on exactly the same spot share one cell; the duplicate gets
 * an empty polygon (d3-delaunay's behaviour), so areas still sum to the pitch.
 *
 * @param positions world positions indexed by global player id (home 0–10, away 11–21)
 */
export function spaceControl(positions: readonly Vec2[]): SpaceControl {
  const L = PITCH.halfLength
  const W = PITCH.halfWidth
  const delaunay = Delaunay.from(
    positions,
    (p) => p.x,
    (p) => p.y,
  )
  const voronoi = delaunay.voronoi([-L, -W, L, W])
  let home = 0
  let total = 0
  const cells = positions.map((_, id): SpaceCell => {
    const raw = voronoi.cellPolygon(id)
    // d3 closes the ring (first point repeated); drop the repeat.
    const polygon: Vec2[] = raw ? raw.slice(0, -1).map(([x, y]) => ({ x: x ?? 0, y: y ?? 0 })) : []
    const area = polygon.length >= 3 ? Math.abs(polygonArea(polygon)) : 0
    total += area
    if (id < PLAYERS_PER_TEAM) home += area
    return { playerId: id, polygon, area }
  })
  const h = total > 0 ? home / total : 0.5
  return { cells, share: { home: h, away: 1 - h } }
}
