import { clampToPitch, sub, worldToTeam, type TeamSide, type Vec2 } from '../../engine'

/**
 * Pointer travel (m) before a press on a token becomes a drag. Below this it
 * is a click (select only), so selecting never nudges a slot by accident.
 */
export const DRAG_THRESHOLD_M = 0.25

/**
 * Where a dragged token should go, in the WORLD frame: the ground point under
 * the pointer minus the grab offset (so the token doesn't jump to the cursor),
 * clamped to the pitch.
 */
export function dragWorldPosition(groundPoint: Vec2, grabOffset: Vec2): Vec2 {
  return clampToPitch(sub(groundPoint, grabOffset))
}

/** The slot override to store for a drag ending at `worldPos` (team frame, D-024). */
export function dragToSlotOverride(worldPos: Vec2, side: TeamSide): Vec2 {
  return worldToTeam(clampToPitch(worldPos), side)
}
