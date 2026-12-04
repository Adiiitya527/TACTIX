import { describe, expect, it } from 'vitest'
import { opponentView } from './context'

/** Away team (in the world) in a 4-4-2 mid-block; viewed by home, whose frame = world. */
const AWAY_WORLD = [
  { x: 48, y: 0 }, // GK
  { x: 20, y: 24 },
  { x: 20, y: 8 },
  { x: 20, y: -8 },
  { x: 20, y: -24 }, // back four at x = 20
  { x: 8, y: 25 },
  { x: 8, y: 8 },
  { x: 8, y: -8 },
  { x: 8, y: -25 }, // midfield four at x = 8
  { x: -4, y: 6 },
  { x: -4, y: -6 }, // strikers
]

describe('opponentView', () => {
  it('finds their back line and midfield line', () => {
    const v = opponentView(AWAY_WORLD, 'home', { x: 0, y: 0 })
    expect(v.defensiveLineX).toBe(20)
    expect(v.midfieldLineX).toBe(8)
  })

  it('offside line is the second-last opponent', () => {
    expect(opponentView(AWAY_WORLD, 'home', { x: 0, y: 0 }).offsideLimitX).toBe(20)
  })

  it('offside line is the ball if it is further forward, and never inside your own half', () => {
    expect(opponentView(AWAY_WORLD, 'home', { x: 30, y: 0 }).offsideLimitX).toBe(30)
    const deep = AWAY_WORLD.map((p, i) => (i === 0 ? p : { x: -20, y: p.y }))
    expect(opponentView(deep, 'home', { x: -30, y: 0 }).offsideLimitX).toBe(0)
  })

  it('views the opponents in the given team frame (away sees home rotated)', () => {
    const v = opponentView(AWAY_WORLD, 'away', { x: 0, y: 0 })
    // Viewing the same players through the away frame rotates them 180°: (20, 24) → (−20, −24).
    expect(v.positions[1]).toEqual({ x: -20, y: -24 })
  })
})
