import { describe, expect, it } from 'vitest'
import { distance, length } from '../geometry/vec2'
import { arrive, maxAccel, maxSpeed, updateFacing, type Motion } from './steering'

const DT = 1 / 20

function run(start: Motion, target: { x: number; y: number }, pace: number, ticks: number) {
  let m = start
  const trace: Motion[] = []
  for (let i = 0; i < ticks; i++) {
    m = arrive(m, target, maxSpeed(pace), maxAccel(pace), DT)
    trace.push(m)
  }
  return trace
}

describe('arrive steering', () => {
  const rest: Motion = { pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 } }

  it('reaches a distant target and stops on it', () => {
    const trace = run(rest, { x: 30, y: 10 }, 0.6, 400)
    const last = trace[trace.length - 1] as Motion
    expect(last.pos).toEqual({ x: 30, y: 10 })
    expect(last.vel).toEqual({ x: 0, y: 0 })
  })

  it('never overshoots the target along the approach', () => {
    const trace = run(rest, { x: 40, y: 0 }, 1, 400)
    for (const m of trace) expect(m.pos.x).toBeLessThanOrEqual(40 + 1e-9)
  })

  it('respects the speed cap and the acceleration cap', () => {
    const pace = 0.3
    const trace = run(rest, { x: 60, y: 0 }, pace, 300)
    let prev = rest.vel
    for (const m of trace) {
      expect(length(m.vel)).toBeLessThanOrEqual(maxSpeed(pace) + 1e-9)
      expect(distance(m.vel, prev)).toBeLessThanOrEqual(maxAccel(pace) * DT + 1e-9)
      prev = m.vel
    }
  })

  it('faster players arrive sooner', () => {
    const ticksToArrive = (pace: number) => run(rest, { x: 40, y: 0 }, pace, 600).findIndex((m) => m.pos.x === 40)
    expect(ticksToArrive(1)).toBeLessThan(ticksToArrive(0))
  })

  it('is deterministic', () => {
    expect(run(rest, { x: 13, y: -7 }, 0.5, 100)).toEqual(run(rest, { x: 13, y: -7 }, 0.5, 100))
  })
})

describe('updateFacing', () => {
  it('turns toward the movement direction at a limited rate', () => {
    const f = updateFacing(0, { x: 0, y: 5 }, { x: 0, y: 0 }, { x: 10, y: 0 }, DT)
    expect(f).toBeCloseTo(6 * DT, 12)
  })

  it('faces the ball when standing still', () => {
    let f = 0
    for (let i = 0; i < 40; i++) f = updateFacing(f, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: -10, y: 0 }, DT)
    expect(Math.abs(f)).toBeCloseTo(Math.PI, 6)
  })
})
