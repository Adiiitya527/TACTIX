import { teamToWorld, teamToWorldAngle, type TeamSide } from '../geometry/frames'
import type { Vec2 } from '../geometry/vec2'
import type { Formation, Slot } from '../model/types'

export interface WorldSlot {
  readonly slotIndex: number
  readonly slot: Slot
  /** Slot position in the world frame. */
  readonly pos: Vec2
  /** Default heading in the world frame: toward the opponent's goal. */
  readonly facing: number
}

/**
 * Places a formation's slots in the world frame for the given side.
 * Slot overrides from editor drags arrive in M2.
 */
export function worldSlots(formation: Formation, side: TeamSide): WorldSlot[] {
  // In the team frame every team attacks +x, i.e. heading 0.
  const facing = teamToWorldAngle(0, side)
  return formation.slots.map((slot, slotIndex) => ({
    slotIndex,
    slot,
    pos: teamToWorld(slot.position, side),
    facing,
  }))
}
