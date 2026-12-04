import { describe, expect, it } from 'vitest'
import { CONFIG } from '../config'
import { createTeamTactic } from '../formation/tactic'
import { teamToWorld, worldToTeam } from '../geometry/frames'
import type { PlayerState } from '../model/types'
import { createInitialSnapshot } from '../sim/initial'
import { counterAttackRuns, effectiveTactics, transitionPhase } from './transitions'

const home = createTeamTactic('Home', '4-3-3')
const away = createTeamTactic('Away', '4-4-2')
const ATTACK = CONFIG.transition.counterAttackWindow * CONFIG.tickHz
const COUNTER_PRESS = CONFIG.transition.counterPressWindow * CONFIG.tickHz

describe('transition windows (§8)', () => {
  const turnover = { tick: 100, winner: 'home' as const }

  it('no turnover, no transition', () => {
    expect(transitionPhase(null, 'home', 5)).toBeNull()
  })

  it('the winners are in attacking transition for the counter-attack window', () => {
    expect(transitionPhase(turnover, 'home', 100)).toBe('transitionAttack')
    expect(transitionPhase(turnover, 'home', 100 + ATTACK - 1)).toBe('transitionAttack')
    expect(transitionPhase(turnover, 'home', 100 + ATTACK)).toBeNull()
  })

  it('the losers are in defensive transition for the counter-press window', () => {
    expect(transitionPhase(turnover, 'away', 100)).toBe('transitionDefence')
    expect(transitionPhase(turnover, 'away', 100 + COUNTER_PRESS)).toBeNull()
  })
})

describe('counter-attack directness', () => {
  const tactics = { home, away }
  const turnover = { tick: 0, winner: 'away' as const }

  it('the winners play at least counterDirectness during the window', () => {
    const t = effectiveTactics(tactics, turnover, 10)
    expect(t.away.params.directness).toBe(Math.max(away.params.directness, CONFIG.transition.counterDirectness))
    expect(t.home).toBe(home)
  })

  it('back to normal after the window', () => {
    expect(effectiveTactics(tactics, turnover, ATTACK)).toBe(tactics)
  })

  it('an already direct team is unchanged', () => {
    const direct = { home, away: { ...away, params: { ...away.params, directness: 1 } } }
    expect(effectiveTactics(direct, turnover, 10)).toBe(direct)
  })
})

describe('counter-attack runs', () => {
  const players = createInitialSnapshot(home, away).players
  const laneY = (id: number) => worldToTeam((players[id] as PlayerState).pos, id < 11 ? 'home' : 'away').y
  const limit = 10 // offside limit in the attacking team's frame

  it('attack-line players sprint beyond the last line; others do not run', () => {
    const runs = counterAttackRuns('home', home, players, limit, laneY, null)
    expect([...runs.keys()].sort((a, b) => a - b)).toEqual([8, 9, 10]) // RW, ST, LW
    const st = runs.get(9)
    expect(st?.point.x).toBeCloseTo(limit + CONFIG.transition.runBeyond, 9)
    expect(st?.point.y).toBeCloseTo(laneY(9), 9)
    expect(st?.label).toContain('behind the line')
  })

  it('the carrier does not make a run', () => {
    expect(counterAttackRuns('home', home, players, limit, laneY, 9).has(9)).toBe(false)
  })

  it('a player already level with the line holds there, onside', () => {
    const moved = players.map((p) => (p.id === 9 ? { ...p, pos: { x: limit - 1, y: 0 } } : p))
    const st = counterAttackRuns('home', home, moved, limit, laneY, null).get(9)
    expect(st?.point.x).toBeCloseTo(limit - 0.5, 9)
    expect(st?.label).toContain('holds')
  })

  it('runs never leave the pitch', () => {
    const st = counterAttackRuns('home', home, players, 45, laneY, null).get(9)
    expect(st?.point.x).toBeLessThanOrEqual(52.5 - CONFIG.constraints.pitchMargin)
  })

  it('away runs go toward −x in the world (rotated frame)', () => {
    const runs = counterAttackRuns('away', away, players, limit, laneY, null)
    expect([...runs.keys()].sort((a, b) => a - b)).toEqual([16, 19, 20, 21]) // RM, LM (traditional wingers are attack-line roles) and the two strikers
    const rs = runs.get(20)
    expect(rs?.point).toEqual(teamToWorld({ x: limit + CONFIG.transition.runBeyond, y: laneY(20) }, 'away'))
  })
})
