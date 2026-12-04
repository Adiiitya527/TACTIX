/**
 * Reference situations (SIMULATION_ENGINE.md §10) as scenario tests: a fixed
 * start, the sim run until players settle, then assertions on the SHAPE.
 * Situation 5 (high press on a back pass) needs pressing, which lands in M4.
 */
import { describe, expect, it } from 'vitest'
import { groupByDepth, mean } from '../analysis/metrics'
import { createTeamTactic, withPlayer } from '../formation/tactic'
import { teamToWorld, worldToTeam } from '../geometry/frames'
import { laneOf } from '../geometry/pitch'
import type { Vec2 } from '../geometry/vec2'
import type { Snapshot, TeamTactic } from '../model/types'
import { createInitialSnapshot } from '../sim/initial'
import { runSim } from '../sim/runner'
import type { StepInput } from '../sim/step'
import { opponentView } from './context'

const SETTLE_TICKS = 400 // 20 s of sim time: every player has reached his target

/** 4-3-3, both full-backs inverted, both 8s advanced playmakers (D-028). */
function positionalHome(): TeamTactic {
  let t = createTeamTactic('Home', '4-3-3')
  t = withPlayer(t, 1, { role: 'invertedFullBack' })
  t = withPlayer(t, 4, { role: 'invertedFullBack' })
  t = withPlayer(t, 6, { role: 'advancedPlaymaker' })
  return t
}

function settle(home: TeamTactic, away: TeamTactic, possession: 'home' | 'away', ball: Vec2): Snapshot {
  const input: StepInput = { tactics: { home, away }, control: { kind: 'scrub', possession, ball } }
  return runSim(createInitialSnapshot(home, away), input, SETTLE_TICKS)
}

/** Positions of one team in its own team frame, index = slot. */
function teamPositions(s: Snapshot, side: 'home' | 'away'): Vec2[] {
  const offset = side === 'home' ? 0 : 11
  return s.players.slice(offset, offset + 11).map((p) => worldToTeam(p.pos, side))
}

describe('reference situation 1: inverted full-backs in build-up form a 2-3-5', () => {
  const home = positionalHome()
  const s = settle(home, createTeamTactic('Away', '4-4-2'), 'home', teamToWorld({ x: -38, y: 0 }, 'home'))
  const pos = teamPositions(s, 'home')
  const outfield = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].sort((a, b) => (pos[a]?.x ?? 0) - (pos[b]?.x ?? 0))

  it('is in the build-up phase', () => expect(s.phase.home).toBe('buildUp'))

  it('first line: the two centre-backs', () => {
    expect(new Set(outfield.slice(0, 2))).toEqual(new Set([2, 3]))
  })

  it('second line: both inverted full-backs and the pivot', () => {
    expect(new Set(outfield.slice(2, 5))).toEqual(new Set([1, 4, 5]))
  })

  it('front five: both 8s, both wingers and the striker', () => {
    expect(new Set(outfield.slice(5))).toEqual(new Set([6, 7, 8, 9, 10]))
  })

  it('the lines are clearly separated', () => {
    const x = (i: number) => pos[outfield[i] as number]?.x ?? NaN
    expect(x(2) - x(1)).toBeGreaterThanOrEqual(4)
    expect(x(5) - x(4)).toBeGreaterThanOrEqual(6)
  })

  it('the front five occupy all five lanes', () => {
    const lanes = outfield.slice(5).map((i) => laneOf(pos[i]?.y ?? 0))
    expect(new Set(lanes).size).toBe(5)
  })
})

describe('reference situation 2: the same team out of possession in a mid-block', () => {
  const home = positionalHome()
  const s = settle(home, createTeamTactic('Away', '4-4-2'), 'away', teamToWorld({ x: 5, y: 0 }, 'home'))
  const pos = teamPositions(s, 'home')
  const xs = (ids: number[]) => ids.map((i) => pos[i]?.x ?? NaN)

  it('is in a mid-block', () => expect(s.phase.home).toBe('midBlock'))

  it('the back four is flat (inverted full-backs drop back in)', () => {
    const back = xs([1, 2, 3, 4])
    expect(Math.max(...back) - Math.min(...back)).toBeLessThanOrEqual(1)
  })

  it('outfield lines read 4-1-4-1, deepest first', () => {
    const outfield = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    const groups = groupByDepth(xs(outfield), 4).map((g) => g.length)
    expect(groups).toEqual([4, 1, 4, 1])
  })

  it('the striker is the highest player and the block is compact', () => {
    const outfield = xs([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(pos[9]?.x).toBe(Math.max(...outfield))
    expect(Math.max(...outfield) - Math.min(...outfield)).toBeLessThanOrEqual(35)
  })
})

describe('reference situation 3: ball on the right touchline at halfway', () => {
  // Home has the ball on ITS right wing (world y = −33); away defends.
  const away = createTeamTactic('Away', '4-4-2')
  const s = settle(createTeamTactic('Home', '4-3-3'), away, 'home', { x: 0, y: -33 })
  const awayWorld = s.players.slice(12).map((p) => p.pos) // outfield only

  it('the defending team shifts toward the ball', () => {
    expect(mean(awayWorld.map((p) => p.y))).toBeLessThanOrEqual(-8)
  })

  it('the far-side winger tucks in', () => {
    // Away RM (slot 5) is on away's right = world +y, the far side from the ball.
    const farWinger = s.players[11 + 5]?.pos
    expect(farWinger?.y).toBeGreaterThan(0)
    expect(Math.abs(farWinger?.y ?? 99)).toBeLessThanOrEqual(15)
  })
})

describe('reference situation 4: a false nine plays between the opponent lines', () => {
  const home = withPlayer(createTeamTactic('Home', '4-3-3'), 9, { role: 'falseNine' })
  const s = settle(home, createTeamTactic('Away', '4-4-2'), 'home', { x: 0, y: 0 })
  const f9 = worldToTeam(s.players[9]?.pos ?? { x: NaN, y: NaN }, 'home')
  const opp = opponentView(
    s.players.slice(11).map((p) => p.pos),
    'home',
    { x: 0, y: 0 },
  )

  it('is behind the opponents’ defensive line and ahead of their midfield line', () => {
    expect(f9.x).toBeLessThan(opp.defensiveLineX)
    expect(f9.x).toBeGreaterThan(opp.midfieldLineX)
  })

  it('stays central', () => expect(Math.abs(f9.y)).toBeLessThanOrEqual(6))
})
