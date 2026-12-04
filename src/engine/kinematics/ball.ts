import { CONFIG } from '../config'
import { add, length, scale, type Vec2 } from '../geometry/vec2'

/**
 * Ground-ball kinematics (SIMULATION_ENGINE.md §4). A rolling ball loses speed
 * at a constant rate `a` (rolling resistance), so after launch at v0:
 *   s(t) = v0·t − ½·a·t²  until it stops at t = v0 / a, s = v0² / (2a).
 * ASSUMPTION: constant deceleration, no air drag, no bounce, no spin.
 */

/** Launch speed so a pass of `distance` arrives at `arrivalSpeed`: v0² = v² + 2·a·d. */
export function passLaunchSpeed(distance: number, arrivalSpeed: number, decel: number = CONFIG.ball.rollingDecel): number {
  return Math.min(CONFIG.ball.maxPassSpeed, Math.sqrt(arrivalSpeed * arrivalSpeed + 2 * decel * distance))
}

/** Distance rolled after t seconds from v0 (stays at the stopping distance afterwards). */
export function rolledDistance(t: number, v0: number, decel: number = CONFIG.ball.rollingDecel): number {
  const tStop = v0 / decel
  const tc = Math.min(Math.max(0, t), tStop)
  return v0 * tc - 0.5 * decel * tc * tc
}

/** Time for a ball launched at v0 to roll `distance`; Infinity if it stops short. */
export function timeToRoll(distance: number, v0: number, decel: number = CONFIG.ball.rollingDecel): number {
  const disc = v0 * v0 - 2 * decel * distance
  if (disc < 0) return Infinity
  return (v0 - Math.sqrt(disc)) / decel
}

/**
 * One fixed step of a rolling ball. Exact for constant deceleration: speed
 * drops by a·dt (not below zero) and the ball moves by the average speed.
 */
export function rollBall(pos: Vec2, vel: Vec2, dt: number, decel: number = CONFIG.ball.rollingDecel): { pos: Vec2; vel: Vec2 } {
  const speed = length(vel)
  if (speed === 0) return { pos, vel }
  const tMove = Math.min(dt, speed / decel)
  const newSpeed = Math.max(0, speed - decel * dt)
  const dir = scale(vel, 1 / speed)
  const travelled = speed * tMove - 0.5 * decel * tMove * tMove
  return { pos: add(pos, scale(dir, travelled)), vel: scale(dir, newSpeed) }
}
