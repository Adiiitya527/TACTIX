import { rotate180, type Vec2 } from './vec2'

/**
 * Team frame ↔ world frame (ARCHITECTURE.md §3).
 *
 * Every team authors its tactic as if attacking +x. The home team attacks +x
 * in the world, so its frame *is* the world frame. The away team's frame is
 * the world rotated by 180°: (x, y) → (−x, −y). That is a rotation, not a
 * mirror, so a right-back (team y < 0) stays on his team's right.
 */
export type TeamSide = 'home' | 'away'

export const TEAM_SIDES: readonly TeamSide[] = ['home', 'away']

export function opponentOf(side: TeamSide): TeamSide {
  return side === 'home' ? 'away' : 'home'
}

export function teamToWorld(v: Vec2, side: TeamSide): Vec2 {
  return side === 'home' ? v : rotate180(v)
}

/** A 180° rotation is its own inverse, so this mirrors teamToWorld. */
export function worldToTeam(v: Vec2, side: TeamSide): Vec2 {
  return side === 'home' ? v : rotate180(v)
}

/** Wraps an angle into (−π, π]. */
export function wrapAngle(a: number): number {
  const twoPi = 2 * Math.PI
  let r = a % twoPi
  if (r <= -Math.PI) r += twoPi
  if (r > Math.PI) r -= twoPi
  return r
}

/** Converts a heading (radians CCW from +x) from team frame to world frame. */
export function teamToWorldAngle(angle: number, side: TeamSide): number {
  return side === 'home' ? wrapAngle(angle) : wrapAngle(angle + Math.PI)
}

export function worldToTeamAngle(angle: number, side: TeamSide): number {
  return teamToWorldAngle(angle, side)
}
