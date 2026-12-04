import type { Vec2 } from './vec2'

/**
 * Pitch geometry in metres, origin at the centre spot.
 * x ∈ [−52.5, 52.5] along the length, y ∈ [−34, 34] across the width.
 *
 * Dimensions follow the IFAB Laws of the Game (Law 1) and the FIFA-recommended
 * 105 × 68 m pitch. Lengths are measured to the centre of the line here; the
 * 12 cm line width is a render detail.
 */
export const PITCH = Object.freeze({
  length: 105,
  width: 68,
  halfLength: 52.5,
  halfWidth: 34,
  lineWidth: 0.12,
  centreCircleRadius: 9.15,
  penaltyAreaDepth: 16.5,
  /** 7.32 m goal + 2 × 16.5 m */
  penaltyAreaWidth: 40.32,
  goalAreaDepth: 5.5,
  /** 7.32 m goal + 2 × 5.5 m */
  goalAreaWidth: 18.32,
  penaltySpotDistance: 11,
  penaltyArcRadius: 9.15,
  cornerArcRadius: 1,
  goalWidth: 7.32,
  goalHeight: 2.44,
})

export function isInsidePitch(p: Vec2): boolean {
  return Math.abs(p.x) <= PITCH.halfLength && Math.abs(p.y) <= PITCH.halfWidth
}

export function clampToPitch(p: Vec2): Vec2 {
  return {
    x: Math.min(PITCH.halfLength, Math.max(-PITCH.halfLength, p.x)),
    y: Math.min(PITCH.halfWidth, Math.max(-PITCH.halfWidth, p.y)),
  }
}

/**
 * The five vertical lanes of positional play, named in a team's frame
 * (attacking +x, so the team's left is +y and its right is −y).
 */
export type LaneId = 'leftWing' | 'leftHalfSpace' | 'centre' | 'rightHalfSpace' | 'rightWing'

export interface Lane {
  readonly id: LaneId
  /** Inclusive lower bound of y (team frame). */
  readonly minY: number
  /** Exclusive upper bound of y (team frame), except the last lane which includes the touchline. */
  readonly maxY: number
}

// ASSUMPTION: lane boundaries follow the common coaching convention of aligning
// them with the box markings: the centre lane is the goal-area width, the
// half-spaces run out to the penalty-area edges, the wings are the rest.
// It is a convention, not a rule; other splits (e.g. five equal lanes) exist.
const GOAL_AREA_HALF = PITCH.goalAreaWidth / 2 // 9.16
const PENALTY_AREA_HALF = PITCH.penaltyAreaWidth / 2 // 20.16

/** Lanes ordered from the team's right touchline (−y) to its left touchline (+y). */
export const LANES: readonly Lane[] = Object.freeze([
  { id: 'rightWing', minY: -PITCH.halfWidth, maxY: -PENALTY_AREA_HALF },
  { id: 'rightHalfSpace', minY: -PENALTY_AREA_HALF, maxY: -GOAL_AREA_HALF },
  { id: 'centre', minY: -GOAL_AREA_HALF, maxY: GOAL_AREA_HALF },
  { id: 'leftHalfSpace', minY: GOAL_AREA_HALF, maxY: PENALTY_AREA_HALF },
  { id: 'leftWing', minY: PENALTY_AREA_HALF, maxY: PITCH.halfWidth },
])

/** Lane containing team-frame y. Values beyond the touchlines clamp to the wing lanes. */
export function laneOf(yTeam: number): LaneId {
  for (const lane of LANES) {
    if (yTeam < lane.maxY) return lane.id
  }
  return 'leftWing'
}
