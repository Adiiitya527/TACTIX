import { describe, expect, it } from 'vitest'
import { clampToPitch, isInsidePitch, LANES, laneOf, PITCH } from './pitch'

describe('pitch', () => {
  it('is 105 × 68 m with origin at the centre spot', () => {
    expect(PITCH.length).toBe(105)
    expect(PITCH.width).toBe(68)
    expect(PITCH.halfLength * 2).toBe(PITCH.length)
    expect(PITCH.halfWidth * 2).toBe(PITCH.width)
  })

  it('derives box widths from the goal width (Law 1)', () => {
    expect(PITCH.penaltyAreaWidth).toBeCloseTo(PITCH.goalWidth + 2 * 16.5, 10)
    expect(PITCH.goalAreaWidth).toBeCloseTo(PITCH.goalWidth + 2 * 5.5, 10)
  })

  it('tests containment, boundary inclusive', () => {
    expect(isInsidePitch({ x: 52.5, y: -34 })).toBe(true)
    expect(isInsidePitch({ x: 52.6, y: 0 })).toBe(false)
    expect(clampToPitch({ x: 60, y: -40 })).toEqual({ x: 52.5, y: -34 })
  })

  it('has 5 contiguous lanes covering the full width', () => {
    expect(LANES).toHaveLength(5)
    expect(LANES[0]?.minY).toBe(-PITCH.halfWidth)
    expect(LANES[4]?.maxY).toBe(PITCH.halfWidth)
    for (let i = 1; i < LANES.length; i++) {
      expect(LANES[i]?.minY).toBe(LANES[i - 1]?.maxY)
    }
  })

  it('is symmetric: half-spaces mirror each other', () => {
    const [rw, rhs, c, lhs, lw] = LANES
    expect(rw?.maxY).toBe(-(lw?.minY ?? NaN))
    expect(rhs?.minY).toBe(-(lhs?.maxY ?? NaN))
    expect(c?.minY).toBe(-(c?.maxY ?? NaN))
  })

  it('maps team-frame y to lanes (right is −y)', () => {
    expect(laneOf(-30)).toBe('rightWing')
    expect(laneOf(-15)).toBe('rightHalfSpace')
    expect(laneOf(0)).toBe('centre')
    expect(laneOf(15)).toBe('leftHalfSpace')
    expect(laneOf(30)).toBe('leftWing')
    expect(laneOf(34)).toBe('leftWing')
    expect(laneOf(-99)).toBe('rightWing')
  })
})
