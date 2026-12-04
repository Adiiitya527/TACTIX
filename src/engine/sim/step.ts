import { evaluatePassOptions, teamIds } from '../behaviour/passing'
import { assignPressers, detectTrigger, nextPress, pressBehaviours, resolveContact } from '../behaviour/pressing'
import { behaviourTargets, giveBall, updateBall, type BallUpdate, type BehaviourTarget } from '../behaviour/possession'
import { counterAttackRuns, effectiveTactics, transitionPhase } from '../behaviour/transitions'
import { CONFIG } from '../config'
import { PLAYERS_PER_TEAM } from '../formation/tactic'
import { worldToTeam, type TeamSide } from '../geometry/frames'
import { distance, sub, ZERO, type Vec2 } from '../geometry/vec2'
import { arrive, maxAccel, maxSpeed, updateFacing } from '../kinematics/steering'
import type { PlayerState, PlayerTarget, PressAssignment, SimEvent, Snapshot, TeamTactic, Turnover } from '../model/types'
import { buildTeamContext, computeTeamTargets, targetToWorld } from '../positioning/pipeline'
import { playerRef } from './initial'

/**
 * scrub: the user holds the ball and says who has it (M3, D-029); no ball logic.
 * simulate: the engine owns ball and possession (M4), with pressing and transitions (M5).
 */
export type StepControl =
  | { readonly kind: 'scrub'; readonly possession: TeamSide; readonly ball: Vec2 }
  | { readonly kind: 'simulate' }

/** Everything outside the snapshot that drives a tick. */
export interface StepInput {
  readonly tactics: Readonly<Record<TeamSide, TeamTactic>>
  readonly control: StepControl
}

const OPEN_PLAY_WINS: readonly SimEvent['kind'][] = ['intercepted', 'tackled', 'recovered']

/**
 * One fixed tick, pure and deterministic:
 *   phases (ball position, press, transition windows) → positional targets
 *   (from the previous tick's positions) → behaviours: ball > press > counter
 *   runs → anti-jitter → arrive steering → facing → challenges → ball state
 *   machine → turnovers → press triggers.
 */
export function step(s: Snapshot, input: StepInput, dt: number): Snapshot {
  const tick = s.tick + 1
  const { control } = input
  const scrub = control.kind === 'scrub'
  const possession = scrub ? control.possession : s.possession
  const ballPos = scrub ? control.ball : s.ball.pos
  const turnover = scrub ? null : s.turnover
  const press = scrub ? null : s.press
  // During a counter-attack the winners play more directly (§8).
  const tactics = scrub ? input.tactics : effectiveTactics(input.tactics, turnover, tick)

  const world = s.players.map((p) => p.pos)
  const contextFor = (side: TeamSide) => {
    const pressing = press !== null && press.side === side && side !== possession
    const transition = transitionPhase(turnover, side, tick)
    return buildTeamContext(
      side,
      tactics[side],
      possession === side,
      ballPos,
      s.phase[side],
      side === 'home' ? world.slice(PLAYERS_PER_TEAM) : world.slice(0, PLAYERS_PER_TEAM),
      {
        phaseOverride: transition ?? (pressing ? 'press' : null),
        lineStepUp: pressing ? CONFIG.pressing.lineStepUp * tactics[side].params.pressingIntensity : 0,
      },
    )
  }
  const ctx = { home: contextFor('home'), away: contextFor('away') }
  const fresh: PlayerTarget[] = [
    ...computeTeamTargets(ctx.home).map((t) => targetToWorld(t, 'home')),
    ...computeTeamTargets(ctx.away).map((t) => targetToWorld(t, 'away')),
  ]

  // Behaviours. Later maps override earlier ones: ball duties beat pressing,
  // pressing beats counter-attack runs.
  let pressAssignments: PressAssignment[] = []
  const behaviours = new Map<number, BehaviourTarget>()
  if (!scrub) {
    if (turnover && possession === turnover.winner && transitionPhase(turnover, turnover.winner, tick) === 'transitionAttack') {
      const w = turnover.winner
      const laneY = (id: number) => worldToTeam(fresh[id]?.target ?? ZERO, w).y
      const runs = counterAttackRuns(w, tactics[w], s.players, ctx[w].opponents.offsideLimitX, laneY, s.ball.carrierId)
      for (const [id, b] of runs) behaviours.set(id, b)
    }
    pressAssignments = assignPressers(s, tactics, tick)
    for (const [id, b] of pressBehaviours(pressAssignments, press, tactics, s.passOptions[0]?.receiverId ?? null)) behaviours.set(id, b)
    for (const [id, b] of behaviourTargets(s, tactics)) behaviours.set(id, b)
  }

  // Anti-jitter (SIMULATION_ENGINE.md §3): adopt new positional targets only
  // every N ticks and only if they moved more than the deadzone. Behaviours
  // are urgent and apply at once, as a labelled contribution.
  const c = CONFIG.steering
  const retarget = tick % c.retargetTicks === 0
  const targets = fresh.map((t, i): PlayerTarget => {
    const b = behaviours.get(i)
    if (b) {
      return { target: b.point, contributions: [...t.contributions, { source: 'behaviour', label: b.label, delta: sub(b.point, t.target) }] }
    }
    const old = s.targets[i]
    if (!old) return t
    return retarget && distance(t.target, old.target) > c.targetDeadzone ? t : old
  })

  const facingBall = scrub ? control.ball : s.ball.pos
  const players = s.players.map((p, i): PlayerState => {
    const { side, slotIndex } = playerRef(i)
    const pace = tactics[side].players[slotIndex]?.attributes.pace ?? 0.5
    const factor = behaviours.get(i)?.speedFactor ?? 1
    const target = targets[i]?.target ?? p.pos
    const m = arrive(p, target, maxSpeed(pace) * factor, maxAccel(pace), dt)
    return { id: p.id, pos: m.pos, vel: m.vel, facing: updateFacing(p.facing, m.vel, m.pos, facingBall, dt) }
  })

  const phase = { home: ctx.home.phase, away: ctx.away.phase }
  const offside = { home: ctx.home.opponents.offsideLimitX, away: ctx.away.opponents.offsideLimitX }

  if (scrub) {
    return {
      tick,
      players,
      phase,
      targets,
      ball: { pos: control.ball, vel: ZERO, mode: 'loose', carrierId: null },
      possession: control.possession,
      pass: null,
      decisionTick: s.decisionTick,
      passOptions: scrubPassOptions(control.possession, control.ball, players, tactics, offside[control.possession]),
      lastEvent: s.lastEvent,
      rng: s.rng,
      press: null,
      pressAssignments: [],
      contact: null,
      beaten: [],
      turnover: null,
    }
  }

  // Challenges first: a won tackle replaces this tick's ball update.
  const challenge = resolveContact(s, players, tactics, tick, s.rng)
  const b: BallUpdate =
    challenge.winnerId !== null && challenge.event
      ? giveBall(players, challenge.winnerId, tactics, tick, challenge.event, challenge.rng)
      : updateBall({ ...s, rng: challenge.rng, lastEvent: challenge.event ?? s.lastEvent }, players, tactics, tick, dt, offside)

  // Turnovers in open play open the transition windows (§8).
  const event = b.lastEvent !== s.lastEvent ? b.lastEvent : null
  const won = event !== null && OPEN_PLAY_WINS.includes(event.kind) && b.possession !== s.possession
  const nextTurnover: Turnover | null = won ? { tick, winner: b.possession } : s.turnover

  // Press triggers on the new carrier (§7).
  const carrier = b.ball.mode === 'controlled' && b.ball.carrierId !== null ? players[b.ball.carrierId] : undefined
  const reception = event?.kind === 'received' ? s.pass : null
  const trigger = carrier ? detectTrigger(carrier, reception, input.tactics, b.ball.pos) : null

  return {
    tick,
    players,
    phase,
    targets,
    ...b,
    press: nextPress(s.press, b.possession, trigger, nextTurnover, tick),
    // Assignments were made for the team defending at the start of the tick.
    pressAssignments: b.possession === s.possession ? pressAssignments : [],
    contact: challenge.contact,
    beaten: challenge.beaten,
    turnover: nextTurnover,
  }
}

/**
 * In scrub mode nobody controls the ball, so the passing-lanes overlay treats
 * the possession team's player nearest the ball as the virtual carrier.
 */
function scrubPassOptions(
  side: TeamSide,
  ball: Vec2,
  players: readonly PlayerState[],
  tactics: Readonly<Record<TeamSide, TeamTactic>>,
  offsideLimitX: number,
) {
  let carrierId: number | null = null
  let best = Infinity
  for (const id of teamIds(side)) {
    const p = players[id]
    if (!p) continue
    const d = distance(p.pos, ball)
    if (d < best) {
      best = d
      carrierId = id
    }
  }
  // ASSUMPTION: beyond 15 m nobody is "on" the ball, so no lanes are shown.
  if (carrierId === null || best > 15) return []
  return evaluatePassOptions({ side, carrierId, ball, players, tactics, offsideLimitX })
}
