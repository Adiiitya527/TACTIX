import { CONFIG } from '../config'
import { wrapAngle } from '../geometry/frames'
import { add, clampLength, length, scale, sub, type Vec2 } from '../geometry/vec2'

export interface Motion {
  readonly pos: Vec2
  readonly vel: Vec2
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Top repositioning speed (m/s) from pace 0–1. */
export function maxSpeed(pace: number): number {
  const c = CONFIG.steering
  return lerp(c.maxSpeedSlow, c.maxSpeedFast, pace)
}

/** Acceleration and braking limit (m/s²) from pace 0–1. */
export function maxAccel(pace: number): number {
  const c = CONFIG.steering
  return lerp(c.maxAccelSlow, c.maxAccelFast, pace)
}

/**
 * Arrive steering (SIMULATION_ENGINE.md §3). The desired speed is the lower of
 * the top speed and the speed from which the player can still brake to a stop
 * at the target (v = √(2·a·d)), so he decelerates smoothly and never overshoots.
 * Velocity changes are capped by the acceleration limit.
 */
export function arrive(m: Motion, target: Vec2, speedCap: number, accelCap: number, dt: number): Motion {
  const c = CONFIG.steering
  const toTarget = sub(target, m.pos)
  const dist = length(toTarget)
  if (dist < c.snapDistance && length(m.vel) < c.snapSpeed) return { pos: target, vel: { x: 0, y: 0 } }

  // Discrete-time stopping speed: braking at `a` per tick from v covers
  // v²/(2a) + v·dt/2 before stopping, so solve v² + a·dt·v − 2·a·d = 0.
  const a = accelCap
  const brakeSpeed = (-a * dt + Math.sqrt(a * a * dt * dt + 8 * a * dist)) / 2
  const desiredSpeed = Math.min(speedCap, brakeSpeed, dist / dt)
  const desired = dist > 0 ? scale(toTarget, desiredSpeed / dist) : { x: 0, y: 0 }
  const steer = clampLength(sub(desired, m.vel), accelCap * dt)
  const vel = clampLength(add(m.vel, steer), speedCap)
  const pos = add(m.pos, scale(vel, dt))
  // Safety net: if this step would carry him past the target (millimetres, on
  // the last braking tick), hold him on the target. Velocity keeps its
  // accel-capped value, so the snap above stops him next tick within the cap.
  const remaining = sub(target, pos)
  if (remaining.x * toTarget.x + remaining.y * toTarget.y < 0) return { pos: target, vel }
  return { pos, vel }
}

/**
 * Turns toward the movement direction, or toward the ball when (nearly)
 * standing still, at most `CONFIG.steering.turnRate` rad/s.
 */
export function updateFacing(facing: number, vel: Vec2, pos: Vec2, ball: Vec2, dt: number): number {
  const c = CONFIG.steering
  const speed = length(vel)
  const look = speed >= c.faceBallBelowSpeed ? vel : sub(ball, pos)
  if (length(look) < 1e-6) return facing
  const desired = Math.atan2(look.y, look.x)
  const diff = wrapAngle(desired - facing)
  const maxTurn = c.turnRate * dt
  return wrapAngle(facing + Math.max(-maxTurn, Math.min(maxTurn, diff)))
}
