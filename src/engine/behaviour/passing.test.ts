import { describe, expect, it } from 'vitest'
import { createTeamTactic } from '../formation/tactic'
import type { Vec2 } from '../geometry/vec2'
import type { PassOption, PlayerState, TeamTactic } from '../model/types'
import { createRng } from '../sim/rng'
import { choosePass, evaluatePassOptions, holdSeconds, type PassingInput } from './passing'

const home = createTeamTactic('H', '4-3-3')
const away = createTeamTactic('A', '4-4-2')

/** 22 players: home spread across our half, away parked far away unless placed. */
function players(place: Record<number, Vec2> = {}): PlayerState[] {
  return Array.from({ length: 22 }, (_, id) => ({
    id,
    pos: place[id] ?? (id < 11 ? { x: -40 + id * 4, y: (id % 2 ? 1 : -1) * (id * 2) } : { x: 50, y: -33 + (id - 11) * 6 }),
    vel: { x: 0, y: 0 },
    facing: 0,
  }))
}

function input(ps: PlayerState[], over: Partial<PassingInput> = {}, tactics: { home: TeamTactic; away: TeamTactic } = { home, away }): PassingInput {
  return { side: 'home', carrierId: 5, ball: ps[5]?.pos ?? { x: 0, y: 0 }, players: ps, tactics, offsideLimitX: 40, ...over }
}

describe('evaluatePassOptions', () => {
  it('never offers the carrier himself, and sorts best first', () => {
    const opts = evaluatePassOptions(input(players()))
    expect(opts.some((o) => o.receiverId === 5)).toBe(false)
    for (let i = 1; i < opts.length; i++) expect((opts[i - 1] as PassOption).score).toBeGreaterThanOrEqual((opts[i] as PassOption).score)
  })

  it('excludes receivers in an offside position (D-040)', () => {
    const ps = players({ 9: { x: 20, y: 0 } })
    expect(evaluatePassOptions(input(ps, { offsideLimitX: 10 })).some((o) => o.receiverId === 9)).toBe(false)
    expect(evaluatePassOptions(input(ps, { offsideLimitX: 25 })).some((o) => o.receiverId === 9)).toBe(true)
  })

  it('excludes passes that are too short or too long for a ground pass', () => {
    const ps = players({ 5: { x: 0, y: 0 }, 6: { x: 2, y: 0 }, 7: { x: 0, y: 30 }, 1: { x: -48, y: 0 } })
    const ids = evaluatePassOptions(input(ps)).map((o) => o.receiverId)
    expect(ids).not.toContain(6) // 2 m
    expect(ids).toContain(7) // 30 m
    expect(ids).not.toContain(1) // 48 m
  })

  it('an opponent in the lane lowers p for that receiver', () => {
    const base = players({ 5: { x: 0, y: 0 }, 9: { x: 20, y: 0 } })
    const marked = players({ 5: { x: 0, y: 0 }, 9: { x: 20, y: 0 }, 15: { x: 10, y: 0.5 } })
    const p = (ps: PlayerState[]) => evaluatePassOptions(input(ps)).find((o) => o.receiverId === 9)?.p ?? NaN
    expect(p(marked)).toBeLessThan(0.2)
    expect(p(base)).toBeGreaterThan(0.9)
  })

  it('an opponent already running into the lane is more dangerous than one standing (momentum, M5)', () => {
    const place = { 5: { x: 0, y: 0 }, 9: { x: 20, y: 0 }, 15: { x: 10, y: 5 } }
    const standing = players(place)
    const running = standing.map((p) => (p.id === 15 ? { ...p, vel: { x: 0, y: -6 } } : p))
    const p = (ps: PlayerState[]) => evaluatePassOptions(input(ps)).find((o) => o.receiverId === 9)?.p ?? NaN
    expect(p(running)).toBeLessThan(p(standing))
  })

  it('counts opposition lines the pass goes through', () => {
    const ps = players({
      5: { x: 0, y: 0 },
      9: { x: 30, y: 0 },
      12: { x: 10, y: -20 },
      13: { x: 10, y: 20 },
      14: { x: 20, y: -20 },
      15: { x: 20, y: 20 },
    })
    expect(evaluatePassOptions(input(ps)).find((o) => o.receiverId === 9)?.linesBroken).toBe(2)
  })

  it('a more direct team values a forward pass more, relative to a backward one', () => {
    const ps = players({ 5: { x: 0, y: 0 }, 9: { x: 25, y: 0 }, 2: { x: -20, y: 0 } })
    const gap = (directness: number) => {
      const h = { ...home, params: { ...home.params, directness } }
      const o = evaluatePassOptions(input(ps, {}, { home: h, away }))
      const fwd = o.find((x) => x.receiverId === 9)?.score ?? NaN
      const back = o.find((x) => x.receiverId === 2)?.score ?? NaN
      return fwd - back
    }
    expect(gap(1)).toBeGreaterThan(gap(0))
  })

  it('is deterministic', () => {
    expect(evaluatePassOptions(input(players()))).toEqual(evaluatePassOptions(input(players())))
  })
})

describe('choosePass', () => {
  const opt = (receiverId: number, score: number) => ({ receiverId, score }) as PassOption

  it('returns null without options and leaves the RNG untouched', () => {
    const rng = createRng(7)
    expect(choosePass([], 0.01, rng)).toEqual([null, rng])
  })

  it('a cold temperature always picks the best', () => {
    let rng = createRng(3)
    for (let i = 0; i < 50; i++) {
      const [idx, next] = choosePass([opt(1, 0.05), opt(2, 0.02)], 0.0005, rng)
      expect(idx).toBe(0)
      rng = next
    }
  })

  it('a warm temperature sometimes picks the second option, reproducibly per seed', () => {
    const picks = (seed: number) => {
      let rng = createRng(seed)
      const out: (number | null)[] = []
      for (let i = 0; i < 200; i++) {
        const [idx, next] = choosePass([opt(1, 0.05), opt(2, 0.045)], 0.01, rng)
        out.push(idx)
        rng = next
      }
      return out
    }
    expect(picks(1)).toContain(1)
    expect(picks(1)).toEqual(picks(1))
  })
})

describe('holdSeconds', () => {
  it('more space means more time on the ball; direct teams play quicker', () => {
    expect(holdSeconds(20, 0.5)).toBeGreaterThan(holdSeconds(2, 0.5))
    expect(holdSeconds(10, 1)).toBeLessThan(holdSeconds(10, 0))
  })
})
