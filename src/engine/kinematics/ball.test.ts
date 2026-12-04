import { describe, expect, it } from 'vitest'
import { CONFIG } from '../config'
import { length } from '../geometry/vec2'
import { passLaunchSpeed, rollBall, rolledDistance, timeToRoll } from './ball'

const A = CONFIG.ball.rollingDecel

describe('ground-ball kinematics', () => {
  it('launch speed makes the ball arrive at the requested speed', () => {
    const v0 = passLaunchSpeed(20, 9)
    const t = timeToRoll(20, v0)
    expect(v0 - A * t).toBeCloseTo(9, 9)
  })

  it('caps pass speed', () => {
    expect(passLaunchSpeed(500, 20)).toBe(CONFIG.ball.maxPassSpeed)
  })

  it('rolledDistance and timeToRoll are inverses', () => {
    const v0 = 14
    for (const d of [1, 10, 30, 50]) expect(rolledDistance(timeToRoll(d, v0), v0)).toBeCloseTo(d, 9)
  })

  it('a ball that cannot reach a distance never gets there', () => {
    expect(timeToRoll(1000, 10)).toBe(Infinity)
    expect(rolledDistance(100, 10)).toBeCloseTo((10 * 10) / (2 * A), 9)
  })

  it('stepping matches the analytic solution and stops', () => {
    let m = { pos: { x: 0, y: 0 }, vel: { x: 12, y: 0 } }
    for (let i = 0; i < 40; i++) m = rollBall(m.pos, m.vel, 0.05)
    expect(m.pos.x).toBeCloseTo(rolledDistance(2, 12), 9)
    for (let i = 0; i < 400; i++) m = rollBall(m.pos, m.vel, 0.05)
    expect(length(m.vel)).toBe(0)
    expect(m.pos.x).toBeCloseTo((12 * 12) / (2 * A), 9)
  })
})
