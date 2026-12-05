import { describe, expect, it } from 'vitest'
import { createInitialSnapshot } from '../sim/initial'
import { runSim } from '../sim/runner'
import { createTeamTactic, DEFAULT_TEAM_PARAMS, withParams } from './tactic'
import { getTeamPreset, matchingPreset, TEAM_PARAM_KEYS, TEAM_PRESETS } from './teamPresets'

describe('team-parameter presets (PRD §2.4)', () => {
  it('has the four named presets, every value in 0–1', () => {
    expect(TEAM_PRESETS.map((p) => p.name)).toEqual(['Positional Play', 'Gegenpress', 'Mid-Block', 'Low Block & Counter'])
    for (const p of TEAM_PRESETS) {
      for (const k of TEAM_PARAM_KEYS) {
        expect(p.params[k]).toBeGreaterThanOrEqual(0)
        expect(p.params[k]).toBeLessThanOrEqual(1)
      }
    }
  })

  it('presets are distinct along the axes their names promise', () => {
    const g = getTeamPreset('gegenpress').params
    const l = getTeamPreset('lowBlockCounter').params
    const pp = getTeamPreset('positionalPlay').params
    expect(g.pressingIntensity).toBeGreaterThan(l.pressingIntensity)
    expect(g.blockHeight).toBeGreaterThan(l.blockHeight)
    expect(l.directness).toBeGreaterThan(pp.directness)
    expect(pp.widthInPossession).toBeGreaterThan(l.widthInPossession)
  })

  it('recognises a preset until a slider moves', () => {
    const p = getTeamPreset('midBlock').params
    expect(matchingPreset(p)).toBe('midBlock')
    expect(matchingPreset({ ...p, directness: p.directness + 0.01 })).toBeNull()
    expect(matchingPreset(DEFAULT_TEAM_PARAMS)).toBeNull()
  })

  it('unknown preset ids throw', () => {
    expect(() => getTeamPreset('tikiTaka' as never)).toThrow(RangeError)
  })
})

describe('withParams', () => {
  const t = createTeamTactic('Home', '4-3-3')

  it('patches only the given parameters', () => {
    const u = withParams(t, { blockHeight: 0.9 })
    expect(u.params).toEqual({ ...t.params, blockHeight: 0.9 })
    expect(t.params.blockHeight).toBe(0.5) // input untouched
  })

  it('clamps to 0–1 and rejects non-finite values', () => {
    expect(withParams(t, { compactness: 1.4, directness: -0.2 }).params).toMatchObject({ compactness: 1, directness: 0 })
    expect(() => withParams(t, { compactness: Number.NaN })).toThrow(RangeError)
  })
})

describe('presets change the shape on the pitch (scenario)', () => {
  // Away defends with each preset while home has the ball at halfway; same start, 20 s to settle.
  function awayBackLine(id: 'gegenpress' | 'lowBlockCounter') {
    const home = createTeamTactic('H', '4-3-3')
    const away = { ...createTeamTactic('A', '4-4-2'), params: getTeamPreset(id).params }
    const s = runSim(createInitialSnapshot(home, away), { tactics: { home, away }, control: { kind: 'scrub', possession: 'home', ball: { x: 0, y: 0 } } }, 400)
    // Away back four (slots 1–4) in away's team frame (−x in the world).
    const xs = [12, 13, 14, 15].map((id) => -(s.players[id]?.pos.x ?? NaN))
    const outfield = s.players.slice(12).map((p) => -p.pos.x)
    return { line: xs.reduce((a, b) => a + b, 0) / 4, depth: Math.max(...outfield) - Math.min(...outfield) }
  }
  const high = awayBackLine('gegenpress')
  const low = awayBackLine('lowBlockCounter')

  it('Gegenpress defends much higher than Low Block & Counter', () => {
    expect(high.line - low.line).toBeGreaterThan(10)
  })

  it('Low Block & Counter is the more compact block', () => {
    expect(low.depth).toBeLessThan(high.depth)
  })
})
