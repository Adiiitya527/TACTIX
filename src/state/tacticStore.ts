import { create } from 'zustand'
import type { FormationId, TeamSide } from '../engine'

/** Kit colours (sRGB hex). Presentation config, so it lives here, not in the engine. */
export interface Kit {
  readonly primary: string
  /** Shirt-number colour on the primary kit. */
  readonly ink: string
  readonly goalkeeper: string
  readonly goalkeeperInk: string
}

export interface TeamConfig {
  readonly name: string
  readonly formationId: FormationId
  readonly kit: Kit
}

interface TacticState {
  readonly teams: Readonly<Record<TeamSide, TeamConfig>>
  setFormation: (side: TeamSide, formationId: FormationId) => void
}

// Blue vs amber stays distinguishable for the common colour-vision deficiencies;
// goalkeepers get a third and fourth colour, as the Laws require.
export const DEFAULT_TEAMS: Readonly<Record<TeamSide, TeamConfig>> = {
  home: {
    name: 'Home',
    formationId: '4-3-3',
    kit: { primary: '#3b82f6', ink: '#ffffff', goalkeeper: '#e5e7eb', goalkeeperInk: '#111827' },
  },
  away: {
    name: 'Away',
    formationId: '4-4-2',
    kit: { primary: '#f59e0b', ink: '#1c1917', goalkeeper: '#a855f7', goalkeeperInk: '#ffffff' },
  },
}

/** Tactic configuration (ARCHITECTURE.md §5). Never holds per-frame data. */
export const useTacticStore = create<TacticState>()((set) => ({
  teams: DEFAULT_TEAMS,
  setFormation: (side, formationId) =>
    set((s) => ({ teams: { ...s.teams, [side]: { ...s.teams[side], formationId } } })),
}))
