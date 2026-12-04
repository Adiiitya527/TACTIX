import { ZERO } from '../geometry/vec2'
import { worldSlots } from '../formation/slots'
import { PLAYERS_PER_TEAM } from '../formation/tactic'
import type { PlayerState, Snapshot, TeamTactic } from '../model/types'

/** Global player id: home 0–10, away 11–21. */
export function playerId(side: 'home' | 'away', slotIndex: number): number {
  return side === 'home' ? slotIndex : PLAYERS_PER_TEAM + slotIndex
}

/** Inverse of playerId. */
export function playerRef(id: number): { side: 'home' | 'away'; slotIndex: number } {
  if (!Number.isInteger(id) || id < 0 || id >= 2 * PLAYERS_PER_TEAM) throw new RangeError(`invalid player id ${id}`)
  return id < PLAYERS_PER_TEAM ? { side: 'home', slotIndex: id } : { side: 'away', slotIndex: id - PLAYERS_PER_TEAM }
}

/**
 * Static snapshot with every player standing on his base slot (overrides
 * applied), ball on the centre spot. The sim loop (M3) starts from this.
 */
export function createInitialSnapshot(home: TeamTactic, away: TeamTactic): Snapshot {
  const toState = (side: 'home' | 'away') => (s: ReturnType<typeof worldSlots>[number]): PlayerState => ({
    id: playerId(side, s.slotIndex),
    pos: s.pos,
    vel: ZERO,
    facing: s.facing,
  })
  const players = [...worldSlots(home, 'home').map(toState('home')), ...worldSlots(away, 'away').map(toState('away'))]
  return {
    tick: 0,
    players,
    ball: { pos: ZERO, vel: ZERO, mode: 'loose', carrierId: null },
    phase: { home: 'midBlock', away: 'midBlock' },
    // Until the first tick every player's target is simply his base slot.
    targets: players.map((p) => ({ target: p.pos, contributions: [{ source: 'slot', label: 'Base slot', delta: p.pos }] })),
  }
}
