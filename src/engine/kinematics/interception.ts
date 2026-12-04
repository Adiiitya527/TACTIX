import { CONFIG } from '../config'
import { add, distance, scale, sub, type Vec2 } from '../geometry/vec2'
import { rolledDistance, timeToRoll } from './ball'
import { maxAccel, maxSpeed } from './steering'

/**
 * Time for a player starting at rest to get within `reach` of a point,
 * accelerating at `accel` up to `vmax` (a trapezoidal speed profile).
 * ASSUMPTION: starts from rest and runs straight; current velocity and
 * turning are ignored, which slightly favours players already moving away.
 */
export function timeToReach(from: Vec2, to: Vec2, vmax: number, accel: number, reach = 0): number {
  const d = Math.max(0, distance(from, to) - reach)
  const dAccel = (vmax * vmax) / (2 * accel)
  if (d <= dAccel) return Math.sqrt((2 * d) / accel)
  return vmax / accel + (d - dAccel) / vmax
}

export interface Chaser {
  readonly id: number
  readonly pos: Vec2
  readonly pace: number
}

export interface RaceResult {
  /** Estimated pass completion probability, σ(margin / scale). */
  readonly p: number
  /** Smallest (opponent time − ball time) over the path, seconds. Infinity without opponents. */
  readonly margin: number
  /** Opponent achieving that margin, and where. */
  readonly threatId: number | null
  readonly threatPoint: Vec2 | null
  /** First point on the path the receiver reaches before the ball (where he meets the pass), and when. */
  readonly meetPoint: Vec2
  readonly meetTime: number
}

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z))

/**
 * Analytic interception race (SIMULATION_ENGINE.md §5). Sample points along
 * the pass; at each, compare the ball's arrival time with every opponent's
 * reaction + run time. The pass is only as safe as its tightest point.
 *
 * The receiver takes part too: he expects the pass (no reaction delay) and
 * meets it at the first point he can reach before the ball. Opponents can only
 * intercept up to that point. ASSUMPTION: a receiver always comes to meet the
 * ball; standing still and waiting is never better in this model.
 *
 * This is an ESTIMATE used for choosing passes and for the overlay. The
 * actual outcome is decided by the simulated ball and players (D-036).
 */
export function interceptionRace(origin: Vec2, target: Vec2, v0: number, opponents: readonly Chaser[], receiver?: Chaser): RaceResult {
  const c = CONFIG.interception
  const len = distance(origin, target)
  const tEnd = timeToRoll(len, v0)
  if (!Number.isFinite(tEnd) || len === 0) return { p: 0, margin: -Infinity, threatId: null, threatPoint: null, meetPoint: target, meetTime: Infinity }
  const dir = scale(sub(target, origin), 1 / len)

  let margin = Infinity
  let threatId: number | null = null
  let threatPoint: Vec2 | null = null
  const steps = Math.max(1, Math.ceil(tEnd / c.sampleDt))
  for (let k = 1; k <= steps; k++) {
    const tb = Math.min(tEnd, k * c.sampleDt)
    const point = add(origin, scale(dir, rolledDistance(tb, v0)))
    const receiverThere =
      receiver !== undefined && timeToReach(receiver.pos, point, maxSpeed(receiver.pace), maxAccel(receiver.pace), CONFIG.ball.controlRadius) <= tb
    for (const o of opponents) {
      // An opponent already within reach of the path blocks it with his body and
      // needs no reaction (a cover shadow, M5); one a step or two away is already
      // in the duel, so his delay grows smoothly with distance.
      // ASSUMPTION: full reaction delay only beyond `duelDistance` from the ball's path.
      const gap = Math.max(0, distance(o.pos, point) - CONFIG.ball.controlRadius)
      const run = timeToReach(o.pos, point, maxSpeed(o.pace), maxAccel(o.pace), CONFIG.ball.controlRadius)
      const to = c.reactionDelay * Math.min(1, gap / c.duelDistance) + run
      const m = to - tb
      // Strict < keeps the earliest point and, at equal margins, the lowest id (opponents come id-sorted).
      if (m < margin) {
        margin = m
        threatId = o.id
        threatPoint = point
      }
    }
    if (receiverThere || k === steps) {
      const p = Number.isFinite(margin) ? sigmoid(margin / c.marginScale) : 1
      return { p, margin, threatId, threatPoint, meetPoint: point, meetTime: tb }
    }
  }
  return { p: 1, margin, threatId, threatPoint, meetPoint: target, meetTime: tEnd }
}

