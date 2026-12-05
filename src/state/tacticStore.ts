import { create } from 'zustand'
import {
  createTeamTactic,
  getTeamPreset,
  withParams,
  withFormation,
  withPlayer,
  withSlotOverride,
  type FormationId,
  type PlayerSetup,
  type SlotOverride,
  type TeamParams,
  type TeamPresetId,
  type TeamSide,
  type TeamTactic,
} from '../engine'

/** Kit colours (sRGB hex). Presentation config, so it lives here, not in the engine. */
export interface Kit {
  readonly primary: string
  /** Shirt-number colour on the primary kit. */
  readonly ink: string
  readonly goalkeeper: string
  readonly goalkeeperInk: string
}

/** One side's full configuration: the engine-facing tactic plus its kit. */
export interface TeamConfig extends TeamTactic {
  readonly kit: Kit
}

export type Teams = Readonly<Record<TeamSide, TeamConfig>>

interface TacticState {
  readonly teams: Teams
  setFormation: (side: TeamSide, formationId: FormationId) => void
  /** Commit a dragged slot position (team frame) or clear it with null. */
  setSlotOverride: (side: TeamSide, slotIndex: number, pos: SlotOverride) => void
  resetSlotOverrides: (side: TeamSide) => void
  updatePlayer: (side: TeamSide, slotIndex: number, patch: Partial<PlayerSetup>) => void
  /** Team parameters (0–1, clamped). Apply live, like every tactic edit. */
  setParams: (side: TeamSide, patch: Partial<TeamParams>) => void
  applyTeamPreset: (side: TeamSide, id: TeamPresetId) => void
  /** Replace everything, e.g. after loading a saved tactic. */
  loadTeams: (teams: Teams) => void
}

// Blue vs amber stays distinguishable for the common colour-vision deficiencies;
// goalkeepers get a third and fourth colour, as the Laws require.
export const DEFAULT_TEAMS: Teams = {
  home: {
    ...createTeamTactic('Home', '4-3-3'),
    kit: { primary: '#3b82f6', ink: '#ffffff', goalkeeper: '#e5e7eb', goalkeeperInk: '#111827' },
  },
  away: {
    ...createTeamTactic('Away', '4-4-2'),
    kit: { primary: '#f59e0b', ink: '#1c1917', goalkeeper: '#a855f7', goalkeeperInk: '#ffffff' },
  },
}

/** Tactic configuration (ARCHITECTURE.md §5). Never holds per-frame data. */
export const useTacticStore = create<TacticState>()((set) => {
  /** Applies a pure TeamTactic update to one side, keeping its kit. */
  const update = (side: TeamSide, fn: (t: TeamConfig) => TeamTactic) =>
    set((s) => {
      const current = s.teams[side]
      const next = fn(current)
      return next === current ? s : { teams: { ...s.teams, [side]: { ...next, kit: current.kit } } }
    })

  return {
    teams: DEFAULT_TEAMS,
    setFormation: (side, formationId) => update(side, (t) => withFormation(t, formationId)),
    setSlotOverride: (side, slotIndex, pos) => update(side, (t) => withSlotOverride(t, slotIndex, pos)),
    resetSlotOverrides: (side) => update(side, (t) => ({ ...t, slotOverrides: t.slotOverrides.map(() => null) })),
    updatePlayer: (side, slotIndex, patch) => update(side, (t) => withPlayer(t, slotIndex, patch)),
    setParams: (side, patch) => update(side, (t) => withParams(t, patch)),
    applyTeamPreset: (side, id) => update(side, (t) => ({ ...t, params: getTeamPreset(id).params })),
    loadTeams: (teams) => set({ teams }),
  }
})
