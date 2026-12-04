import { describe, expect, it } from 'vitest'
import { createTeamTactic, withPlayer, withSlotOverride } from '../engine'
import {
  CURRENT_SCHEMA_VERSION,
  parseSavedTactic,
  parseTacticJson,
  serializeTactic,
  tacticToJson,
  type SavedTactic,
  type TeamsData,
} from './schema'

const kit = { primary: '#3b82f6', ink: '#ffffff', goalkeeper: '#e5e7eb', goalkeeperInk: '#111827' }
const SAVED_AT = '2026-12-04T10:00:00.000Z'

function teams(): TeamsData {
  let home = createTeamTactic('Home', '4-3-3')
  home = withSlotOverride(home, 1, { x: -25, y: -12 }) // inverted-full-back-ish tuck
  home = withPlayer(home, 5, { name: 'Pivot', number: 16, attributes: { pace: 0.4, passing: 0.9 } })
  return { home: { ...home, kit }, away: { ...createTeamTactic('Away', '3-5-2'), kit } }
}

/** A deep, mutable copy of a valid file, for corrupting in tests. */
function validFile(): SavedTactic {
  return JSON.parse(tacticToJson(serializeTactic(teams(), SAVED_AT))) as SavedTactic
}

describe('save file schema', () => {
  it('round-trips the editor state through JSON', () => {
    const t = teams()
    const parsed = parseTacticJson(tacticToJson(serializeTactic(t, SAVED_AT)))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.value.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
    expect(parsed.value.teams.home.slotOverrides[1]).toEqual({ x: -25, y: -12 })
    expect(parsed.value.teams.home.players[5]?.name).toBe('Pivot')
    // Everything the editor holds survives the round trip.
    expect(parsed.value.teams).toEqual(JSON.parse(JSON.stringify(t)))
  })

  it('rejects files that are not TACTIX tactics', () => {
    expect(parseSavedTactic(null)).toMatchObject({ ok: false })
    expect(parseSavedTactic({ hello: 'world' })).toMatchObject({ ok: false, error: expect.stringContaining('not a TACTIX') })
    expect(parseTacticJson('{ not json')).toMatchObject({ ok: false, error: expect.stringContaining('not valid JSON') })
  })

  it('rejects a missing or newer schema version with a clear message', () => {
    const noVersion: Record<string, unknown> = { ...validFile() }
    delete noVersion.schemaVersion
    expect(parseSavedTactic(noVersion)).toMatchObject({ ok: false, error: expect.stringContaining('schemaVersion') })
    expect(parseSavedTactic({ ...validFile(), schemaVersion: 99 })).toMatchObject({
      ok: false,
      error: expect.stringContaining('newer TACTIX'),
    })
  })

  it('rejects a team without exactly 11 players', () => {
    const f = validFile()
    f.teams.home.players.pop()
    const r = parseSavedTactic(f)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toContain('players')
  })

  it('rejects a second goalkeeper or an outfield goalkeeper slot', () => {
    const twoKeepers = validFile()
    const p = twoKeepers.teams.away.players[4]
    if (p) p.role = 'goalkeeper'
    expect(parseSavedTactic(twoKeepers)).toMatchObject({ ok: false, error: expect.stringContaining('only player 1') })

    const noKeeper = validFile()
    const gk = noKeeper.teams.home.players[0]
    if (gk) gk.role = 'centreBack'
    expect(parseSavedTactic(noKeeper)).toMatchObject({ ok: false, error: expect.stringContaining('must be the goalkeeper') })
  })

  it('rejects out-of-range values', () => {
    const badNumber = validFile()
    const p = badNumber.teams.home.players[3]
    if (p) p.number = 0
    expect(parseSavedTactic(badNumber).ok).toBe(false)

    const offPitch = validFile()
    offPitch.teams.home.slotOverrides[2] = { x: -60, y: 0 }
    expect(parseSavedTactic(offPitch).ok).toBe(false)

    const badParam = validFile()
    badParam.teams.away.params.blockHeight = 1.5
    expect(parseSavedTactic(badParam).ok).toBe(false)

    const badKit = validFile()
    badKit.teams.away.kit.primary = 'blue'
    expect(parseSavedTactic(badKit).ok).toBe(false)
  })

  it('rejects unknown formations and roles', () => {
    const f = validFile() as unknown as { teams: { home: { formationId: string } } }
    f.teams.home.formationId = '2-3-5'
    expect(parseSavedTactic(f).ok).toBe(false)
  })
})
