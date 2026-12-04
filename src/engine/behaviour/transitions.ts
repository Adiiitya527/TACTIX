import { CONFIG } from '../config'
import { PLAYERS_PER_TEAM } from '../formation/tactic'
import { teamToWorld, worldToTeam, type TeamSide } from '../geometry/frames'
import { PITCH } from '../geometry/pitch'
import type { Vec2 } from '../geometry/vec2'
import { ROLES } from '../model/roles'
import type { Phase, PlayerState, TeamTactic, Turnover } from '../model/types'
import type { BehaviourTarget } from './possession'

const ticks = (seconds: number) => Math.round(seconds * CONFIG.tickHz)

/**
 * Transition phase of a team after a turnover in open play (SIMULATION_ENGINE.md §8):
 * the winners attack quickly for `counterAttackWindow`, the losers counter-press
 * for `counterPressWindow`. Afterwards (or after another turnover) the normal
 * phases take over. Returns null outside the windows.
 */
export function transitionPhase(turnover: Turnover | null, side: TeamSide, tick: number): Phase | null {
  if (!turnover) return null
  const elapsed = tick - turnover.tick
  const c = CONFIG.transition
  if (side === turnover.winner) return elapsed < ticks(c.counterAttackWindow) ? 'transitionAttack' : null
  return elapsed < ticks(c.counterPressWindow) ? 'transitionDefence' : null
}

/** Directness the team plays with right now: raised during a counter-attack. */
export function effectiveTactics(
  tactics: Readonly<Record<TeamSide, TeamTactic>>,
  turnover: Turnover | null,
  tick: number,
): Readonly<Record<TeamSide, TeamTactic>> {
  if (!turnover || transitionPhase(turnover, turnover.winner, tick) !== 'transitionAttack') return tactics
  const w = turnover.winner
  const t = tactics[w]
  const directness = Math.max(t.params.directness, CONFIG.transition.counterDirectness)
  if (directness === t.params.directness) return tactics
  return { ...tactics, [w]: { ...t, params: { ...t.params, directness } } }
}

/**
 * Counter-attack runs (§8): during the window, the winners' attack-line players
 * sprint toward the space behind the opponent's line while they are still
 * onside, then hold on the last line. Passes lead a running receiver, so a
 * through ball into that space becomes an option.
 * ASSUMPTION: only attack-line roles make these runs; midfield runners and
 * timing of runs are out of scope.
 *
 * @param offsideLimitX the attacking team's offside limit (its own frame)
 * @param laneY each player's positional target y in the team frame (he keeps his lane)
 */
export function counterAttackRuns(
  side: TeamSide,
  tactic: TeamTactic,
  players: readonly PlayerState[],
  offsideLimitX: number,
  laneY: (id: number) => number,
  carrierId: number | null,
): Map<number, BehaviourTarget> {
  const out = new Map<number, BehaviourTarget>()
  const offset = side === 'home' ? 0 : PLAYERS_PER_TEAM
  const m = CONFIG.constraints.pitchMargin
  const clampX = (x: number) => Math.min(PITCH.halfLength - m, x)
  for (let slot = 1; slot < PLAYERS_PER_TEAM; slot++) {
    const id = offset + slot
    const role = tactic.players[slot]?.role
    if (!role || ROLES[role].line !== 'attack' || id === carrierId) continue
    const p = players[id]
    if (!p) continue
    const x = worldToTeam(p.pos, side).x
    const y = laneY(id)
    const onside = x < offsideLimitX - 2
    const point: Vec2 = teamToWorld({ x: clampX(onside ? offsideLimitX + CONFIG.transition.runBeyond : offsideLimitX - 0.5), y }, side)
    out.set(id, {
      point,
      label: onside ? 'Counter-attack: sprints for the space behind the line' : 'Counter-attack: holds the last line, onside',
      speedFactor: 1,
    })
  }
  return out
}
