import { z } from 'zod'
import {
  FORMATION_IDS,
  PITCH,
  PLAYERS_PER_TEAM,
  ROLES,
  type FormationId,
  type RoleId,
  type TeamSide,
  type TeamTactic,
} from '../engine'

/**
 * Save-file format (ARCHITECTURE.md §7). Depends on engine/model only.
 *
 * v1 stores BOTH teams (the whole editor setup) plus kits. Team parameters are
 * already included (at defaults until M6) so M3 does not need a v2 (D-025).
 * Any change to the shape must bump CURRENT_SCHEMA_VERSION and add a migration.
 */
export const CURRENT_SCHEMA_VERSION = 1

const unit = z.number().min(0).max(1)
const hexColour = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'expected a colour like #3b82f6')
const roleId = z.enum(Object.keys(ROLES) as [RoleId, ...RoleId[]])
const formationId = z.enum(FORMATION_IDS as [FormationId, ...FormationId[]])

const pitchPoint = z.object({
  x: z.number().min(-PITCH.halfLength).max(PITCH.halfLength),
  y: z.number().min(-PITCH.halfWidth).max(PITCH.halfWidth),
})

const playerSchema = z.object({
  name: z.string().max(32),
  number: z.number().int().min(1).max(99),
  role: roleId,
  attributes: z.object({ pace: unit, passing: unit }),
})

const kitSchema = z.object({
  primary: hexColour,
  ink: hexColour,
  goalkeeper: hexColour,
  goalkeeperInk: hexColour,
})

const teamSchema = z
  .object({
    name: z.string().min(1).max(32),
    formationId,
    params: z.object({
      blockHeight: unit,
      pressingIntensity: unit,
      widthInPossession: unit,
      compactness: unit,
      directness: unit,
    }),
    players: z.array(playerSchema).length(PLAYERS_PER_TEAM),
    slotOverrides: z.array(pitchPoint.nullable()).length(PLAYERS_PER_TEAM),
    kit: kitSchema,
  })
  .superRefine((team, ctx) => {
    // D-022: slot 0 is the goalkeeper and nobody else is.
    team.players.forEach((p, i) => {
      if ((i === 0) !== (p.role === 'goalkeeper')) {
        ctx.addIssue({
          code: 'custom',
          path: ['players', i, 'role'],
          message: i === 0 ? 'player 1 must be the goalkeeper' : 'only player 1 can be the goalkeeper',
        })
      }
    })
  })

export const savedTacticSchema = z.object({
  app: z.literal('tactix'),
  schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
  savedAt: z.iso.datetime(),
  teams: z.object({ home: teamSchema, away: teamSchema }),
})

export type SavedTactic = z.infer<typeof savedTacticSchema>
export type KitData = z.infer<typeof kitSchema>

/** What the editor holds for each side; structurally matches the tactic store. */
export type TeamsData = Readonly<Record<TeamSide, TeamTactic & { readonly kit: KitData }>>

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string }

/** Builds a save file from the editor state. `savedAt` is passed in to keep this pure. */
export function serializeTactic(teams: TeamsData, savedAt: string): SavedTactic {
  const team = (t: TeamsData[TeamSide]) => ({
    name: t.name,
    formationId: t.formationId,
    params: { ...t.params },
    players: t.players.map((p) => ({ name: p.name, number: p.number, role: p.role, attributes: { ...p.attributes } })),
    slotOverrides: t.slotOverrides.map((o) => (o ? { x: o.x, y: o.y } : null)),
    kit: { ...t.kit },
  })
  return { app: 'tactix', schemaVersion: CURRENT_SCHEMA_VERSION, savedAt, teams: { home: team(teams.home), away: team(teams.away) } }
}

/**
 * Validates unknown data (a parsed JSON file or a localStorage entry).
 * Never throws; errors are human-readable for the UI.
 */
export function parseSavedTactic(data: unknown): ParseResult<SavedTactic> {
  if (typeof data !== 'object' || data === null || (data as { app?: unknown }).app !== 'tactix') {
    return { ok: false, error: 'This is not a TACTIX tactic file.' }
  }
  const version = (data as { schemaVersion?: unknown }).schemaVersion
  if (typeof version !== 'number' || !Number.isInteger(version)) {
    return { ok: false, error: 'The file has no valid schemaVersion.' }
  }
  if (version > CURRENT_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `The file was saved by a newer TACTIX (schema v${version}); this version reads up to v${CURRENT_SCHEMA_VERSION}.`,
    }
  }
  // Migrations from older versions go here (none exist before v1).
  if (version < CURRENT_SCHEMA_VERSION) {
    return { ok: false, error: `Schema v${version} is not supported.` }
  }
  const result = savedTacticSchema.safeParse(data)
  return result.success
    ? { ok: true, value: result.data }
    : { ok: false, error: `The file is not a valid tactic:\n${z.prettifyError(result.error)}` }
}

/** JSON text → validated tactic. */
export function parseTacticJson(text: string): ParseResult<SavedTactic> {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, error: 'The file is not valid JSON.' }
  }
  return parseSavedTactic(data)
}

export function tacticToJson(tactic: SavedTactic): string {
  return `${JSON.stringify(tactic, null, 2)}\n`
}
