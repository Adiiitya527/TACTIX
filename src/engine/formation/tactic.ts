import { clampToPitch } from '../geometry/pitch'
import type { Vec2 } from '../geometry/vec2'
import type { FormationId, PlayerAttributes, PlayerSetup, SlotOverride, TeamParams, TeamTactic } from '../model/types'
import { getFormation } from './presets'

export const PLAYERS_PER_TEAM = 11

// ASSUMPTION: neutral 0.5 on every axis. Named presets (teamPresets.ts) are opt-in,
// so the default match is not tied to any style.
export const DEFAULT_TEAM_PARAMS: TeamParams = Object.freeze({
  blockHeight: 0.5,
  pressingIntensity: 0.5,
  widthInPossession: 0.5,
  compactness: 0.5,
  directness: 0.5,
})

// ASSUMPTION: every player starts at 0.6 pace and passing (slightly above
// average) so attribute edits can move either way. Not derived from data.
export const DEFAULT_ATTRIBUTES: PlayerAttributes = Object.freeze({ pace: 0.6, passing: 0.6 })

/** A fresh tactic: preset roles and numbers, no names, no position overrides. */
export function createTeamTactic(name: string, formationId: FormationId): TeamTactic {
  const formation = getFormation(formationId)
  return {
    name,
    formationId,
    params: DEFAULT_TEAM_PARAMS,
    players: formation.slots.map(
      (slot): PlayerSetup => ({ name: '', number: slot.number, role: slot.role, attributes: DEFAULT_ATTRIBUTES }),
    ),
    slotOverrides: formation.slots.map(() => null),
  }
}

/**
 * Switches formation (D-022): players keep name, number and attributes; roles
 * reset to the new slots' defaults; position overrides are cleared because
 * they were relative to the old shape.
 */
export function withFormation(tactic: TeamTactic, formationId: FormationId): TeamTactic {
  if (formationId === tactic.formationId) return tactic
  const formation = getFormation(formationId)
  return {
    ...tactic,
    formationId,
    players: tactic.players.map((p, i) => ({ ...p, role: formation.slots[i]?.role ?? p.role })),
    slotOverrides: formation.slots.map(() => null),
  }
}

/** Sets or clears (null) one slot override. Positions are clamped to the pitch (D-024). */
export function withSlotOverride(tactic: TeamTactic, slotIndex: number, pos: SlotOverride): TeamTactic {
  assertSlotIndex(slotIndex)
  const slotOverrides = [...tactic.slotOverrides]
  slotOverrides[slotIndex] = pos === null ? null : clampToPitch(pos)
  return { ...tactic, slotOverrides }
}

export function withPlayer(tactic: TeamTactic, slotIndex: number, patch: Partial<PlayerSetup>): TeamTactic {
  assertSlotIndex(slotIndex)
  const players = tactic.players.map((p, i) => (i === slotIndex ? { ...p, ...patch } : p))
  return { ...tactic, players }
}

/**
 * Updates team parameters (PRD §2.4). Values are clamped to 0–1; a non-finite
 * value is a programming error and throws.
 */
export function withParams(tactic: TeamTactic, patch: Partial<TeamParams>): TeamTactic {
  const params = { ...tactic.params }
  for (const [k, v] of Object.entries(patch) as [keyof TeamParams, number | undefined][]) {
    if (v === undefined) continue
    if (!Number.isFinite(v)) throw new RangeError(`withParams: ${k} must be finite`)
    params[k] = Math.min(1, Math.max(0, v))
  }
  return { ...tactic, params }
}

/** Base slot position in the team frame: the override if set, else the preset. */
export function slotPosition(tactic: TeamTactic, slotIndex: number): Vec2 {
  const override = tactic.slotOverrides[slotIndex]
  if (override) return override
  const slot = getFormation(tactic.formationId).slots[slotIndex]
  if (!slot) throw new RangeError(`slotPosition: no slot ${slotIndex}`)
  return slot.position
}

/** Slot indices (within one team) whose shirt number is used more than once. */
export function duplicateNumberSlots(tactic: TeamTactic): Set<number> {
  const seen = new Map<number, number>()
  for (const p of tactic.players) seen.set(p.number, (seen.get(p.number) ?? 0) + 1)
  const dup = new Set<number>()
  tactic.players.forEach((p, i) => {
    if ((seen.get(p.number) ?? 0) > 1) dup.add(i)
  })
  return dup
}

function assertSlotIndex(i: number): void {
  if (!Number.isInteger(i) || i < 0 || i >= PLAYERS_PER_TEAM) throw new RangeError(`invalid slot index ${i}`)
}
