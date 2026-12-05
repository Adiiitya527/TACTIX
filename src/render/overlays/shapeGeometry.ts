import { CONFIG, convexHull, groupByDepth, worldToTeam, type TeamSide, type Vec2 } from '../../engine'
import { toScene } from '../coords'
import type { Polyline } from '../pitch/markings'

/**
 * Lines of a team's shape as polylines (world frame): outfield players grouped
 * by depth in the team frame (CONFIG.lineGap), each group joined touchline to
 * touchline. Single-player "lines" are skipped: there is nothing to join.
 */
export function teamLinePolylines(outfieldWorld: readonly Vec2[], side: TeamSide): Polyline[] {
  const team = outfieldWorld.map((p) => worldToTeam(p, side))
  return groupByDepth(
    team.map((p) => p.x),
    CONFIG.lineGap,
  )
    .filter((g) => g.length >= 2)
    .map((g) => ({
      points: [...g].sort((a, b) => (team[a]?.y ?? 0) - (team[b]?.y ?? 0)).map((i) => outfieldWorld[i] as Vec2),
      closed: false,
    }))
}

/** Convex hull of the outfield players (world frame, CCW), or [] if degenerate. */
export function teamHull(outfieldWorld: readonly Vec2[]): Vec2[] {
  const hull = convexHull(outfieldWorld)
  return hull.length >= 3 ? hull : []
}

/** Triangle-fan fill of a convex polygon, in scene space. */
export function convexFill(poly: readonly Vec2[], height: number): { positions: Float32Array; indices: Uint32Array } {
  const positions = new Float32Array(poly.length * 3)
  poly.forEach((p, i) => positions.set(toScene(p, height), i * 3))
  const indices: number[] = []
  for (let i = 1; i + 1 < poly.length; i++) indices.push(0, i, i + 1)
  return { positions, indices: new Uint32Array(indices) }
}

/** Several convex polygons filled into one buffer (one draw call), in scene space. */
export function convexFills(polys: readonly (readonly Vec2[])[], height: number): { positions: Float32Array; indices: Uint32Array } {
  const positions: number[] = []
  const indices: number[] = []
  for (const poly of polys) {
    if (poly.length < 3) continue
    const base = positions.length / 3
    for (const p of poly) positions.push(...toScene(p, height))
    for (let i = 1; i + 1 < poly.length; i++) indices.push(base, base + i, base + i + 1)
  }
  return { positions: new Float32Array(positions), indices: new Uint32Array(indices) }
}
