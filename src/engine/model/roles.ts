import type { RoleId } from './types'

export type Line = 'goalkeeper' | 'defence' | 'midfield' | 'attack'

export interface RoleDefinition {
  readonly id: RoleId
  readonly label: string
  /** Short tag for tight UI spaces. */
  readonly short: string
  readonly line: Line
  /** What the role does in this engine, in one line (shown in the inspector). */
  readonly description: string
}

/**
 * MVP role definitions (PRD §2.3). Behaviour lives in positioning/roles/*.ts;
 * the description summarises it as implemented (SIMULATION_ENGINE.md §2.3).
 */
export const ROLES: Readonly<Record<RoleId, RoleDefinition>> = Object.freeze({
  goalkeeper: { id: 'goalkeeper', label: 'Goalkeeper', short: 'GK', line: 'goalkeeper', description: 'Stays near his goal and steps up with the back line.' },
  centreBack: { id: 'centreBack', label: 'Centre-back', short: 'CB', line: 'defence', description: 'Splits wide in build-up; holds the line without the ball.' },
  fullBack: { id: 'fullBack', label: 'Full-back (attacking)', short: 'FB', line: 'defence', description: 'Pushes high and wide as the team progresses; back line without the ball.' },
  invertedFullBack: { id: 'invertedFullBack', label: 'Inverted full-back', short: 'IFB', line: 'defence', description: 'Moves into the half-space beside the pivot in build-up and progression; back line without the ball.' },
  pivot: { id: 'pivot', label: 'Pivot', short: 'PIV', line: 'midfield', description: 'Stays central ahead of the centre-backs and shifts to the ball; screens them without it.' },
  boxToBox: { id: 'boxToBox', label: 'Box-to-box midfielder', short: 'B2B', line: 'midfield', description: 'Arrives in the box in the final third; holds the midfield line without the ball.' },
  advancedPlaymaker: { id: 'advancedPlaymaker', label: 'Advanced playmaker', short: 'AP', line: 'midfield', description: 'Finds space between the opposition lines in the half-space; steps up to press without the ball.' },
  traditionalWinger: { id: 'traditionalWinger', label: 'Traditional winger', short: 'TW', line: 'attack', description: 'Holds width on the touchline; holds the midfield line without the ball.' },
  invertedWinger: { id: 'invertedWinger', label: 'Inverted winger', short: 'IW', line: 'attack', description: 'Keeps width until the final third, then moves into the half-space; narrows without the ball.' },
  advancedForward: { id: 'advancedForward', label: 'Advanced forward', short: 'AF', line: 'attack', description: "Plays on the last defender's shoulder, staying onside; leads the press." },
  falseNine: { id: 'falseNine', label: 'False nine', short: 'F9', line: 'attack', description: 'Drops between the opposition midfield and defence; leads the press.' },
})
