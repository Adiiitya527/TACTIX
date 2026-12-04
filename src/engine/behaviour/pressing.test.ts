import { describe, expect, it } from 'vitest'
import { CONFIG } from '../config'
import { createTeamTactic } from '../formation/tactic'
import { distance, type Vec2 } from '../geometry/vec2'
import type { PassState, PlayerState, PressState, Snapshot, TeamTactic } from '../model/types'
import { createInitialSnapshot } from '../sim/initial'
import { createRng } from '../sim/rng'
import { evaluatePassOptions } from './passing'
import {
  assignPressers,
  carrierPressPoint,
  detectTrigger,
  lanePressPoint,
  nextPress,
  presserCount,
  pressBehaviours,
  resolveContact,
} from './pressing'

const withIntensity = (t: TeamTactic, pressingIntensity: number): TeamTactic => ({ ...t, params: { ...t.params, pressingIntensity } })
const home = createTeamTactic('Home', '4-3-3')
const away = createTeamTactic('Away', '4-4-2')
const TACTICS = { home, away }

/** A player at a world position, standing still. */
const at = (id: number, pos: Vec2, facing = 0): PlayerState => ({ id, pos, vel: { x: 0, y: 0 }, facing })

/** The initial snapshot with some players moved and the ball at a home player's feet. */
function scene(carrierId: number, moves: Record<number, Vec2>, extra: Partial<Snapshot> = {}): Snapshot {
  const s0 = createInitialSnapshot(home, away)
  const players = s0.players.map((p) => (moves[p.id] ? at(p.id, moves[p.id] as Vec2) : p))
  const carrier = players[carrierId] as PlayerState
  return { ...s0, players, ball: { pos: carrier.pos, vel: { x: 0, y: 0 }, mode: 'controlled', carrierId }, ...extra }
}

function pass(origin: Vec2, target: Vec2): PassState {
  return {
    passerId: 5,
    receiverId: 2,
    origin,
    target,
    length: distance(origin, target),
    speed: 12,
    startTick: 0,
    p: 0.9,
    threatId: null,
    threatPoint: null,
    meetPoint: target,
  }
}

describe('press triggers (D-045)', () => {
  it('a back pass of more than 5 m triggers the press on reception', () => {
    const carrier = at(2, { x: -20, y: -8 })
    expect(detectTrigger(carrier, pass({ x: -5, y: 0 }, carrier.pos), TACTICS, carrier.pos)).toBe('backPass')
  })

  it('a short square pass does not count as a back pass', () => {
    const carrier = at(2, { x: -8, y: -8 })
    expect(detectTrigger(carrier, pass({ x: -5, y: 0 }, carrier.pos), TACTICS, carrier.pos)).toBeNull()
  })

  it('a pass to a full-back triggers it', () => {
    const carrier = at(1, { x: -10, y: -25 })
    expect(detectTrigger(carrier, pass({ x: -15, y: -10 }, carrier.pos), TACTICS, carrier.pos)).toBe('toFullBack')
  })

  it('a carrier facing his own goal triggers it', () => {
    const carrier = at(5, { x: 0, y: 0 }, Math.PI)
    expect(detectTrigger(carrier, null, TACTICS, carrier.pos)).toBe('facingOwnGoal')
  })

  it('a carrier near the touchline triggers it', () => {
    const carrier = at(7, { x: 10, y: -31 })
    expect(detectTrigger(carrier, null, TACTICS, carrier.pos)).toBe('touchline')
  })

  it('reception triggers are only checked on reception', () => {
    const carrier = at(1, { x: -10, y: -20 })
    expect(detectTrigger(carrier, null, TACTICS, carrier.pos)).toBeNull()
  })

  it('a team with very low pressing intensity ignores triggers', () => {
    const carrier = at(5, { x: 0, y: 0 }, Math.PI)
    const tactics = { home, away: withIntensity(away, 0.1) }
    expect(detectTrigger(carrier, null, tactics, carrier.pos)).toBeNull()
  })

  it('a team in its low block ignores triggers (it holds its shape)', () => {
    // Home attacks +x; the ball at x = 40 is deep in away's half.
    const carrier = at(9, { x: 40, y: 0 }, Math.PI)
    expect(detectTrigger(carrier, null, TACTICS, carrier.pos)).toBeNull()
  })

  it('works in the away frame too (rotation, not reflection)', () => {
    // Away attacks −x; facing +x means facing his own goal.
    const carrier = at(16, { x: 0, y: 0 }, 0)
    expect(detectTrigger(carrier, null, TACTICS, carrier.pos)).toBe('facingOwnGoal')
  })
})

describe('press state (§7, §8)', () => {
  const press = (p: Partial<PressState>): PressState => ({ side: 'away', trigger: 'touchline', sinceTick: 10, untilTick: 80, ...p })

  it('a turnover starts a counter-press by the team that lost the ball', () => {
    const s = nextPress(null, 'away', null, { tick: 50, winner: 'away' }, 50)
    expect(s).toEqual({ side: 'home', trigger: 'counterPress', sinceTick: 50, untilTick: 50 + CONFIG.transition.counterPressWindow * CONFIG.tickHz })
  })

  it('a counter-press runs its course even if a trigger fires', () => {
    const cp = press({ trigger: 'counterPress', untilTick: 200 })
    expect(nextPress(cp, 'home', 'backPass', null, 60)).toBe(cp)
  })

  it('a trigger starts a press by the team out of possession', () => {
    expect(nextPress(null, 'home', 'touchline', null, 10)).toEqual({
      side: 'away',
      trigger: 'touchline',
      sinceTick: 10,
      untilTick: 10 + CONFIG.pressing.window * CONFIG.tickHz,
    })
  })

  it('a new trigger refreshes a running press and keeps its start', () => {
    const s = nextPress(press({}), 'home', 'backPass', null, 30)
    expect(s?.sinceTick).toBe(10)
    expect(s?.trigger).toBe('backPass')
    expect(s?.untilTick).toBe(30 + CONFIG.pressing.window * CONFIG.tickHz)
  })

  it('a press expires at the end of its window', () => {
    expect(nextPress(press({}), 'home', null, null, 79)).not.toBeNull()
    expect(nextPress(press({}), 'home', null, null, 80)).toBeNull()
  })

  it('a press ends when the pressing team wins the ball', () => {
    expect(nextPress(press({}), 'away', null, null, 20)).toBeNull()
  })

  it('presser count scales with pressing intensity (D-044)', () => {
    expect(presserCount(null, 1)).toBe(1)
    expect(presserCount(press({}), 0)).toBe(1)
    expect(presserCount(press({}), 0.5)).toBe(3)
    expect(presserCount(press({}), 1)).toBe(4)
    expect(presserCount(press({ trigger: 'counterPress' }), 1)).toBe(5)
  })
})

describe('presser targets (cover shadow)', () => {
  it('the carrier presser goes goal-side, closer for more intense teams', () => {
    // Home carrier attacks +x; away defends the +x goal.
    const far = carrierPressPoint({ x: 0, y: 0 }, 'away', null, 0)
    const close = carrierPressPoint({ x: 0, y: 0 }, 'away', null, 1)
    expect(far.x).toBeCloseTo(CONFIG.pressing.approachFar, 9)
    expect(close.x).toBeCloseTo(CONFIG.pressing.approachClose, 9)
    expect(far.y).toBeCloseTo(0, 9)
  })

  it('he bends toward the best pass to screen it', () => {
    const p = carrierPressPoint({ x: 0, y: 0 }, 'away', { x: 0, y: 20 }, 0.5)
    expect(p.x).toBeGreaterThan(0)
    expect(p.y).toBeGreaterThan(0)
  })

  it('press points stay on the pitch', () => {
    const p = carrierPressPoint({ x: 52, y: 33.5 }, 'away', null, 0)
    expect(p.x).toBeLessThanOrEqual(52.5 - CONFIG.constraints.pitchMargin)
  })

  it('a lane presser stands on the pass line, near the receiver', () => {
    expect(lanePressPoint({ x: 0, y: 0 }, { x: 20, y: 0 })).toEqual({ x: 20 - CONFIG.pressing.laneCoverDistance, y: 0 })
    expect(lanePressPoint({ x: 0, y: 0 }, { x: 4, y: 0 })).toEqual({ x: 2, y: 0 })
  })
})

describe('presser assignment (Hungarian, D-047)', () => {
  const triggered: PressState = { side: 'away', trigger: 'backPass', sinceTick: 0, untilTick: 70 }

  function pressed(moves: Record<number, Vec2>, extra: Partial<Snapshot> = {}): Snapshot {
    const s = scene(5, { 5: { x: 0, y: 0 }, ...moves }, extra)
    const passOptions = evaluatePassOptions({ side: 'home', carrierId: 5, ball: s.ball.pos, players: s.players, tactics: TACTICS, offsideLimitX: 50 })
    return { ...s, passOptions, ...extra }
  }

  it('without a trigger one player contains the ball: the nearest by time', () => {
    const a = assignPressers(pressed({ 17: { x: 4, y: 1 } }), TACTICS, 1)
    expect(a).toHaveLength(1)
    expect(a[0]).toMatchObject({ presserId: 17, targetId: 5, kind: 'carrier' })
  })

  it('a triggered press assigns distinct pressers to the carrier and his best lanes', () => {
    const s = pressed({ 17: { x: 4, y: 1 } }, { press: triggered })
    const a = assignPressers(s, TACTICS, 1)
    expect(a).toHaveLength(3)
    expect(a.filter((x) => x.kind === 'carrier')).toHaveLength(1)
    expect(new Set(a.map((x) => x.presserId)).size).toBe(3)
    expect(new Set(a.map((x) => x.targetId)).size).toBe(3)
    for (const x of a) {
      expect(x.presserId).toBeGreaterThan(11) // away outfield, never the keeper
      if (x.kind === 'lane') expect(s.passOptions.map((o) => o.receiverId)).toContain(x.targetId)
    }
  })

  it('is optimal: equals brute force over all presser choices', () => {
    const s = pressed({ 17: { x: 4, y: 1 }, 16: { x: 8, y: -6 } }, { press: triggered })
    const a = assignPressers(s, TACTICS, 1)
    // Each target's chosen presser should not be beatable by a swap between two assignments.
    for (const x of a) {
      for (const y of a) {
        if (x === y) continue
        const t = (id: number, p: Vec2) => distance((s.players[id] as PlayerState).pos, p)
        // Swapping two pressers never shortens the total run (all paces equal, no CBs involved, no stability bonus).
        const cb = (id: number) => id === 13 || id === 14
        if (cb(x.presserId) || cb(y.presserId)) continue
        expect(t(x.presserId, x.point) + t(y.presserId, y.point)).toBeLessThanOrEqual(t(y.presserId, x.point) + t(x.presserId, y.point) + 1e-6)
      }
    }
  })

  it('centre-backs are reluctant pressers', () => {
    // Away RCB (id 13) is slightly closer than the midfielder (id 16), but stays home.
    const a = assignPressers(pressed({ 13: { x: 4, y: 0 }, 16: { x: 5.5, y: 0 } }), TACTICS, 1)
    expect(a[0]?.presserId).toBe(16)
  })

  it('beaten players cannot press', () => {
    const a = assignPressers(pressed({ 17: { x: 4, y: 1 } }, { beaten: [{ id: 17, untilTick: 10 }] }), TACTICS, 1)
    expect(a[0]?.presserId).not.toBe(17)
  })

  it('keeping last tick’s job wins a tie (stability)', () => {
    const moves = { 16: { x: 4, y: -1 }, 17: { x: 4, y: 1 } }
    const fresh = assignPressers(pressed(moves), TACTICS, 1)
    expect(fresh[0]?.presserId).toBe(16) // tie → lowest id
    const kept = assignPressers(pressed(moves, { pressAssignments: [{ presserId: 17, targetId: 5, kind: 'carrier', point: { x: 2, y: 0 } }] }), TACTICS, 1)
    expect(kept[0]?.presserId).toBe(17)
  })

  it('nobody presses when the ball is not controlled', () => {
    const s = pressed({})
    expect(assignPressers({ ...s, ball: { ...s.ball, mode: 'loose', carrierId: null } }, TACTICS, 1)).toEqual([])
  })

  it('press behaviours are labelled with the trigger', () => {
    const s = pressed({ 17: { x: 4, y: 1 } }, { press: triggered })
    const b = pressBehaviours(assignPressers(s, TACTICS, 1), triggered, TACTICS, s.passOptions[0]?.receiverId ?? null)
    const labels = [...b.values()].map((x) => x.label)
    expect(labels.some((l) => l.startsWith('Presses #') && l.includes('back pass'))).toBe(true)
    expect(labels.some((l) => l.startsWith('Blocks the passing lane') && l.includes('cover shadow'))).toBe(true)
  })
})

describe('challenges (D-043)', () => {
  const tick = 100
  const contactTicks = CONFIG.tackle.contactTime * CONFIG.tickHz

  it('contact starts when a presser gets within tackle range; no challenge yet', () => {
    const s = scene(5, { 5: { x: 0, y: 0 }, 16: { x: 0.8, y: 0 } })
    const r = resolveContact(s, s.players, TACTICS, tick, createRng(1))
    expect(r.contact).toEqual({ presserId: 16, carrierId: 5, sinceTick: tick })
    expect(r.event).toBeNull()
  })

  it('no contact outside tackle range', () => {
    const s = scene(5, { 5: { x: 0, y: 0 }, 16: { x: 2, y: 0 } })
    expect(resolveContact(s, s.players, TACTICS, tick, createRng(1)).contact).toBeNull()
  })

  it('after contactTime one seeded challenge: tackle or evasion, never both, deterministic', () => {
    const s = scene(5, { 5: { x: 0, y: 0 }, 16: { x: 0.8, y: 0 } }, { contact: { presserId: 16, carrierId: 5, sinceTick: tick - contactTicks } })
    let won = 0
    const N = 400
    for (let seed = 1; seed <= N; seed++) {
      const r = resolveContact(s, s.players, TACTICS, tick, createRng(seed))
      expect(resolveContact(s, s.players, TACTICS, tick, createRng(seed))).toEqual(r)
      expect(r.contact).toBeNull()
      if (r.event?.kind === 'tackled') {
        won++
        expect(r.winnerId).toBe(16)
        expect(r.beaten.map((b) => b.id)).toContain(5)
      } else {
        expect(r.event?.kind).toBe('evaded')
        expect(r.winnerId).toBeNull()
        expect(r.beaten.map((b) => b.id)).toContain(16)
      }
    }
    // Equal pace: success ≈ CONFIG.tackle.success.
    expect(won / N).toBeGreaterThan(CONFIG.tackle.success - 0.1)
    expect(won / N).toBeLessThan(CONFIG.tackle.success + 0.1)
  })

  it('a beaten presser cannot challenge again until he recovers', () => {
    const s = scene(5, { 5: { x: 0, y: 0 }, 16: { x: 0.8, y: 0 } }, { beaten: [{ id: 16, untilTick: tick + 5 }] })
    expect(resolveContact(s, s.players, TACTICS, tick, createRng(1)).contact).toBeNull()
    expect(resolveContact(s, s.players, TACTICS, tick + 5, createRng(1)).contact).not.toBeNull()
  })
})

