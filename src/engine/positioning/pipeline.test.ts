import { describe, expect, it } from 'vitest'
import { FORMATION_IDS } from '../formation/presets'
import { createTeamTactic, withPlayer } from '../formation/tactic'
import { teamToWorld } from '../geometry/frames'
import type { Vec2 } from '../geometry/vec2'
import type { RoleId, TeamTactic } from '../model/types'
import { ROLES } from '../model/roles'
import { createInitialSnapshot } from '../sim/initial'
import { buildTeamContext, computeTeamTargets, sumContributions, targetToWorld } from './pipeline'
import { ROLE_MODIFIERS } from './roles'

const opp = createTeamTactic('Opp', '4-4-2')
const oppWorld = createInitialSnapshot(createTeamTactic('H', '4-3-3'), opp)
  .players.slice(11)
  .map((p) => p.pos)

function targets(t: TeamTactic, inPossession: boolean, ball: Vec2) {
  return computeTeamTargets(buildTeamContext('home', t, inPossession, ball, undefined, oppWorld))
}

const close = (a: Vec2, b: Vec2) => {
  expect(a.x).toBeCloseTo(b.x, 9)
  expect(a.y).toBeCloseTo(b.y, 9)
}

describe('target pipeline', () => {
  it('has a modifier for every MVP role', () => {
    for (const id of Object.keys(ROLES) as RoleId[]) expect(ROLE_MODIFIERS[id]).toBeTypeOf('function')
  })

  it('contributions sum to the target, for every formation, phase and ball spot', () => {
    for (const f of FORMATION_IDS) {
      const t = createTeamTactic('T', f)
      for (const ip of [true, false]) {
        for (const ball of [{ x: -40, y: 20 }, { x: 0, y: 0 }, { x: 38, y: -30 }]) {
          for (const pt of targets(t, ip, ball)) close(sumContributions(pt.contributions), pt.target)
        }
      }
    }
  })

  it('the first contribution is the base slot', () => {
    for (const pt of targets(createTeamTactic('T', '4-3-3'), true, { x: 0, y: 0 })) {
      expect(pt.contributions[0]?.source).toBe('slot')
    }
  })

  it('world conversion keeps the sum invariant', () => {
    for (const pt of targets(createTeamTactic('T', '3-5-2'), false, { x: 10, y: 5 })) {
      const w = targetToWorld(pt, 'away')
      close(w.target, teamToWorld(pt.target, 'away'))
      close(sumContributions(w.contributions), w.target)
    }
  })

  it('keeps every outfield target on the pitch', () => {
    for (const pt of targets(createTeamTactic('T', '4-3-3'), true, { x: 50, y: 33 })) {
      expect(Math.abs(pt.target.x)).toBeLessThanOrEqual(52.5)
      expect(Math.abs(pt.target.y)).toBeLessThanOrEqual(34)
    }
  })

  it('the block drops when the ball goes deep and rises when it goes high', () => {
    const t = createTeamTactic('T', '4-3-3')
    const cbX = (ball: Vec2) => targets(t, false, ball)[2]?.target.x ?? NaN
    expect(cbX({ x: -40, y: 0 })).toBeLessThan(cbX({ x: 30, y: 0 }))
  })

  it('a higher blockHeight pushes the out-of-possession line up', () => {
    const base = createTeamTactic('T', '4-3-3')
    const low = { ...base, params: { ...base.params, blockHeight: 0.1 } }
    const high = { ...base, params: { ...base.params, blockHeight: 0.9 } }
    const ball = { x: 0, y: 0 }
    expect(targets(high, false, ball)[2]?.target.x).toBeGreaterThan(targets(low, false, ball)[2]?.target.x ?? Infinity)
  })

  it('an inverted full-back moves inside in possession; a classic full-back stays wide', () => {
    const base = createTeamTactic('T', '4-3-3')
    const ifb = withPlayer(base, 1, { role: 'invertedFullBack' })
    const ball = { x: -10, y: 0 }
    expect(Math.abs(targets(ifb, true, ball)[1]?.target.y ?? 99)).toBeLessThan(15)
    expect(Math.abs(targets(base, true, ball)[1]?.target.y ?? 0)).toBeGreaterThan(25)
  })

  it('a false nine drops deeper than an advanced forward', () => {
    const base = createTeamTactic('T', '4-3-3')
    const f9 = withPlayer(base, 9, { role: 'falseNine' })
    const ball = { x: 0, y: 0 }
    expect(targets(f9, true, ball)[9]?.target.x).toBeLessThan(targets(base, true, ball)[9]?.target.x ?? -Infinity)
  })

  it('every target carries a role label for each role that acts', () => {
    for (const pt of targets(createTeamTactic('T', '4-3-3'), true, { x: 0, y: 0 })) {
      for (const c of pt.contributions) expect(c.label.length).toBeGreaterThan(0)
    }
  })
})
