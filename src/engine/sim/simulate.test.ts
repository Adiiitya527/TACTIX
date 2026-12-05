/**
 * Simulate mode (M4) as scenario tests: autonomous play with passing,
 * interceptions and possession changes, seeded and deterministic.
 */
import { describe, expect, it } from 'vitest'
import { createTeamTactic } from '../formation/tactic'
import { PITCH } from '../geometry/pitch'
import type { SimEvent, Snapshot, TeamTactic } from '../model/types'
import { mean } from '../analysis/metrics'
import { sumContributions } from '../positioning/pipeline'
import { createInitialSnapshot } from './initial'
import { runSim, TICK_DT } from './runner'
import { step, type StepInput } from './step'

const home = createTeamTactic('Home', '4-3-3')
const away = createTeamTactic('Away', '4-4-2')
const SIM: StepInput = { tactics: { home, away }, control: { kind: 'simulate' } }

/** Runs and collects every new event. */
function play(seed: number, ticks: number, h: TeamTactic = home, a: TeamTactic = away) {
  const input: StepInput = { tactics: { home: h, away: a }, control: { kind: 'simulate' } }
  let s = createInitialSnapshot(h, a, seed)
  const events: SimEvent[] = []
  const snaps: Snapshot[] = []
  for (let i = 0; i < ticks; i++) {
    s = step(s, input, TICK_DT)
    if (s.lastEvent && s.lastEvent !== events[events.length - 1]) events.push(s.lastEvent)
    snaps.push(s)
  }
  return { final: s, events, snaps }
}

// Whole-match scenario tests play thousands of ticks; give them room when files run in parallel.
describe('simulate mode', { timeout: 30_000 }, () => {
  it('starts with the home goalkeeper on the ball (D-035)', () => {
    const s = createInitialSnapshot(home, away)
    expect(s.ball.mode).toBe('controlled')
    expect(s.ball.carrierId).toBe(0)
    expect(s.possession).toBe('home')
  })

  it('is deterministic: same seed, identical snapshot after a minute', () => {
    const a = runSim(createInitialSnapshot(home, away, 42), SIM, 1200)
    const b = runSim(createInitialSnapshot(home, away, 42), SIM, 1200)
    expect(a).toEqual(b)
  })

  it('different seeds give different matches', () => {
    const a = runSim(createInitialSnapshot(home, away, 1), SIM, 1200)
    const b = runSim(createInitialSnapshot(home, away, 2), SIM, 1200)
    expect(a.ball.pos).not.toEqual(b.ball.pos)
  })

  it('the keeper plays the first pass within a few seconds', () => {
    const { events } = play(1, 100)
    expect(events[0]?.kind).toBe('pass')
    expect(events[0]?.kind === 'pass' && events[0].passerId).toBe(0)
  })

  it('every pass is followed by a reception, interception, loose ball or (rarely) a restart', () => {
    const { events } = play(3, 2400)
    for (const [i, e] of events.entries()) {
      if (e.kind !== 'pass') continue
      const next = events[i + 1]
      if (next) expect(['received', 'intercepted', 'loose', 'outOfPlay']).toContain(next.kind)
    }
  })

  it('possession changes hands over two minutes (on at least one of several seeds)', () => {
    const changes = [1, 2, 3].map((seed) => play(seed, 2400).events.filter((e) => e.kind === 'intercepted').length)
    expect(Math.max(...changes)).toBeGreaterThan(0)
  })

  it('a realistic share of passes is completed (tuning guard, not a football fact)', () => {
    let passes = 0
    let completed = 0
    for (const seed of [1, 2, 3, 4, 5]) {
      const { events } = play(seed, 2400)
      passes += events.filter((e) => e.kind === 'pass').length
      completed += events.filter((e) => e.kind === 'received').length
    }
    const rate = completed / passes
    // ASSUMPTION: men's top-level completion is typically ~75–90 %; we only guard a broad band.
    expect(rate).toBeGreaterThan(0.6)
    expect(rate).toBeLessThan(0.98)
  })

  describe('pressing and transitions (M5)', () => {
    const runs = [1, 2, 3, 4, 5].map((seed) => play(seed, 2400))

    it('challenges happen: some tackles won, some evaded', () => {
      const kinds = runs.flatMap((r) => r.events.map((e) => e.kind))
      expect(kinds.filter((k) => k === 'tackled').length).toBeGreaterThan(0)
      expect(kinds.filter((k) => k === 'evaded').length).toBeGreaterThan(0)
    })

    it('situational press triggers fire, not only counter-presses', () => {
      const triggers = new Set(runs.flatMap((r) => r.snaps.flatMap((s) => (s.press ? [s.press.trigger] : []))))
      expect(triggers.has('counterPress')).toBe(true)
      expect([...triggers].filter((t) => t !== 'counterPress').length).toBeGreaterThanOrEqual(2)
    })

    it('possession is shared (tuning guard: equal teams, roughly balanced over seeds)', () => {
      const homeShare = mean(runs.map((r) => r.snaps.filter((s) => s.possession === 'home').length / r.snaps.length))
      expect(homeShare).toBeGreaterThan(0.35)
      expect(homeShare).toBeLessThan(0.65)
    })

    it('a turnover opens both windows: losers counter-press, winners attack', () => {
      const snaps = runs[0]?.snaps ?? []
      const i = snaps.findIndex((x) => x.turnover?.tick === x.tick)
      const s = snaps[i]
      const after = snaps[i + 1] // phases are decided at the start of a tick, from the previous snapshot
      expect(s?.turnover && after).toBeTruthy()
      if (!s?.turnover || !after) return
      const winner = s.turnover.winner
      const loser = winner === 'home' ? 'away' : 'home'
      expect(s.press).toMatchObject({ side: loser, trigger: 'counterPress' })
      expect(after.phase[loser]).toBe('transitionDefence')
      expect(after.phase[winner]).toBe('transitionAttack')
    })

    it('press assignments only ever use the defending team’s outfield players', () => {
      for (const s of runs[0]?.snaps ?? []) {
        for (const a of s.pressAssignments) {
          expect(a.presserId % 11).not.toBe(0)
          expect(a.presserId < 11 ? 'home' : 'away').not.toBe(s.possession)
        }
      }
    })
  })

  it('the ball never leaves the pitch, players stay within a 3 m apron, nothing is NaN', () => {
    const { snaps } = play(5, 6000)
    for (const s of snaps) {
      expect(Math.abs(s.ball.pos.x)).toBeLessThanOrEqual(PITCH.halfLength)
      expect(Math.abs(s.ball.pos.y)).toBeLessThanOrEqual(PITCH.halfWidth)
      for (const p of s.players) {
        expect(Number.isFinite(p.pos.x) && Number.isFinite(p.pos.y)).toBe(true)
        // ASSUMPTION: players may run a few metres past a line while braking, e.g.
        // sprinting after a ball that goes out and fetching it for the throw-in.
        expect(Math.abs(p.pos.x)).toBeLessThanOrEqual(PITCH.halfLength + 3)
        expect(Math.abs(p.pos.y)).toBeLessThanOrEqual(PITCH.halfWidth + 3)
      }
    }
  })

  it('contributions still sum to the target with ball behaviours, and behaviours are labelled', () => {
    const { snaps } = play(2, 600)
    let behaviours = 0
    for (const s of snaps.filter((_, i) => i % 10 === 0)) {
      for (const t of s.targets) {
        const sum = sumContributions(t.contributions)
        expect(sum.x).toBeCloseTo(t.target.x, 9)
        expect(sum.y).toBeCloseTo(t.target.y, 9)
        behaviours += t.contributions.filter((c) => c.source === 'behaviour').length
      }
    }
    expect(behaviours).toBeGreaterThan(0)
  })

  it('the carrier exposes his scored pass options for the overlay', () => {
    const { snaps } = play(1, 200)
    const withOptions = snaps.find((s) => s.ball.mode === 'controlled' && s.passOptions.length > 0)
    expect(withOptions).toBeDefined()
    for (const o of withOptions?.passOptions ?? []) {
      expect(o.p).toBeGreaterThanOrEqual(0)
      expect(o.p).toBeLessThanOrEqual(1)
    }
  })

  it('scrub mode still ignores the engine ball (M3 behaviour unchanged)', () => {
    const scrub: StepInput = { tactics: { home, away }, control: { kind: 'scrub', possession: 'away', ball: { x: 10, y: 5 } } }
    const s = runSim(createInitialSnapshot(home, away), scrub, 50)
    expect(s.ball.pos).toEqual({ x: 10, y: 5 })
    expect(s.possession).toBe('away')
    expect(s.pass).toBeNull()
  })
})
