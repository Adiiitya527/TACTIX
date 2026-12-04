import type { TeamSide } from '../geometry/frames'
import type { Vec2 } from '../geometry/vec2'


/** MVP role set (PRD §2.3). */
export type RoleId =
  | 'goalkeeper'
  | 'centreBack'
  | 'fullBack'
  | 'invertedFullBack'
  | 'pivot'
  | 'boxToBox'
  | 'advancedPlaymaker'
  | 'traditionalWinger'
  | 'invertedWinger'
  | 'advancedForward'
  | 'falseNine'

export type FormationId = '4-3-3' | '4-2-3-1' | '4-4-2' | '3-4-3' | '3-5-2' | '4-1-4-1'

/** One formation position, authored in the team frame (attacking +x), metres. */
export interface Slot {
  /** Positional label shown to the user, e.g. "RB", "LCM". Unique within a formation. */
  readonly label: string
  readonly position: Vec2
  readonly role: RoleId
  /** Default shirt number for this slot. Unique within a formation. */
  readonly number: number
}

export interface Formation {
  readonly id: FormationId
  readonly name: string
  /** Exactly 11 slots; index 0 is the goalkeeper. */
  readonly slots: readonly Slot[]
}

/** Five orthogonal team parameters, each 0–1 (PRD §2.4, D-006). */
export interface TeamParams {
  readonly blockHeight: number
  readonly pressingIntensity: number
  readonly widthInPossession: number
  readonly compactness: number
  readonly directness: number
}

/** Attributes the engine reads (D-009), each 0–1. */
export interface PlayerAttributes {
  readonly pace: number
  readonly passing: number
}

/**
 * One player's editable configuration. Player i of a team always occupies
 * slot i of the team's formation (D-022): name, number and attributes belong
 * to the player and survive formation changes; the role belongs to the slot
 * and resets to the new slot's default when the formation changes.
 */
export interface PlayerSetup {
  /** Free text; empty means "unnamed". */
  readonly name: string
  /** Shirt number 1–99. */
  readonly number: number
  readonly role: RoleId
  readonly attributes: PlayerAttributes
}

/** Override of a slot's base position, team frame (metres). null = use the preset slot. */
export type SlotOverride = Vec2 | null

/** A team's tactic: everything the engine needs to know about one side. */
export interface TeamTactic {
  readonly name: string
  readonly formationId: FormationId
  readonly params: TeamParams
  /** Exactly 11, index-aligned with the formation's slots. */
  readonly players: readonly PlayerSetup[]
  /** Exactly 11, index-aligned with the formation's slots. */
  readonly slotOverrides: readonly SlotOverride[]
}

/** Phase of play per team (SIMULATION_ENGINE.md §2.2). Behaviour arrives in M3/M5. */
export type Phase =
  | 'buildUp'
  | 'progression'
  | 'finalThird'
  | 'press'
  | 'midBlock'
  | 'lowBlock'
  | 'transitionDefence'
  | 'transitionAttack'

export type BallMode = 'controlled' | 'inFlight' | 'loose'

export interface BallState {
  readonly pos: Vec2
  readonly vel: Vec2
  readonly mode: BallMode
  /** Player id of the carrier when `mode === 'controlled'`, otherwise null. */
  readonly carrierId: number | null
}

/** Per-tick state of one player, in the WORLD frame. */
export interface PlayerState {
  readonly id: number
  readonly pos: Vec2
  readonly vel: Vec2
  /** Heading in radians, CCW from world +x. */
  readonly facing: number
}

/** Where a contribution to a target position comes from (SIMULATION_ENGINE.md §2). */
export type ContributionSource = 'slot' | 'block' | 'role' | 'behaviour' | 'constraint'

/**
 * One labelled step of the target pipeline (CLAUDE.md invariant 6).
 * The first contribution is the base slot as an absolute position; every
 * later one is a displacement. Their sum is the target.
 */
export interface Contribution {
  readonly source: ContributionSource
  readonly label: string
  readonly delta: Vec2
}

/** A player's target position and why he wants to be there. */
export interface PlayerTarget {
  readonly target: Vec2
  readonly contributions: readonly Contribution[]
}

/** Immutable world state at one tick. Behaviour fields are minimal until M4–M5. */
export interface Snapshot {
  readonly tick: number
  readonly players: readonly PlayerState[]
  readonly ball: BallState
  readonly phase: Readonly<Record<TeamSide, Phase>>
  /** Committed targets (WORLD frame), index = player id. Steering moves toward these. */
  readonly targets: readonly PlayerTarget[]
}
