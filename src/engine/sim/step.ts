import { CONFIG } from '../config'
import { PLAYERS_PER_TEAM } from '../formation/tactic'
import type { TeamSide } from '../geometry/frames'
import { distance, ZERO, type Vec2 } from '../geometry/vec2'
import { arrive, maxAccel, maxSpeed, updateFacing } from '../kinematics/steering'
import type { PlayerState, PlayerTarget, Snapshot, TeamTactic } from '../model/types'
import { buildTeamContext, computeTeamTargets, targetToWorld } from '../positioning/pipeline'
import { playerRef } from './initial'

/** Everything outside the snapshot that drives a tick. */
export interface StepInput {
  readonly tactics: Readonly<Record<TeamSide, TeamTactic>>
  /** Which team has the ball (in scrub mode the user chooses, D-029). */
  readonly possession: TeamSide
  /** Ball position (world). In scrub mode it comes straight from the user's drag. */
  readonly ball: Vec2
}

/**
 * One fixed tick: phases → targets (from the previous tick's positions) →
 * anti-jitter retargeting → arrive steering → facing. Pure and deterministic.
 */
export function step(s: Snapshot, input: StepInput, dt: number): Snapshot {
  const tick = s.tick + 1
  const world = s.players.map((p) => p.pos)
  const homeWorld = world.slice(0, PLAYERS_PER_TEAM)
  const awayWorld = world.slice(PLAYERS_PER_TEAM)

  const ctx = {
    home: buildTeamContext('home', input.tactics.home, input.possession === 'home', input.ball, s.phase.home, awayWorld),
    away: buildTeamContext('away', input.tactics.away, input.possession === 'away', input.ball, s.phase.away, homeWorld),
  }
  const fresh: PlayerTarget[] = [
    ...computeTeamTargets(ctx.home).map((t) => targetToWorld(t, 'home')),
    ...computeTeamTargets(ctx.away).map((t) => targetToWorld(t, 'away')),
  ]

  // Anti-jitter (SIMULATION_ENGINE.md §3): adopt new targets only every N ticks,
  // and only if they moved more than the deadzone.
  const c = CONFIG.steering
  const retarget = tick % c.retargetTicks === 0
  const targets = fresh.map((t, i) => {
    const old = s.targets[i]
    if (!old) return t
    return retarget && distance(t.target, old.target) > c.targetDeadzone ? t : old
  })

  const players = s.players.map((p, i): PlayerState => {
    const { side, slotIndex } = playerRef(i)
    const pace = input.tactics[side].players[slotIndex]?.attributes.pace ?? 0.5
    const target = targets[i]?.target ?? p.pos
    const m = arrive(p, target, maxSpeed(pace), maxAccel(pace), dt)
    return { id: p.id, pos: m.pos, vel: m.vel, facing: updateFacing(p.facing, m.vel, m.pos, input.ball, dt) }
  })

  return {
    tick,
    players,
    ball: { pos: input.ball, vel: ZERO, mode: 'loose', carrierId: null },
    phase: { home: ctx.home.phase, away: ctx.away.phase },
    targets,
  }
}
