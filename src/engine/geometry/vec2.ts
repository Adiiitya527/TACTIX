/**
 * Immutable 2D vector maths. All engine positions are Vec2 in metres.
 * Functions never mutate their inputs and always return new objects.
 */
export interface Vec2 {
  readonly x: number
  readonly y: number
}

export const ZERO: Vec2 = Object.freeze({ x: 0, y: 0 })

export function vec2(x: number, y: number): Vec2 {
  return { x, y }
}

export function add(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y }
}

export function sub(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y }
}

export function scale(v: Vec2, k: number): Vec2 {
  return { x: v.x * k, y: v.y * k }
}

export function negate(v: Vec2): Vec2 {
  return { x: -v.x, y: -v.y }
}

export function dot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y
}

/** z-component of the 3D cross product; > 0 when b is counter-clockwise from a. */
export function cross(a: Vec2, b: Vec2): number {
  return a.x * b.y - a.y * b.x
}

export function lengthSq(v: Vec2): number {
  return v.x * v.x + v.y * v.y
}

export function length(v: Vec2): number {
  return Math.hypot(v.x, v.y)
}

export function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

/** Unit vector in the direction of v. The zero vector normalises to zero (no NaN). */
export function normalize(v: Vec2): Vec2 {
  const len = length(v)
  return len === 0 ? ZERO : { x: v.x / len, y: v.y / len }
}

export function lerp(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

/** Counter-clockwise rotation by `angle` radians. */
export function rotate(v: Vec2, angle: number): Vec2 {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c }
}

/** Exact 180° rotation (no trig, so no rounding error): (x, y) → (−x, −y). */
export function rotate180(v: Vec2): Vec2 {
  return negate(v)
}

/** Angle of v in radians, counter-clockwise from +x, in (−π, π]. */
export function angleOf(v: Vec2): number {
  return Math.atan2(v.y, v.x)
}

export function fromAngle(angle: number, len = 1): Vec2 {
  return { x: Math.cos(angle) * len, y: Math.sin(angle) * len }
}

/** Scales v down so its length is at most `max`. */
export function clampLength(v: Vec2, max: number): Vec2 {
  const lenSq = lengthSq(v)
  if (lenSq <= max * max) return v
  return scale(v, max / Math.sqrt(lenSq))
}

export function approxEquals(a: Vec2, b: Vec2, eps = 1e-9): boolean {
  return Math.abs(a.x - b.x) <= eps && Math.abs(a.y - b.y) <= eps
}
