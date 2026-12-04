import { CONFIG } from '../config'
import { PLAYERS_PER_TEAM } from '../formation/tactic'
import { opponentOf, teamToWorld, worldToTeam, worldToTeamAngle, wrapAngle, type TeamSide } from '../geometry/frames'
import { PITCH } from '../geometry/pitch'
import { add, distance, normalize, scale, sub, type Vec2 } from '../geometry/vec2'
import { timeToReach } from '../kinematics/interception'
import { maxAccel, maxSpeed } from '../kinematics/steering'
import type { Contact, PassState, PlayerState, PressAssignment, PressState, PressTrigger, SimEvent, Snapshot, TeamTactic, Turnover } from '../model/types'
import { phaseBoundaries } from '../positioning/phase'
import { nextFloat, type RngState } from '../sim/rng'
import { hungarian } from './hungarian'
import { attributesOf, sideOfId, teamIds } from './passing'
import type { BehaviourTarget } from './possession'

type Tactics = Readonly<Record<TeamSide, TeamTactic>>

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const ticks = (seconds: number) => Math.round(seconds * CONFIG.tickHz)

/** Press points stay on the pitch (pitchMargin inside the lines), like positional targets. */
function onPitch(p: Vec2): Vec2 {
  const m = CONFIG.constraints.pitchMargin
  const cx = PITCH.halfLength - m
  const cy = PITCH.halfWidth - m
  return { x: Math.max(-cx, Math.min(cx, p.x)), y: Math.max(-cy, Math.min(cy, p.y)) }
}

export const TRIGGER_LABEL: Record<PressTrigger, string> = {
  backPass: 'back pass',
  toFullBack: 'ball to a full-back',
  facingOwnGoal: 'carrier facing his own goal',
  touchline: 'ball near the touchline',
  counterPress: 'counter-press after losing the ball',
}

// --- Triggers (SIMULATION_ENGINE.md §7) ------------------------------------

/**
 * Does the carrier's situation trigger a press by the other team? Reception
 * triggers (back pass, ball to a full-back) fire on the tick the ball arrives;
 * situational ones (facing own goal, touchline) are checked every tick.
 * ASSUMPTION: these four are the configurable triggers named in the spec; they
 * are common coaching cues, not proven rules. Teams ignore triggers in a low
 * block and when their pressing intensity is very low (D-045).
 *
 * @param reception the pass just received this tick, if any
 */
export function detectTrigger(
  carrier: PlayerState,
  reception: PassState | null,
  tactics: Tactics,
  ballPos: Vec2,
): PressTrigger | null {
  const attacking = sideOfId(carrier.id)
  const defending = opponentOf(attacking)
  const params = tactics[defending].params
  const c = CONFIG.pressing
  if (params.pressingIntensity < c.minIntensityForTriggers) return null
  const ballForDefenders = worldToTeam(ballPos, defending)
  if (ballForDefenders.x < phaseBoundaries(false, params)[0]) return null // in our low block: hold shape

  const carrierTeam = worldToTeam(carrier.pos, attacking)
  if (reception) {
    if (carrierTeam.x < worldToTeam(reception.origin, attacking).x - c.backPassMin) return 'backPass'
    const role = tactics[attacking].players[carrier.id % PLAYERS_PER_TEAM]?.role
    if (role === 'fullBack' || role === 'invertedFullBack') return 'toFullBack'
  }
  if (Math.abs(wrapAngle(worldToTeamAngle(carrier.facing, attacking))) > c.facingBackAngle) return 'facingOwnGoal'
  if (Math.abs(carrier.pos.y) > PITCH.halfWidth - c.touchlineBand) return 'touchline'
  return null
}

/**
 * Press state for the next tick. A turnover in open play starts a counter-press
 * by the team that lost the ball (§8); otherwise a trigger starts or refreshes a
 * press; a press ends when its window runs out or its team wins the ball.
 */
export function nextPress(
  prev: PressState | null,
  possession: TeamSide,
  trigger: PressTrigger | null,
  turnover: Turnover | null,
  tick: number,
): PressState | null {
  if (turnover && turnover.tick === tick) {
    const loser = opponentOf(turnover.winner)
    return { side: loser, trigger: 'counterPress', sinceTick: tick, untilTick: tick + ticks(CONFIG.transition.counterPressWindow) }
  }
  const live = prev && prev.side !== possession && tick < prev.untilTick ? prev : null
  if (live?.trigger === 'counterPress') return live // a counter-press runs its course
  if (trigger) {
    const side = opponentOf(possession)
    return { side, trigger, sinceTick: live?.sinceTick ?? tick, untilTick: tick + ticks(CONFIG.pressing.window) }
  }
  return live
}

/** How many players press the ball (D-044). */
export function presserCount(press: PressState | null, intensity: number): number {
  const c = CONFIG.pressing
  if (!press) return 1
  if (press.trigger === 'counterPress') return Math.round(lerp(c.counterMin, c.counterMax, intensity))
  return Math.round(lerp(c.triggeredMin, c.triggeredMax, intensity))
}

// --- Assignment (Hungarian) and presser targets ----------------------------

/**
 * Where the carrier's presser goes: between the carrier and the goal he
 * attacks, bent toward the carrier's best pass so the presser's body blocks it
 * (cover shadow). Closer for more intense teams.
 */
export function carrierPressPoint(carrier: Vec2, defending: TeamSide, bestPassTarget: Vec2 | null, intensity: number): Vec2 {
  const c = CONFIG.pressing
  const goal = teamToWorld({ x: -PITCH.halfLength, y: 0 }, defending)
  const toGoal = normalize(sub(goal, carrier))
  const toPass = bestPassTarget ? normalize(sub(bestPassTarget, carrier)) : toGoal
  let dir = add(scale(toGoal, c.goalSideWeight), scale(toPass, 1 - c.goalSideWeight))
  if (Math.hypot(dir.x, dir.y) < 1e-6) dir = toGoal
  return onPitch(add(carrier, scale(normalize(dir), lerp(c.approachFar, c.approachClose, intensity))))
}

/** A lane presser stands on the carrier→receiver line, near the receiver (cover shadow). */
export function lanePressPoint(carrier: Vec2, receiver: Vec2): Vec2 {
  const d = distance(carrier, receiver)
  if (d < 1e-6) return onPitch(receiver)
  return onPitch(add(receiver, scale(sub(carrier, receiver), Math.min(CONFIG.pressing.laneCoverDistance, d / 2) / d)))
}

/**
 * Who presses whom (§7): targets are the carrier plus his best passing options;
 * candidates are the defenders' outfield players who are not beaten. The cost is
 * time to reach the target point, minus a bonus for keeping last tick's job
 * (stability) plus a penalty for pulling centre-backs out. Solved optimally
 * with the Hungarian algorithm.
 */
export function assignPressers(s: Snapshot, tactics: Tactics, tick: number): PressAssignment[] {
  const { ball, players } = s
  if (ball.mode !== 'controlled' || ball.carrierId === null) return []
  const carrier = players[ball.carrierId]
  if (!carrier) return []
  const defending = opponentOf(sideOfId(carrier.id))
  const params = tactics[defending].params
  const c = CONFIG.pressing

  const beaten = new Set(s.beaten.filter((b) => b.untilTick > tick).map((b) => b.id))
  const candidates = teamIds(defending)
    .slice(1)
    .filter((id) => !beaten.has(id))
  const n = Math.min(presserCount(s.press, params.pressingIntensity), candidates.length)
  if (n === 0) return []

  const best = s.passOptions[0]?.target ?? null
  const targets: { targetId: number; kind: 'carrier' | 'lane'; point: Vec2 }[] = [
    { targetId: carrier.id, kind: 'carrier', point: carrierPressPoint(carrier.pos, defending, best, params.pressingIntensity) },
  ]
  for (const o of s.passOptions) {
    if (targets.length >= n) break
    const r = players[o.receiverId]
    if (r && !targets.some((t) => t.targetId === r.id)) targets.push({ targetId: r.id, kind: 'lane', point: lanePressPoint(carrier.pos, r.pos) })
  }

  const prevJob = new Map(s.pressAssignments.map((a) => [a.presserId, a.targetId]))
  const cost = targets.map((t) =>
    candidates.map((id) => {
      const p = players[id] as PlayerState
      const pace = attributesOf(tactics, id).pace
      const role = tactics[defending].players[id % PLAYERS_PER_TEAM]?.role
      return (
        timeToReach(p.pos, t.point, maxSpeed(pace), maxAccel(pace)) -
        (prevJob.get(id) === t.targetId ? c.stabilityBonus : 0) +
        (role === 'centreBack' ? c.centreBackPenalty : 0)
      )
    }),
  )
  return hungarian(cost).map((j, i) => {
    const t = targets[i] as (typeof targets)[number]
    return { presserId: candidates[j] as number, targetId: t.targetId, kind: t.kind, point: t.point }
  })
}

/** Assignments as behaviour targets with explanations. */
export function pressBehaviours(
  assignments: readonly PressAssignment[],
  press: PressState | null,
  tactics: Tactics,
  bestReceiverId: number | null,
): Map<number, BehaviourTarget> {
  const num = (id: number) => `#${tactics[sideOfId(id)].players[id % PLAYERS_PER_TEAM]?.number ?? id}`
  const why = press ? ` (trigger: ${TRIGGER_LABEL[press.trigger]})` : ''
  const out = new Map<number, BehaviourTarget>()
  for (const a of assignments) {
    const label =
      a.kind === 'carrier'
        ? `Presses ${num(a.targetId)}${why}: goal-side${bestReceiverId !== null ? `, screening the pass to ${num(bestReceiverId)}` : ''}`
        : `Blocks the passing lane to ${num(a.targetId)}${why} (cover shadow)`
    out.set(a.presserId, { point: a.point, label, speedFactor: 1 })
  }
  return out
}

// --- Contact and challenges ------------------------------------------------

export interface ContactResult {
  readonly contact: Contact | null
  /** Set when a challenge happened this tick. */
  readonly event: SimEvent | null
  /** New carrier if the challenge won the ball. */
  readonly winnerId: number | null
  readonly beaten: readonly { readonly id: number; readonly untilTick: number }[]
  readonly rng: RngState
}

/**
 * Challenges for the ball (D-043). A defender who stays within tackle range of
 * the carrier for `contactTime` makes one challenge, decided with the seeded
 * RNG: success ≈ 45 % ± pace difference. Win: he takes the ball and the
 * dispossessed carrier is out of the press for a moment. Lose: the presser is
 * beaten and cannot press for `beatenTime`.
 * ASSUMPTION: one flat success rate; no fouls, no 50/50 loose balls.
 */
export function resolveContact(s: Snapshot, players: readonly PlayerState[], tactics: Tactics, tick: number, rng: RngState): ContactResult {
  const beaten = s.beaten.filter((b) => b.untilTick > tick)
  const none: ContactResult = { contact: null, event: null, winnerId: null, beaten, rng }
  if (s.ball.mode !== 'controlled' || s.ball.carrierId === null) return none
  const carrier = players[s.ball.carrierId]
  if (!carrier) return none
  const t = CONFIG.tackle
  const out = new Set(beaten.map((b) => b.id))

  let presser: PlayerState | null = null
  for (const id of teamIds(opponentOf(sideOfId(carrier.id)))) {
    const p = players[id]
    if (!p || out.has(id)) continue
    const d = distance(p.pos, carrier.pos)
    if (d <= t.radius && (!presser || d < distance(presser.pos, carrier.pos))) presser = p
  }
  if (!presser) return none

  const prev = s.contact
  const contact: Contact =
    prev && prev.presserId === presser.id && prev.carrierId === carrier.id ? prev : { presserId: presser.id, carrierId: carrier.id, sinceTick: tick }
  if (tick - contact.sinceTick < ticks(t.contactTime)) return { ...none, contact }

  const pacePresser = attributesOf(tactics, presser.id).pace
  const paceCarrier = attributesOf(tactics, carrier.id).pace
  const pWin = Math.min(0.95, Math.max(0.05, t.success + t.paceEdge * (pacePresser - paceCarrier)))
  const [u, next] = nextFloat(rng)
  const until = tick + ticks(t.beatenTime)
  if (u < pWin) {
    return {
      contact: null,
      event: { kind: 'tackled', tick, playerId: presser.id, carrierId: carrier.id },
      winnerId: presser.id,
      beaten: [...beaten, { id: carrier.id, untilTick: until }],
      rng: next,
    }
  }
  return {
    contact: null,
    event: { kind: 'evaded', tick, playerId: carrier.id, presserId: presser.id },
    winnerId: null,
    beaten: [...beaten, { id: presser.id, untilTick: until }],
    rng: next,
  }
}
