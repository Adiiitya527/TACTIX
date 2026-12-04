import type { RoleId } from './types'

export type Line = 'goalkeeper' | 'defence' | 'midfield' | 'attack'

export interface RoleDefinition {
  readonly id: RoleId
  readonly label: string
  /** Short tag for tight UI spaces. */
  readonly short: string
  readonly line: Line
}

/**
 * MVP role definitions (PRD §2.3). Behaviour (modifier ids) is added in M3;
 * until then a role only carries its label and line.
 */
export const ROLES: Readonly<Record<RoleId, RoleDefinition>> = Object.freeze({
  goalkeeper: { id: 'goalkeeper', label: 'Goalkeeper', short: 'GK', line: 'goalkeeper' },
  centreBack: { id: 'centreBack', label: 'Centre-back', short: 'CB', line: 'defence' },
  fullBack: { id: 'fullBack', label: 'Full-back (attacking)', short: 'FB', line: 'defence' },
  invertedFullBack: { id: 'invertedFullBack', label: 'Inverted full-back', short: 'IFB', line: 'defence' },
  pivot: { id: 'pivot', label: 'Pivot', short: 'PIV', line: 'midfield' },
  boxToBox: { id: 'boxToBox', label: 'Box-to-box midfielder', short: 'B2B', line: 'midfield' },
  advancedPlaymaker: { id: 'advancedPlaymaker', label: 'Advanced playmaker', short: 'AP', line: 'midfield' },
  traditionalWinger: { id: 'traditionalWinger', label: 'Traditional winger', short: 'TW', line: 'attack' },
  invertedWinger: { id: 'invertedWinger', label: 'Inverted winger', short: 'IW', line: 'attack' },
  advancedForward: { id: 'advancedForward', label: 'Advanced forward', short: 'AF', line: 'attack' },
  falseNine: { id: 'falseNine', label: 'False nine', short: 'F9', line: 'attack' },
})
