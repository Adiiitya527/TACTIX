import { teamToWorld, teamToWorldAngle, type TeamSide } from '../geometry/frames'
import type { Vec2 } from '../geometry/vec2'
import type { Slot, TeamTactic } from '../model/types'
import { getFormation } from './presets'
import { slotPosition } from './tactic'

export interface WorldSlot {
  readonly slotIndex: number
  readonly slot: Slot
  /** Base slot position (override if set) in the world frame. */
  readonly pos: Vec2
  /** Default heading in the world frame: toward the opponent's goal. */
  readonly facing: number
}

/** Places a team's base slots (with editor overrides applied) in the world frame. */
export function worldSlots(tactic: TeamTactic, side: TeamSide): WorldSlot[] {
  // In the team frame every team attacks +x, i.e. heading 0.
  const facing = teamToWorldAngle(0, side)
  return getFormation(tactic.formationId).slots.map((slot, slotIndex) => ({
    slotIndex,
    slot,
    pos: teamToWorld(slotPosition(tactic, slotIndex), side),
    facing,
  }))
}
