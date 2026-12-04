import { describe, expect, it } from 'vitest'
import { getFormation } from '../formation/presets'
import { opponentOf, teamToWorld, teamToWorldAngle, worldToTeam, wrapAngle } from './frames'

describe('frames', () => {
  it('home team frame is the world frame', () => {
    expect(teamToWorld({ x: -30, y: -24 }, 'home')).toEqual({ x: -30, y: -24 })
  })

  it('away team frame is the world rotated 180°', () => {
    expect(teamToWorld({ x: -30, y: -24 }, 'away')).toEqual({ x: 30, y: 24 })
  })

  it('places each right-back on the correct world side', () => {
    const rb = getFormation('4-3-3').slots.find((s) => s.label === 'RB')
    expect(rb).toBeDefined()
    if (!rb) return
    // The team's right is −y in its own frame.
    expect(rb.position.y).toBeLessThan(0)

    // Home attacks +x (right on screen), defends the left half; his right is the bottom touchline (−y).
    const home = teamToWorld(rb.position, 'home')
    expect(home.x).toBeLessThan(0)
    expect(home.y).toBeLessThan(0)

    // Away attacks −x (left on screen), defends the right half; facing −x his right hand points to +y (top).
    const away = teamToWorld(rb.position, 'away')
    expect(away.x).toBeGreaterThan(0)
    expect(away.y).toBeGreaterThan(0)
  })

  it('is a rotation, not a reflection: handedness is preserved', () => {
    // Going "forward" then "right" must be a clockwise turn in both frames.
    const forward = { x: 1, y: 0 }
    const right = { x: 0, y: -1 }
    for (const side of ['home', 'away'] as const) {
      const f = teamToWorld(forward, side)
      const r = teamToWorld(right, side)
      expect(f.x * r.y - f.y * r.x).toBe(-1)
    }
  })

  it('round-trips team → world → team as identity', () => {
    const points = [
      { x: 0, y: 0 },
      { x: -49, y: 0 },
      { x: 12.25, y: -33.9 },
      { x: -52.5, y: 34 },
    ]
    for (const side of ['home', 'away'] as const) {
      for (const p of points) {
        expect(worldToTeam(teamToWorld(p, side), side)).toEqual(p)
      }
    }
  })

  it('rotates headings by π for the away team', () => {
    expect(teamToWorldAngle(0, 'home')).toBe(0)
    expect(teamToWorldAngle(0, 'away')).toBeCloseTo(Math.PI, 12)
    expect(teamToWorldAngle(Math.PI / 2, 'away')).toBeCloseTo(-Math.PI / 2, 12)
  })

  it('wraps angles into (−π, π]', () => {
    expect(wrapAngle(3 * Math.PI)).toBeCloseTo(Math.PI, 12)
    expect(wrapAngle(-Math.PI)).toBeCloseTo(Math.PI, 12)
    expect(wrapAngle(0.5)).toBe(0.5)
  })

  it('knows the opponent', () => {
    expect(opponentOf('home')).toBe('away')
    expect(opponentOf('away')).toBe('home')
  })
})
