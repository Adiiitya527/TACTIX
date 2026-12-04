import { decisionDelayTicks, dribbleSpot } from '../behaviour/possession'
import { worldSlots } from '../formation/slots'
import { PLAYERS_PER_TEAM } from '../formation/tactic'
import { ZERO } from '../geometry/vec2'
import type { PlayerState, Snapshot, TeamTactic } from '../model/types'
import { createRng } from './rng'

/** Global player id: home 0–10, away 11–21. */
export function playerId(side: 'home' | 'away', slotIndex: number): number {
  return side === 'home' ? slotIndex : PLAYERS_PER_TEAM + slotIndex
}

/** Inverse of playerId. */
export function playerRef(id: number): { side: 'home' | 'away'; slotIndex: number } {
  if (!Number.isInteger(id) || id < 0 || id >= 2 * PLAYERS_PER_TEAM) throw new RangeError(`invalid player id ${id}`)
  return id < PLAYERS_PER_TEAM ? { side: 'home', slotIndex: id } : { side: 'away', slotIndex: id - PLAYERS_PER_TEAM }
}

export const DEFAULT_SEED = 1

/**
 * Starting snapshot: every player on his base slot (overrides applied) and
 * the home goalkeeper on the ball, so a simulation opens with build-up from
 * the back (D-035). Scrub mode ignores the ball and possession fields.
 */
export function createInitialSnapshot(home: TeamTactic, away: TeamTactic, seed: number = DEFAULT_SEED): Snapshot {
  const toState = (side: 'home' | 'away') => (s: ReturnType<typeof worldSlots>[number]): PlayerState => ({
    id: playerId(side, s.slotIndex),
    pos: s.pos,
    vel: ZERO,
    facing: s.facing,
  })
  const players = [...worldSlots(home, 'home').map(toState('home')), ...worldSlots(away, 'away').map(toState('away'))]
  const keeper = players[0] as PlayerState
  return {
    tick: 0,
    players,
    ball: { pos: dribbleSpot(keeper), vel: ZERO, mode: 'controlled', carrierId: keeper.id },
    possession: 'home',
    phase: { home: 'buildUp', away: 'midBlock' },
    // Until the first tick every player's target is simply his base slot.
    targets: players.map((p) => ({ target: p.pos, contributions: [{ source: 'slot', label: 'Base slot', delta: p.pos }] })),
    pass: null,
    decisionTick: decisionDelayTicks(players, keeper.id, { home, away }),
    passOptions: [],
    lastEvent: null,
    rng: createRng(seed),
    press: null,
    pressAssignments: [],
    contact: null,
    beaten: [],
    turnover: null,
  }
}
