import type { TeamSide } from '../geometry/frames'
import type { Vec2 } from '../geometry/vec2'
import type { RngState } from '../sim/rng'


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

/**
 * controlled: at a carrier's feet. inFlight: a pass is travelling (see Snapshot.pass).
 * loose: rolling or still, nobody's. outOfPlay: crossed a line; only the team in
 * possession (the restart team) may collect it (simplified restarts, D-038).
 */
export type BallMode = 'controlled' | 'inFlight' | 'loose' | 'outOfPlay'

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

/**
 * One pass option for the carrier, scored as in SIMULATION_ENGINE.md §6.
 * score = p · value − risk, value = xT + progression + line breaks.
 */
export interface PassOption {
  readonly receiverId: number
  /** Predicted reception point (world). */
  readonly target: Vec2
  readonly length: number
  /** Estimated completion probability from the interception race. */
  readonly p: number
  /** Opponent most likely to cut the pass out, and his margin (s; negative = he gets there first). */
  readonly threatId: number | null
  readonly threatPoint: Vec2 | null
  /** Where the receiver meets the ball (he runs there while it travels). */
  readonly meetPoint: Vec2
  readonly margin: number
  readonly xT: number
  readonly progression: number
  readonly linesBroken: number
  readonly value: number
  readonly risk: number
  readonly score: number
}

/** A pass in flight. Positions are world frame. */
export interface PassState {
  readonly passerId: number
  readonly receiverId: number
  readonly origin: Vec2
  readonly target: Vec2
  readonly length: number
  readonly speed: number
  readonly startTick: number
  /** Estimated completion probability when it was played. */
  readonly p: number
  /** Opponent with the best chance to intercept, and where (behaviour target while the ball travels). */
  readonly threatId: number | null
  readonly threatPoint: Vec2 | null
  /** Where the receiver comes to meet the ball. */
  readonly meetPoint: Vec2
}

/** Why a team is pressing (SIMULATION_ENGINE.md §7, §8). */
export type PressTrigger = 'backPass' | 'toFullBack' | 'facingOwnGoal' | 'touchline' | 'counterPress'

/** A triggered press by the team out of possession. Without one, a single player contains the ball. */
export interface PressState {
  /** The pressing team. */
  readonly side: TeamSide
  readonly trigger: PressTrigger
  readonly sinceTick: number
  readonly untilTick: number
}

/** One presser's job this tick (world frame), from the Hungarian assignment. */
export interface PressAssignment {
  readonly presserId: number
  /** The opponent he presses: the carrier, or a passing option whose lane he blocks. */
  readonly targetId: number
  readonly kind: 'carrier' | 'lane'
  readonly point: Vec2
}

/** A presser in contact with the carrier; a challenge comes after CONFIG.tackle.contactTime. */
export interface Contact {
  readonly presserId: number
  readonly carrierId: number
  readonly sinceTick: number
}

/** Possession won in open play (interception, tackle, loose ball); opens the transition windows (§8). */
export interface Turnover {
  readonly tick: number
  readonly winner: TeamSide
}

/** Something that happened to the ball; the latest one is kept for the UI. */
export type SimEvent =
  | { readonly kind: 'pass'; readonly tick: number; readonly passerId: number; readonly receiverId: number; readonly p: number; readonly rank: number; readonly optionCount: number }
  | { readonly kind: 'received'; readonly tick: number; readonly playerId: number; readonly passerId: number }
  | { readonly kind: 'intercepted'; readonly tick: number; readonly playerId: number; readonly passerId: number }
  | { readonly kind: 'loose'; readonly tick: number; readonly passerId: number }
  | { readonly kind: 'recovered'; readonly tick: number; readonly playerId: number }
  | { readonly kind: 'outOfPlay'; readonly tick: number; readonly restartFor: TeamSide }
  | { readonly kind: 'restart'; readonly tick: number; readonly playerId: number }
  | { readonly kind: 'tackled'; readonly tick: number; readonly playerId: number; readonly carrierId: number }
  | { readonly kind: 'evaded'; readonly tick: number; readonly playerId: number; readonly presserId: number }

/** Immutable world state at one tick. */
export interface Snapshot {
  readonly tick: number
  readonly players: readonly PlayerState[]
  readonly ball: BallState
  /** Team in possession: carrier's team, passer's team in flight, last touch when loose, restart team when out of play. */
  readonly possession: TeamSide
  readonly phase: Readonly<Record<TeamSide, Phase>>
  /** Committed targets (WORLD frame), index = player id. Steering moves toward these. */
  readonly targets: readonly PlayerTarget[]
  /** The pass in flight, if any. */
  readonly pass: PassState | null
  /** Tick at which the carrier decides what to do (decision timing, §6). */
  readonly decisionTick: number
  /** The carrier's scored options this tick, best first (passing-lanes overlay). */
  readonly passOptions: readonly PassOption[]
  readonly lastEvent: SimEvent | null
  /** Seeded PRNG state (invariant 2); pass choice and tackle outcomes draw from it. */
  readonly rng: RngState
  /** Triggered press in progress, if any (M5). */
  readonly press: PressState | null
  readonly pressAssignments: readonly PressAssignment[]
  readonly contact: Contact | null
  /** Players who cannot press until the given tick (beaten in a challenge, or just dispossessed). */
  readonly beaten: readonly { readonly id: number; readonly untilTick: number }[]
  readonly turnover: Turnover | null
}
