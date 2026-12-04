import { describe, expect, it } from 'vitest'
import {
  add,
  angleOf,
  approxEquals,
  clampLength,
  cross,
  distance,
  dot,
  fromAngle,
  length,
  lerp,
  normalize,
  rotate,
  rotate180,
  scale,
  sub,
  vec2,
  ZERO,
} from './vec2'

describe('vec2', () => {
  it('adds, subtracts and scales', () => {
    expect(add(vec2(1, 2), vec2(3, -5))).toEqual({ x: 4, y: -3 })
    expect(sub(vec2(1, 2), vec2(3, -5))).toEqual({ x: -2, y: 7 })
    expect(scale(vec2(1.5, -2), 2)).toEqual({ x: 3, y: -4 })
  })

  it('does not mutate inputs', () => {
    const a = vec2(1, 1)
    add(a, vec2(5, 5))
    scale(a, 10)
    expect(a).toEqual({ x: 1, y: 1 })
  })

  it('computes dot, cross, length and distance', () => {
    expect(dot(vec2(1, 2), vec2(3, 4))).toBe(11)
    expect(cross(vec2(1, 0), vec2(0, 1))).toBe(1)
    expect(cross(vec2(0, 1), vec2(1, 0))).toBe(-1)
    expect(length(vec2(3, 4))).toBe(5)
    expect(distance(vec2(1, 1), vec2(4, 5))).toBe(5)
  })

  it('normalises, and maps the zero vector to zero instead of NaN', () => {
    expect(approxEquals(normalize(vec2(0, -7)), vec2(0, -1))).toBe(true)
    expect(length(normalize(vec2(3, 4)))).toBeCloseTo(1, 12)
    expect(normalize(ZERO)).toEqual({ x: 0, y: 0 })
  })

  it('lerps', () => {
    expect(lerp(vec2(0, 0), vec2(10, -4), 0.25)).toEqual({ x: 2.5, y: -1 })
    expect(lerp(vec2(1, 2), vec2(3, 4), 0)).toEqual({ x: 1, y: 2 })
    expect(lerp(vec2(1, 2), vec2(3, 4), 1)).toEqual({ x: 3, y: 4 })
  })

  it('rotates counter-clockwise', () => {
    expect(approxEquals(rotate(vec2(1, 0), Math.PI / 2), vec2(0, 1), 1e-12)).toBe(true)
    expect(approxEquals(rotate(vec2(2, 3), Math.PI), vec2(-2, -3), 1e-12)).toBe(true)
  })

  it('rotate180 is exact and self-inverse', () => {
    const v = vec2(-30.1, 24.7)
    expect(rotate180(v)).toEqual({ x: 30.1, y: -24.7 })
    expect(rotate180(rotate180(v))).toEqual(v)
  })

  it('converts between angles and vectors', () => {
    expect(angleOf(vec2(0, 1))).toBeCloseTo(Math.PI / 2, 12)
    expect(approxEquals(fromAngle(Math.PI, 2), vec2(-2, 0), 1e-12)).toBe(true)
  })

  it('clamps length', () => {
    expect(clampLength(vec2(3, 4), 10)).toEqual({ x: 3, y: 4 })
    const c = clampLength(vec2(30, 40), 5)
    expect(approxEquals(c, vec2(3, 4), 1e-12)).toBe(true)
  })
})
