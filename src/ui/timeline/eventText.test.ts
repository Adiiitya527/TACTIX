import { describe, expect, it } from 'vitest'
import { createTeamTactic } from '../../engine'
import { clockText, describeEvent, playerLabel } from './eventText'

const teams = { home: createTeamTactic('Home', '4-3-3'), away: createTeamTactic('Away', '4-4-2') }

describe('event text', () => {
  it('labels players by team and shirt number', () => {
    expect(playerLabel(teams, 0)).toBe('Home #1')
    expect(playerLabel(teams, 11 + 9)).toBe('Away #9')
  })

  it('describes passes with p and how the option ranked', () => {
    expect(describeEvent({ kind: 'pass', tick: 1, passerId: 5, receiverId: 6, p: 0.837, rank: 1, optionCount: 7 }, teams)).toBe(
      'Home #6 → #8 · p 0.84 (best of 7)',
    )
    expect(describeEvent({ kind: 'pass', tick: 1, passerId: 5, receiverId: 6, p: 0.5, rank: 2, optionCount: 7 }, teams)).toContain('option 2 of 7')
  })

  it('describes interceptions and restarts', () => {
    expect(describeEvent({ kind: 'intercepted', tick: 1, playerId: 13, passerId: 5 }, teams)).toBe("Away #4 intercepts Home #6's pass")
    expect(describeEvent({ kind: 'outOfPlay', tick: 1, restartFor: 'away' }, teams)).toBe('Out of play · Away restart')
  })

  it('formats the clock', () => {
    expect(clockText(0, 20)).toBe('0:00')
    expect(clockText(20 * 75, 20)).toBe('1:15')
  })
})
