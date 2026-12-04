import { describe, expect, it } from 'vitest'
import { DEFAULT_TEAM_PARAMS } from '../formation/tactic'
import { phaseBoundaries, teamPhase } from './phase'

const P = DEFAULT_TEAM_PARAMS

describe('teamPhase', () => {
  it('in possession: build-up / progression / final third by thirds', () => {
    expect(teamPhase(undefined, true, -40, P)).toBe('buildUp')
    expect(teamPhase(undefined, true, 0, P)).toBe('progression')
    expect(teamPhase(undefined, true, 30, P)).toBe('finalThird')
  })

  it('out of possession: low block / mid-block / press', () => {
    expect(teamPhase(undefined, false, -30, P)).toBe('lowBlock')
    expect(teamPhase(undefined, false, 0, P)).toBe('midBlock')
    expect(teamPhase(undefined, false, 40, P)).toBe('press')
  })

  it('a higher block starts pressing with the ball further from goal', () => {
    const low = phaseBoundaries(false, { ...P, blockHeight: 0 })[1]
    const high = phaseBoundaries(false, { ...P, blockHeight: 1 })[1]
    expect(high).toBeLessThan(low)
    expect(teamPhase(undefined, false, 10, { ...P, blockHeight: 1 })).toBe('press')
    expect(teamPhase(undefined, false, 10, { ...P, blockHeight: 0 })).toBe('midBlock')
  })

  it('keeps the previous phase near a boundary (hysteresis)', () => {
    expect(teamPhase('buildUp', true, -17, P)).toBe('buildUp') // 0.5 m past the boundary
    expect(teamPhase('buildUp', true, -15, P)).toBe('progression') // clearly past
    expect(teamPhase('progression', true, -18, P)).toBe('progression')
  })

  it('ignores a previous phase from the other possession state', () => {
    expect(teamPhase('press', true, -17, P)).toBe('progression')
  })
})
