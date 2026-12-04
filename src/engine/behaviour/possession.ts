import { CONFIG } from '../config'
import { PLAYERS_PER_TEAM } from '../formation/tactic'
import { opponentOf, teamToWorld, type TeamSide } from '../geometry/frames'
import { clampToPitch, isInsidePitch, PITCH } from '../geometry/pitch'
import { add, distance, dot, fromAngle, lengthSq, scale, sub, type Vec2 } from '../geometry/vec2'
import { passLaunchSpeed, rollBall } from '../kinematics/ball'
import { maxAccel, maxSpeed } from '../kinematics/steering'
import { timeToReach } from '../kinematics/interception'
import type { BallState, PassOption, PassState, PlayerState, SimEvent, Snapshot, TeamTactic } from '../model/types'
import type { RngState } from '../sim/rng'
import {
  arrivalSpeed,
  attributesOf,
  choosePass,
  evaluatePassOptions,
  holdSeconds,
  nearestDistance,
  passTemperature,
  sideOfId,
  teamIds,
} from './passing'

type Tactics = Readonly<Record<TeamSide, TeamTactic>>

/** Where a carrier's ball sits: just in front of him, on the pitch. */
export function dribbleSpot(carrier: PlayerState): Vec2 {
  return clampToPitch(add(carrier.pos, fromAngle(carrier.facing, CONFIG.ball.dribbleOffset)))
}

/** Ticks until a new carrier decides (decision timing, §6). */
export function decisionDelayTicks(players: readonly PlayerState[], carrierId: number, tactics: Tactics): number {
  const side = sideOfId(carrierId)
  const carrier = players[carrierId]
  const space = carrier ? nearestDistance(players, opponentOf(side), carrier.pos) : 0
  return Math.max(1, Math.round(holdSeconds(space, tactics[side].params.directness) * CONFIG.tickHz))
}

/**
 * First eligible player to get the ball as it moves from p0 to p1: the one
 * within control range at the EARLIEST point of the segment (then nearest,
 * then lowest id, so the result never depends on iteration order).
 */
export function firstToControl(p0: Vec2, p1: Vec2, players: readonly PlayerState[], eligible: (id: number) => boolean): number | null {
  const seg = sub(p1, p0)
  const segLenSq = lengthSq(seg)
  const r = CONFIG.ball.controlRadius
  let best: { id: number; u: number; d: number } | null = null
  for (const p of players) {
    if (!eligible(p.id)) continue
    const u = segLenSq > 0 ? Math.max(0, Math.min(1, dot(sub(p.pos, p0), seg) / segLenSq)) : 0
    const d = distance(p.pos, add(p0, scale(seg, u)))
    if (d > r) continue
    if (!best || u < best.u - 1e-9 || (Math.abs(u - best.u) <= 1e-9 && (d < best.d - 1e-9 || (Math.abs(d - best.d) <= 1e-9 && p.id < best.id)))) {
      best = { id: p.id, u, d }
    }
  }
  return best?.id ?? null
}

export interface BehaviourTarget {
  readonly point: Vec2
  readonly label: string
  /** Speed cap multiplier (a carrier dribbles slower than he runs). */
  readonly speedFactor: number
}

/** Where a rolling ball will stop. */
function restPoint(ball: BallState): Vec2 {
  const v2 = lengthSq(ball.vel)
  if (v2 === 0) return ball.pos
  const v = Math.sqrt(v2)
  return clampToPitch(add(ball.pos, scale(ball.vel, v / (2 * CONFIG.ball.rollingDecel))))
}

function nearestByTime(players: readonly PlayerState[], side: TeamSide, point: Vec2, tactics: Tactics): number | null {
  let best: { id: number; t: number } | null = null
  for (const id of teamIds(side)) {
    const p = players[id]
    if (!p) continue
    const pace = attributesOf(tactics, id).pace
    const t = timeToReach(p.pos, point, maxSpeed(pace), maxAccel(pace))
    if (!best || t < best.t) best = { id, t }
  }
  return best?.id ?? null
}

const insideMargin = (p: Vec2) => {
  const m = CONFIG.constraints.pitchMargin
  return {
    x: Math.max(-PITCH.halfLength + m, Math.min(PITCH.halfLength - m, p.x)),
    y: Math.max(-PITCH.halfWidth + m, Math.min(PITCH.halfWidth - m, p.y)),
  }
}

/**
 * Ball-related behaviour overrides (SIMULATION_ENGINE.md §2 "behaviourOverride"),
 * from the previous snapshot. They replace the positional target for the few
 * players involved with the ball; everyone else keeps his shape.
 */
export function behaviourTargets(s: Snapshot, tactics: Tactics): Map<number, BehaviourTarget> {
  const out = new Map<number, BehaviourTarget>()
  const { ball, players } = s
  const num = (id: number) => `#${tactics[sideOfId(id)].players[id % PLAYERS_PER_TEAM]?.number ?? id}`

  if (ball.mode === 'controlled' && ball.carrierId !== null) {
    const c = players[ball.carrierId]
    if (!c) return out
    const side = sideOfId(c.id)
    const space = nearestDistance(players, opponentOf(side), c.pos)
    const cp = CONFIG.passing
    if (space > cp.carrySpace) {
      // ASSUMPTION: with nobody close, a carrier drives forward rather than standing still.
      out.set(c.id, {
        point: insideMargin(add(c.pos, teamToWorld({ x: cp.carryStep, y: 0 }, side))),
        label: `Carries the ball forward: nearest opponent ${space.toFixed(0)} m away`,
        speedFactor: cp.carrySpeedFactor,
      })
    } else {
      out.set(c.id, { point: c.pos, label: 'Shields the ball while choosing a pass', speedFactor: cp.carrySpeedFactor })
    }
  } else if (ball.mode === 'inFlight' && s.pass) {
    const pass = s.pass
    out.set(pass.receiverId, { point: pass.meetPoint, label: `Comes to meet the pass from ${num(pass.passerId)}`, speedFactor: 1 })
    // The defender reacts only after the same delay the race assumes (CONFIG.interception.reactionDelay).
    const reacted = (s.tick - pass.startTick) / CONFIG.tickHz >= CONFIG.interception.reactionDelay
    if (reacted && pass.threatId !== null && pass.threatPoint) {
      out.set(pass.threatId, { point: pass.threatPoint, label: 'Attacks the passing lane to intercept', speedFactor: 1 })
    }
  } else if (ball.mode === 'loose') {
    const rest = restPoint(ball)
    for (const side of ['home', 'away'] as const) {
      const id = nearestByTime(players, side, rest, tactics)
      if (id !== null) out.set(id, { point: rest, label: 'Chases the loose ball', speedFactor: 1 })
    }
  } else if (ball.mode === 'outOfPlay') {
    const id = nearestByTime(players, s.possession, ball.pos, tactics)
    if (id !== null) out.set(id, { point: ball.pos, label: 'Fetches the ball for the restart', speedFactor: 1 })
  }
  return out
}

export interface BallUpdate {
  readonly ball: BallState
  readonly possession: TeamSide
  readonly pass: PassState | null
  readonly decisionTick: number
  readonly passOptions: readonly PassOption[]
  readonly lastEvent: SimEvent | null
  readonly rng: RngState
}

/** The ball is now at player `id`'s feet (reception, interception, tackle, restart). */
export function giveBall(players: readonly PlayerState[], id: number, tactics: Tactics, tick: number, event: SimEvent, rng: RngState): BallUpdate {
  const carrier = players[id] as PlayerState
  return {
    ball: { pos: dribbleSpot(carrier), vel: carrier.vel, mode: 'controlled', carrierId: id },
    possession: sideOfId(id),
    pass: null,
    decisionTick: tick + decisionDelayTicks(players, id, tactics),
    passOptions: [],
    lastEvent: event,
    rng,
  }
}

/**
 * The ball state machine for one tick (simulate mode), AFTER players moved.
 *   controlled → (decision) → inFlight → controlled (received / intercepted)
 *                                      → loose (missed) → controlled (recovered)
 *   inFlight | loose → outOfPlay (crossed a line) → controlled (restart)
 * Outcomes are physical: whoever gets within control range of the ball first
 * takes it (D-036). Tackles are resolved separately (behaviour/pressing.ts, M5).
 * @param offsideLimitX per team, in that team's frame
 */
export function updateBall(
  s: Snapshot,
  players: readonly PlayerState[],
  tactics: Tactics,
  tick: number,
  dt: number,
  offsideLimitX: Readonly<Record<TeamSide, number>>,
): BallUpdate {
  const { ball, possession, rng, lastEvent } = s
  const keep: BallUpdate = { ball, possession, pass: s.pass, decisionTick: s.decisionTick, passOptions: [], lastEvent, rng }

  const takeBall = (id: number, event: SimEvent): BallUpdate => giveBall(players, id, tactics, tick, event, rng)

  if (ball.mode === 'controlled' && ball.carrierId !== null) {
    const carrierId = ball.carrierId
    const carrier = players[carrierId]
    if (!carrier) return keep
    const side = sideOfId(carrierId)
    const at = dribbleSpot(carrier)
    const options = evaluatePassOptions({ side, carrierId, ball: at, players, tactics, offsideLimitX: offsideLimitX[side] })
    const held: BallUpdate = { ...keep, ball: { pos: at, vel: carrier.vel, mode: 'controlled', carrierId }, passOptions: options }
    const cp = CONFIG.passing
    const since = lastEvent && lastEvent.kind !== 'pass' ? lastEvent.tick : 0
    // Under pressure the carrier decides sooner (D-048). If nothing is safe he
    // still shields and waits; the presser's challenge then decides (D-043).
    const pressured = nearestDistance(players, opponentOf(side), carrier.pos) < cp.pressureRadius
    const decideAt = pressured ? Math.min(s.decisionTick, since + Math.round(cp.underPressureHold * CONFIG.tickHz)) : s.decisionTick
    if (tick < decideAt) return held

    // Patience (decision timing): with nothing safe on, look again shortly, up to maxHold after getting the ball.
    const best = options[0]
    if ((!best || best.p < cp.patienceP) && tick < since + Math.round(cp.maxHold * CONFIG.tickHz)) {
      return { ...held, decisionTick: tick + cp.retryTicks }
    }

    const passing = attributesOf(tactics, carrierId).passing
    const [idx, nextRng] = choosePass(options, passTemperature(passing), rng)
    const o = idx === null ? undefined : options[idx]
    if (!o) {
      // Nothing on: keep the ball and look again shortly.
      return { ...held, decisionTick: tick + Math.round(0.5 * CONFIG.tickHz), rng: nextRng }
    }
    const speed = passLaunchSpeed(o.length, arrivalSpeed(passing))
    const pass: PassState = {
      passerId: carrierId,
      receiverId: o.receiverId,
      origin: at,
      target: o.target,
      length: o.length,
      speed,
      startTick: tick,
      p: o.p,
      threatId: o.threatId,
      threatPoint: o.threatPoint,
      meetPoint: o.meetPoint,
    }
    return {
      ball: { pos: at, vel: scale(sub(o.target, at), speed / o.length), mode: 'inFlight', carrierId: null },
      possession: side,
      pass,
      decisionTick: s.decisionTick,
      passOptions: options,
      lastEvent: { kind: 'pass', tick, passerId: carrierId, receiverId: o.receiverId, p: o.p, rank: (idx ?? 0) + 1, optionCount: options.length },
      rng: nextRng,
    }
  }

  if (ball.mode === 'inFlight' || ball.mode === 'loose') {
    const rolled = rollBall(ball.pos, ball.vel, dt)
    const pass = ball.mode === 'inFlight' ? s.pass : null
    const passerBlocked = pass !== null && (tick - pass.startTick) * dt < CONFIG.ball.passerIgnore
    const eligible = (pid: number) => !(passerBlocked && pid === pass?.passerId)
    // ASSUMPTION: if the intended receiver can take the ball this tick, he does (he is set to receive it).
    const receiverHasIt = pass !== null && firstToControl(ball.pos, rolled.pos, players, (pid) => pid === pass.receiverId) !== null
    const id = receiverHasIt ? pass.receiverId : firstToControl(ball.pos, rolled.pos, players, eligible)
    if (id !== null) {
      if (!pass) return takeBall(id, { kind: 'recovered', tick, playerId: id })
      const intercepted = sideOfId(id) !== sideOfId(pass.passerId)
      return takeBall(id, intercepted ? { kind: 'intercepted', tick, playerId: id, passerId: pass.passerId } : { kind: 'received', tick, playerId: id, passerId: pass.passerId })
    }
    if (!isInsidePitch(rolled.pos)) {
      // Simplified restart (D-038): the other team gets the ball where it left the pitch.
      const restartFor = opponentOf(possession)
      return {
        ball: { pos: clampToPitch(rolled.pos), vel: { x: 0, y: 0 }, mode: 'outOfPlay', carrierId: null },
        possession: restartFor,
        pass: null,
        decisionTick: s.decisionTick,
        passOptions: [],
        lastEvent: { kind: 'outOfPlay', tick, restartFor },
        rng,
      }
    }
    if (pass && distance(rolled.pos, pass.origin) > pass.length + CONFIG.ball.missSlack) {
      return { ...keep, ball: { ...rolled, mode: 'loose', carrierId: null }, pass: null, lastEvent: { kind: 'loose', tick, passerId: pass.passerId } }
    }
    return { ...keep, ball: { ...rolled, mode: ball.mode, carrierId: null } }
  }

  if (ball.mode === 'outOfPlay') {
    const id = firstToControl(ball.pos, ball.pos, players, (pid) => sideOfId(pid) === possession)
    if (id !== null) return takeBall(id, { kind: 'restart', tick, playerId: id })
  }
  return keep
}
