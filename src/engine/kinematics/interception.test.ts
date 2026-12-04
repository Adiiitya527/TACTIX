import { describe, expect, it } from 'vitest'
import { distance } from '../geometry/vec2'
import { passLaunchSpeed } from './ball'
import { interceptionRace, timeToReach } from './interception'

const origin = { x: 0, y: 0 }
const target = { x: 25, y: 0 }
const v0 = passLaunchSpeed(25, 9)

describe('timeToReach', () => {
  it('is zero within reach and grows with distance', () => {
    expect(timeToReach({ x: 0, y: 0 }, { x: 0.5, y: 0 }, 7, 4, 1)).toBe(0)
    expect(timeToReach({ x: 0, y: 0 }, { x: 10, y: 0 }, 7, 4)).toBeLessThan(timeToReach({ x: 0, y: 0 }, { x: 20, y: 0 }, 7, 4))
  })

  it('follows accelerate-then-cruise', () => {
    // 4 m/s² to 8 m/s takes 2 s and 8 m; the remaining 12 m at 8 m/s takes 1.5 s.
    expect(timeToReach({ x: 0, y: 0 }, { x: 20, y: 0 }, 8, 4)).toBeCloseTo(3.5, 9)
  })
})

describe('interceptionRace', () => {
  it('an open pass is (almost) certain', () => {
    const r = interceptionRace(origin, target, v0, [])
    expect(r.p).toBe(1)
    expect(r.threatId).toBeNull()
  })

  it('an opponent standing in the lane makes the pass very unlikely', () => {
    const r = interceptionRace(origin, target, v0, [{ id: 12, pos: { x: 10, y: 0.5 }, pace: 0.5 }])
    expect(r.p).toBeLessThan(0.1)
    expect(r.threatId).toBe(12)
  })

  it('a distant opponent barely matters', () => {
    const r = interceptionRace(origin, target, v0, [{ id: 12, pos: { x: 10, y: 25 }, pace: 0.5 }])
    expect(r.p).toBeGreaterThan(0.95)
  })

  it('a faster opponent is more dangerous', () => {
    const at = { x: 12, y: 6 }
    const slow = interceptionRace(origin, target, v0, [{ id: 12, pos: at, pace: 0 }])
    const fast = interceptionRace(origin, target, v0, [{ id: 12, pos: at, pace: 1 }])
    expect(fast.p).toBeLessThan(slow.p)
  })

  it('a receiver coming to meet the ball cuts off opponents behind the meet point', () => {
    const behindReceiver = [{ id: 12, pos: { x: 24, y: 2 }, pace: 0.5 }]
    const receiver = { id: 3, pos: { x: 20, y: 0 }, pace: 0.5 }
    const without = interceptionRace(origin, target, v0, behindReceiver)
    const withReceiver = interceptionRace(origin, target, v0, behindReceiver, receiver)
    expect(withReceiver.p).toBeGreaterThan(without.p)
    expect(distance(origin, withReceiver.meetPoint)).toBeLessThan(25)
  })

  it('at equal margins the lower id is the threat (order-independent)', () => {
    const a = { id: 13, pos: { x: 10, y: 4 }, pace: 0.5 }
    const b = { id: 14, pos: { x: 10, y: -4 }, pace: 0.5 }
    expect(interceptionRace(origin, target, v0, [a, b]).threatId).toBe(13)
  })
})
