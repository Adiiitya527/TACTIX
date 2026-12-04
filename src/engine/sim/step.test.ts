import { describe, expect, it } from 'vitest'
import { createTeamTactic } from '../formation/tactic'
import { distance } from '../geometry/vec2'
import { createInitialSnapshot } from './initial'
import { FixedStepRunner, runSim, TICK_DT } from './runner'
import { step, type StepInput } from './step'

const home = createTeamTactic('Home', '4-3-3')
const away = createTeamTactic('Away', '4-4-2')
const initial = createInitialSnapshot(home, away)
const ball = { x: -20, y: 10 }
const input: StepInput = { tactics: { home, away }, control: { kind: 'scrub', possession: 'home', ball } }

describe('step (scrub)', () => {
  it('advances the tick and carries the input ball', () => {
    const s = step(initial, input, TICK_DT)
    expect(s.tick).toBe(1)
    expect(s.ball.pos).toEqual(ball)
    expect(s.players).toHaveLength(22)
    expect(s.targets).toHaveLength(22)
  })

  it('assigns in-possession phases to the team with the ball', () => {
    const s = step(initial, input, TICK_DT)
    expect(['buildUp', 'progression', 'finalThird']).toContain(s.phase.home)
    expect(['press', 'midBlock', 'lowBlock']).toContain(s.phase.away)
  })

  it('players converge on their targets once the input is held', () => {
    const s = runSim(initial, input, 400)
    for (const [i, p] of s.players.entries()) {
      const t = s.targets[i]?.target
      expect(t).toBeDefined()
      if (t) expect(distance(p.pos, t)).toBeLessThan(0.1)
    }
  })

  it('only adopts new targets on retarget ticks', () => {
    const s1 = step(initial, input, TICK_DT) // tick 1: not a retarget tick
    expect(s1.targets.map((t) => t.target)).toEqual(initial.targets.map((t) => t.target))
  })

  it('is deterministic: same input, same snapshot after N ticks', () => {
    expect(runSim(initial, input, 120)).toEqual(runSim(initial, input, 120))
  })
})

describe('FixedStepRunner', () => {
  it('runs one tick per dt of accumulated time and exposes alpha', () => {
    const r = new FixedStepRunner(initial)
    expect(r.advance(TICK_DT * 0.5, 1, input)).toBe(0)
    expect(r.alpha).toBeCloseTo(0.5, 9)
    expect(r.advance(TICK_DT * 0.75, 1, input)).toBe(1)
    expect(r.current.tick).toBe(1)
    expect(r.prev.tick).toBe(0)
    expect(r.alpha).toBeCloseTo(0.25, 9)
  })

  it('scales time by speed and caps ticks per frame', () => {
    const r = new FixedStepRunner(initial)
    expect(r.advance(TICK_DT * 2, 2, input)).toBe(4)
    expect(r.advance(10, 1, input)).toBe(5) // stall: capped, backlog dropped
    expect(r.alpha).toBeLessThan(1)
  })

  it('matches runSim tick for tick regardless of frame timing', () => {
    const r = new FixedStepRunner(initial)
    for (let i = 0; i < 60; i++) r.advance(i % 3 === 0 ? 0.031 : 0.017, 1, input)
    expect(r.current).toEqual(runSim(initial, input, r.current.tick))
  })

  it('reset restores a snapshot', () => {
    const r = new FixedStepRunner(initial)
    r.advance(1, 1, input)
    r.reset(initial)
    expect(r.current).toBe(initial)
    expect(r.alpha).toBe(0)
  })
})
