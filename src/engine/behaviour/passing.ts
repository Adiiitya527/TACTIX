import { groupByDepth, mean } from '../analysis/metrics'
import { turnoverCost, xtAt } from '../analysis/xt'
import { CONFIG } from '../config'
import { DEFAULT_ATTRIBUTES, PLAYERS_PER_TEAM } from '../formation/tactic'
import { opponentOf, worldToTeam, type TeamSide } from '../geometry/frames'
import { PITCH } from '../geometry/pitch'
import { add, distance, scale, type Vec2 } from '../geometry/vec2'
import { passLaunchSpeed, timeToRoll } from '../kinematics/ball'
import { interceptionRace, type Chaser } from '../kinematics/interception'
import type { PassOption, PlayerAttributes, PlayerState, TeamTactic } from '../model/types'
import { nextFloat, type RngState } from '../sim/rng'

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

export function sideOfId(id: number): TeamSide {
  return id < PLAYERS_PER_TEAM ? 'home' : 'away'
}

export function attributesOf(tactics: Readonly<Record<TeamSide, TeamTactic>>, id: number): PlayerAttributes {
  const side = sideOfId(id)
  const slot = side === 'home' ? id : id - PLAYERS_PER_TEAM
  return tactics[side].players[slot]?.attributes ?? DEFAULT_ATTRIBUTES
}

/** Ids of one team's players, goalkeeper first. */
export function teamIds(side: TeamSide): number[] {
  const offset = side === 'home' ? 0 : PLAYERS_PER_TEAM
  return Array.from({ length: PLAYERS_PER_TEAM }, (_, i) => offset + i)
}

/** Distance from a point to the nearest player of `side`. */
export function nearestDistance(players: readonly PlayerState[], side: TeamSide, point: Vec2): number {
  let best = Infinity
  for (const id of teamIds(side)) {
    const p = players[id]
    if (p) best = Math.min(best, distance(p.pos, point))
  }
  return best
}

/** How fast a player's passes arrive (m/s): better passers play firmer passes. */
export function arrivalSpeed(passing: number): number {
  return lerp(CONFIG.ball.arrivalSpeedSlow, CONFIG.ball.arrivalSpeedFast, passing)
}

export interface PassingInput {
  readonly side: TeamSide
  readonly carrierId: number
  /** Ball position (world). */
  readonly ball: Vec2
  /** All 22 players (world), index = id. */
  readonly players: readonly PlayerState[]
  readonly tactics: Readonly<Record<TeamSide, TeamTactic>>
  /** Offside limit in the passing team's frame. */
  readonly offsideLimitX: number
}

/** Keeps a reception point on the pitch with a small margin. */
function insidePitch(p: Vec2): Vec2 {
  const m = CONFIG.constraints.pitchMargin
  return {
    x: Math.max(-PITCH.halfLength + m, Math.min(PITCH.halfLength - m, p.x)),
    y: Math.max(-PITCH.halfWidth + m, Math.min(PITCH.halfWidth - m, p.y)),
  }
}

/**
 * Scores every teammate as a pass target (SIMULATION_ENGINE.md §6):
 *   value = xT(target) + progressionW · metres gained + lineBreakW · lines broken
 *   risk  = (1 − p) · riskWeight · (xT(ball zone) + turnoverCost(ball zone))
 * The loss term extends §6: losing the ball also forfeits the threat we
 * already had, not only the opponent's threat at that spot (D-041).
 *   score = p · value − risk
 * Team `directness` raises progressionW and lowers the risk weight.
 * Receivers in an offside position are not options (D-040).
 * Returns options best first (ties: lowest receiver id).
 */
export function evaluatePassOptions(input: PassingInput): PassOption[] {
  const { side, carrierId, ball, players, tactics } = input
  const cp = CONFIG.passing
  const directness = tactics[side].params.directness
  const progressionW = lerp(cp.progressionWPatient, cp.progressionWDirect, directness)
  const riskW = lerp(cp.riskPatient, cp.riskDirect, directness)
  const passing = attributesOf(tactics, carrierId).passing
  const arrival = arrivalSpeed(passing)

  const oppSide = opponentOf(side)
  // During his reaction delay an opponent keeps running the way he was going
  // (momentum), so a presser sprinting into a lane starts the race from further
  // along it. Without this, p was optimistic against moving pressers (M5).
  const drift = CONFIG.interception.reactionDelay
  const opponents: Chaser[] = teamIds(oppSide).flatMap((id) => {
    const p = players[id]
    return p ? [{ id, pos: add(p.pos, scale(p.vel, drift)), pace: attributesOf(tactics, id).pace }] : []
  })
  // Opponent lines in our frame (their outfield, grouped by depth).
  const oppOutfieldX = opponents.slice(1).map((o) => worldToTeam(o.pos, side).x)
  const oppLines = groupByDepth(oppOutfieldX, CONFIG.lineGap).map((g) => mean(g.map((i) => oppOutfieldX[i] ?? 0)))

  const ballTeam = worldToTeam(ball, side)
  const risk0 = (xtAt(ballTeam) + turnoverCost(ballTeam)) * riskW

  const options: PassOption[] = []
  for (const id of teamIds(side)) {
    if (id === carrierId) continue
    const r = players[id]
    if (!r) continue
    if (worldToTeam(r.pos, side).x > input.offsideLimitX) continue

    // Lead the receiver: aim where he will be when the ball gets there (one iteration).
    const v0Guess = passLaunchSpeed(distance(ball, r.pos), arrival)
    const tGuess = timeToRoll(distance(ball, r.pos), v0Guess)
    const target = insidePitch(add(r.pos, scale(r.vel, Number.isFinite(tGuess) ? tGuess : 0)))
    const len = distance(ball, target)
    if (len < cp.minPassLength || len > cp.maxPassLength) continue

    const v0 = passLaunchSpeed(len, arrival)
    const race = interceptionRace(ball, target, v0, opponents, { id, pos: r.pos, pace: attributesOf(tactics, id).pace })
    const targetTeam = worldToTeam(target, side)
    const xT = xtAt(targetTeam)
    const progression = targetTeam.x - ballTeam.x
    const linesBroken = oppLines.filter((x) => x > ballTeam.x && x < targetTeam.x).length
    const value = xT + progressionW * progression + cp.lineBreakW * linesBroken
    const risk = (1 - race.p) * risk0
    options.push({
      receiverId: id,
      target,
      length: len,
      p: race.p,
      threatId: race.threatId,
      threatPoint: race.threatPoint,
      meetPoint: race.meetPoint,
      margin: race.margin,
      xT,
      progression,
      linesBroken,
      value,
      risk,
      score: race.p * value - risk,
    })
  }
  return options.sort((a, b) => b.score - a.score || a.receiverId - b.receiverId)
}

/** Softmax temperature for a passer: better passers pick the best option more often. */
export function passTemperature(passing: number): number {
  return lerp(CONFIG.passing.temperaturePoor, CONFIG.passing.temperatureGood, passing)
}

/**
 * Picks an option by softmax over scores, sampled with the seeded RNG
 * (SIMULATION_ENGINE.md §6). ASSUMPTION: a little randomness stands in for
 * everything the model does not see (body shape, communication, vision).
 * @returns index into `options` (null if there are none) and the next RNG state
 */
export function choosePass(options: readonly PassOption[], temperature: number, rng: RngState): [number | null, RngState] {
  if (options.length === 0) return [null, rng]
  const best = options[0]?.score ?? 0
  const weights = options.map((o) => Math.exp((o.score - best) / temperature))
  const total = weights.reduce((a, b) => a + b, 0)
  const [u, next] = nextFloat(rng)
  let acc = 0
  for (const [i, w] of weights.entries()) {
    acc += w / total
    if (u < acc) return [i, next]
  }
  return [options.length - 1, next]
}

/**
 * Decision timing: seconds the carrier keeps the ball before passing. More
 * space → more time; direct teams play quicker. ASSUMPTION: linear in space.
 */
export function holdSeconds(nearestOpponent: number, directness: number): number {
  const c = CONFIG.passing
  const t = lerp(c.holdMin, c.holdMax, clamp01(nearestOpponent / c.spaceRef))
  return t * (1 - c.directHoldCut * directness)
}
