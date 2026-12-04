import { describe, expect, it } from 'vitest'
import { createTeamTactic } from '../formation/tactic'
import type { Vec2 } from '../geometry/vec2'
import type { PassState, PlayerState, Snapshot } from '../model/types'
import { createInitialSnapshot } from '../sim/initial'
import { behaviourTargets, firstToControl, updateBall } from './possession'

const home = createTeamTactic('H', '4-3-3')
const away = createTeamTactic('A', '4-4-2')
const tactics = { home, away }
const DT = 0.05
const offside = { home: 60, away: 60 }

/** Everyone far away from the action unless placed. */
function players(place: Record<number, Vec2> = {}): PlayerState[] {
  return Array.from({ length: 22 }, (_, id) => ({
    id,
    pos: place[id] ?? { x: id < 11 ? -45 : 45, y: -30 + (id % 11) * 6 },
    vel: { x: 0, y: 0 },
    facing: 0,
  }))
}

function snapshot(over: Partial<Snapshot>): Snapshot {
  return { ...createInitialSnapshot(home, away), ...over }
}

const pass = (over: Partial<PassState> = {}): PassState => ({
  passerId: 5,
  receiverId: 9,
  origin: { x: 0, y: 0 },
  target: { x: 20, y: 0 },
  meetPoint: { x: 20, y: 0 },
  length: 20,
  speed: 12,
  startTick: 0,
  p: 0.9,
  threatId: null,
  threatPoint: null,
  ...over,
})

describe('firstToControl', () => {
  const ps = players({ 3: { x: 5, y: 0.5 }, 14: { x: 8, y: 0.2 } })

  it('the player reached earliest along the ball path wins', () => {
    expect(firstToControl({ x: 0, y: 0 }, { x: 10, y: 0 }, ps, () => true)).toBe(3)
  })

  it('respects eligibility', () => {
    expect(firstToControl({ x: 0, y: 0 }, { x: 10, y: 0 }, ps, (id) => id !== 3)).toBe(14)
  })

  it('nobody in range → null', () => {
    expect(firstToControl({ x: 0, y: 10 }, { x: 10, y: 10 }, ps, () => true)).toBeNull()
  })
})

describe('updateBall', () => {
  it('a pass reaching its receiver is received', () => {
    const ps = players({ 9: { x: 1, y: 0 } })
    const s = snapshot({ tick: 3, ball: { pos: { x: 0.5, y: 0 }, vel: { x: 12, y: 0 }, mode: 'inFlight', carrierId: null }, pass: pass() })
    const u = updateBall(s, ps, tactics, 4, DT, offside)
    expect(u.ball.mode).toBe('controlled')
    expect(u.ball.carrierId).toBe(9)
    expect(u.lastEvent?.kind).toBe('received')
    expect(u.possession).toBe('home')
  })

  it('an opponent on the path intercepts and possession changes', () => {
    const ps = players({ 15: { x: 1, y: 0.3 } })
    const s = snapshot({ tick: 3, ball: { pos: { x: 0.5, y: 0 }, vel: { x: 12, y: 0 }, mode: 'inFlight', carrierId: null }, pass: pass() })
    const u = updateBall(s, ps, tactics, 4, DT, offside)
    expect(u.ball.carrierId).toBe(15)
    expect(u.lastEvent?.kind).toBe('intercepted')
    expect(u.possession).toBe('away')
  })

  it('the receiver wins a tie in the same tick', () => {
    const ps = players({ 9: { x: 1, y: 0.6 }, 15: { x: 0.9, y: -0.6 } })
    const s = snapshot({ tick: 3, ball: { pos: { x: 0.5, y: 0 }, vel: { x: 12, y: 0 }, mode: 'inFlight', carrierId: null }, pass: pass() })
    expect(updateBall(s, ps, tactics, 4, DT, offside).ball.carrierId).toBe(9)
  })

  it('the passer cannot play his own pass straight back to himself', () => {
    const ps = players({ 5: { x: 0.2, y: 0 } })
    const s = snapshot({ tick: 1, ball: { pos: { x: 0, y: 0 }, vel: { x: 12, y: 0 }, mode: 'inFlight', carrierId: null }, pass: pass({ startTick: 1 }) })
    expect(updateBall(s, ps, tactics, 2, DT, offside).ball.mode).toBe('inFlight')
  })

  it('an unreached pass goes loose past its target', () => {
    const ps = players()
    const s = snapshot({ tick: 30, ball: { pos: { x: 23, y: 0 }, vel: { x: 4, y: 0 }, mode: 'inFlight', carrierId: null }, pass: pass() })
    const u = updateBall(s, ps, tactics, 31, DT, offside)
    expect(u.ball.mode).toBe('loose')
    expect(u.pass).toBeNull()
    expect(u.lastEvent?.kind).toBe('loose')
  })

  it('a ball crossing a line is out of play and the other team restarts (D-038)', () => {
    const ps = players()
    const s = snapshot({ tick: 30, possession: 'home', ball: { pos: { x: 10, y: 33.9 }, vel: { x: 0, y: 6 }, mode: 'loose', carrierId: null }, pass: null })
    const u = updateBall(s, ps, tactics, 31, DT, offside)
    expect(u.ball.mode).toBe('outOfPlay')
    expect(u.ball.pos.y).toBe(34)
    expect(u.possession).toBe('away')
    // Only the restart team may collect it.
    const homeNear = players({ 3: { x: 10, y: 33.8 } })
    expect(updateBall({ ...s, ...u, tick: 31 }, homeNear, tactics, 32, DT, offside).ball.mode).toBe('outOfPlay')
    const awayNear = players({ 14: { x: 10, y: 33.8 } })
    const r = updateBall({ ...s, ...u, tick: 31 }, awayNear, tactics, 32, DT, offside)
    expect(r.ball.carrierId).toBe(14)
    expect(r.lastEvent?.kind).toBe('restart')
  })

  it('a carrier passes at his decision tick and the ball leaves at the chosen speed', () => {
    const ps = players({ 5: { x: 0, y: 0 }, 9: { x: 15, y: 5 } })
    const s = snapshot({ tick: 9, decisionTick: 10, ball: { pos: { x: 0.6, y: 0 }, vel: { x: 0, y: 0 }, mode: 'controlled', carrierId: 5 }, lastEvent: null })
    const before = updateBall(s, ps, tactics, 9, DT, offside)
    expect(before.ball.mode).toBe('controlled')
    expect(before.passOptions.length).toBeGreaterThan(0)
    const u = updateBall(s, ps, tactics, 10, DT, offside)
    expect(u.ball.mode).toBe('inFlight')
    expect(u.pass?.passerId).toBe(5)
    expect(u.lastEvent?.kind).toBe('pass')
    expect(u.rng).not.toEqual(s.rng)
  })
})

describe('behaviourTargets', () => {
  it('in flight: the receiver meets the ball; the threat attacks the lane after his reaction time', () => {
    const p = pass({ startTick: 0, threatId: 15, threatPoint: { x: 10, y: 0 }, meetPoint: { x: 18, y: 0 } })
    const early = behaviourTargets(snapshot({ tick: 1, ball: { pos: { x: 1, y: 0 }, vel: { x: 12, y: 0 }, mode: 'inFlight', carrierId: null }, pass: p }), tactics)
    expect(early.get(9)?.point).toEqual({ x: 18, y: 0 })
    expect(early.has(15)).toBe(false)
    const later = behaviourTargets(snapshot({ tick: 10, ball: { pos: { x: 5, y: 0 }, vel: { x: 12, y: 0 }, mode: 'inFlight', carrierId: null }, pass: p }), tactics)
    expect(later.get(15)?.point).toEqual({ x: 10, y: 0 })
  })

  it('a loose ball is chased by one player from each team', () => {
    const b = behaviourTargets(
      snapshot({ ball: { pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, mode: 'loose', carrierId: null }, players: players({ 6: { x: -3, y: 0 }, 17: { x: 4, y: 0 } }) }),
      tactics,
    )
    expect([...b.keys()].sort((a, c) => a - c)).toEqual([6, 17])
  })
})
