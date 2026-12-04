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

/** A player's configuration (the tactic). Not per-tick state. */
export interface Player {
  /** Global index 0–21: home players 0–10, away players 11–21. */
  readonly id: number
  readonly side: TeamSide
  readonly slotIndex: number
  readonly number: number
  readonly name: string
  readonly role: RoleId
  readonly attributes: PlayerAttributes
}

export interface Team {
  readonly side: TeamSide
  readonly name: string
  readonly formationId: FormationId
  readonly params: TeamParams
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

/** Immutable world state at one tick. Behaviour fields are minimal until M3–M5. */
export interface Snapshot {
  readonly tick: number
  readonly players: readonly PlayerState[]
  readonly ball: BallState
  readonly phase: Readonly<Record<TeamSide, Phase>>
}
