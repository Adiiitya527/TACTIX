import { evaluatePassOptions, teamIds } from '../behaviour/passing'
import { behaviourTargets, updateBall, type BallUpdate } from '../behaviour/possession'
import { CONFIG } from '../config'
import { PLAYERS_PER_TEAM } from '../formation/tactic'
import type { TeamSide } from '../geometry/frames'
import { distance, sub, ZERO, type Vec2 } from '../geometry/vec2'
import { arrive, maxAccel, maxSpeed, updateFacing } from '../kinematics/steering'
import type { PlayerState, PlayerTarget, Snapshot, TeamTactic } from '../model/types'
import { buildTeamContext, computeTeamTargets, targetToWorld } from '../positioning/pipeline'
import { playerRef } from './initial'

/**
 * scrub: the user holds the ball and says who has it (M3, D-029); no ball logic.
 * simulate: the engine owns ball and possession (M4).
 */
export type StepControl =
  | { readonly kind: 'scrub'; readonly possession: TeamSide; readonly ball: Vec2 }
  | { readonly kind: 'simulate' }

/** Everything outside the snapshot that drives a tick. */
export interface StepInput {
  readonly tactics: Readonly<Record<TeamSide, TeamTactic>>
  readonly control: StepControl
}

/**
 * One fixed tick, pure and deterministic:
 *   phases → positional targets (from the previous tick's positions)
 *   → ball behaviours (receive, intercept, chase, carry) → anti-jitter
 *   → arrive steering → facing → ball state machine (simulate only).
 */
export function step(s: Snapshot, input: StepInput, dt: number): Snapshot {
  const tick = s.tick + 1
  const { tactics, control } = input
  const scrub = control.kind === 'scrub'
  const possession = scrub ? control.possession : s.possession
  const ballPos = scrub ? control.ball : s.ball.pos

  const world = s.players.map((p) => p.pos)
  const ctx = {
    home: buildTeamContext('home', tactics.home, possession === 'home', ballPos, s.phase.home, world.slice(PLAYERS_PER_TEAM)),
    away: buildTeamContext('away', tactics.away, possession === 'away', ballPos, s.phase.away, world.slice(0, PLAYERS_PER_TEAM)),
  }
  const fresh: PlayerTarget[] = [
    ...computeTeamTargets(ctx.home).map((t) => targetToWorld(t, 'home')),
    ...computeTeamTargets(ctx.away).map((t) => targetToWorld(t, 'away')),
  ]

  // Anti-jitter (SIMULATION_ENGINE.md §3): adopt new positional targets only
  // every N ticks and only if they moved more than the deadzone. Ball
  // behaviours are urgent and apply at once, as a labelled contribution.
  const behaviours = scrub ? new Map() : behaviourTargets(s, tactics)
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

  const b: BallUpdate = scrub
    ? {
        ball: { pos: control.ball, vel: ZERO, mode: 'loose', carrierId: null },
        possession: control.possession,
        pass: null,
        decisionTick: s.decisionTick,
        passOptions: scrubPassOptions(control.possession, control.ball, players, tactics, offside[control.possession]),
        lastEvent: s.lastEvent,
        rng: s.rng,
      }
    : updateBall(s, players, tactics, tick, dt, offside)

  return { tick, players, phase, targets, ...b }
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
