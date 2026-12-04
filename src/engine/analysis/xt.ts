import { PITCH } from '../geometry/pitch'
import type { Vec2 } from '../geometry/vec2'

/**
 * Expected-threat-style zone values (SIMULATION_ENGINE.md §6), TEAM frame
 * (attacking +x), on a coarse 12 × 8 grid.
 *
 * ASSUMPTION (D-037): the CONCEPT is expected threat from public football
 * analytics (the value of having the ball in a zone = chance it leads to a
 * goal soon). The NUMBERS here are NOT a published, data-fitted grid: they are
 * a hand-made smooth surface that grows toward the opponent goal and its
 * centre, roughly matching the shape and scale of published xT maps
 * (≈0.01 in your own half, a few hundredths at the box edge, ≈0.1+ near goal).
 */
export const XT_COLS = 12
export const XT_ROWS = 8

function surface(x: number, y: number): number {
  const d = Math.hypot(PITCH.halfLength - x, y)
  const progress = (x + PITCH.halfLength) / PITCH.length
  return 0.004 + 0.008 * progress + 0.3 * Math.exp(-d / 9)
}

/** Grid values, row-major: XT_GRID[row][col], row 0 at y = −34, col 0 at x = −52.5. */
export const XT_GRID: readonly (readonly number[])[] = Array.from({ length: XT_ROWS }, (_, r) =>
  Array.from({ length: XT_COLS }, (_, c) => {
    const x = -PITCH.halfLength + (c + 0.5) * (PITCH.length / XT_COLS)
    const y = -PITCH.halfWidth + (r + 0.5) * (PITCH.width / XT_ROWS)
    return surface(x, y)
  }),
)

/** xT of the zone containing a team-frame point (clamped to the pitch). */
export function xtAt(p: Vec2): number {
  const c = Math.min(XT_COLS - 1, Math.max(0, Math.floor(((p.x + PITCH.halfLength) / PITCH.length) * XT_COLS)))
  const r = Math.min(XT_ROWS - 1, Math.max(0, Math.floor(((p.y + PITCH.halfWidth) / PITCH.width) * XT_ROWS)))
  return XT_GRID[r]?.[c] ?? 0
}

/**
 * What it costs to lose the ball at a team-frame point: the threat the
 * OPPONENT would have there (the same zone seen from their frame).
 */
export function turnoverCost(p: Vec2): number {
  return xtAt({ x: -p.x, y: -p.y })
}
