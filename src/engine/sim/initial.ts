import { ZERO } from '../geometry/vec2'
import { worldSlots } from '../formation/slots'
import type { Formation, PlayerState, Snapshot } from '../model/types'

/** Number of players per team; global ids are home 0–10, away 11–21. */
export const PLAYERS_PER_TEAM = 11

/**
 * Static snapshot with every player standing on his formation slot, ball on
 * the centre spot. This is what M1 renders; the sim loop (M3) starts from it.
 */
export function createInitialSnapshot(home: Formation, away: Formation): Snapshot {
  const players: PlayerState[] = [
    ...worldSlots(home, 'home').map((s) => ({ id: s.slotIndex, pos: s.pos, vel: ZERO, facing: s.facing })),
    ...worldSlots(away, 'away').map((s) => ({
      id: PLAYERS_PER_TEAM + s.slotIndex,
      pos: s.pos,
      vel: ZERO,
      facing: s.facing,
    })),
  ]
  return {
    tick: 0,
    players,
    ball: { pos: ZERO, vel: ZERO, mode: 'loose', carrierId: null },
    phase: { home: 'midBlock', away: 'midBlock' },
  }
}
