import { describe, expect, it } from 'vitest'
import { createTeamTactic, PLAYERS_PER_TEAM, withSlotOverride } from '../formation/tactic'
import { createInitialSnapshot, playerId, playerRef } from './initial'

describe('createInitialSnapshot', () => {
  const home = createTeamTactic('Home', '4-3-3')
  const away = createTeamTactic('Away', '4-4-2')
  const snap = createInitialSnapshot(home, away)

  it('has 22 players with ids 0–21', () => {
    expect(snap.players.map((p) => p.id)).toEqual([...Array(22).keys()])
  })

  it('puts home in the left half facing +x and away in the right half facing −x', () => {
    const homePlayers = snap.players.slice(0, PLAYERS_PER_TEAM)
    const awayPlayers = snap.players.slice(PLAYERS_PER_TEAM)
    for (const p of homePlayers) {
      expect(p.pos.x).toBeLessThanOrEqual(0)
      expect(p.facing).toBe(0)
    }
    for (const p of awayPlayers) {
      expect(p.pos.x).toBeGreaterThanOrEqual(0)
      expect(Math.abs(p.facing)).toBeCloseTo(Math.PI, 12)
    }
  })

  it('applies slot overrides, rotated into the world for the away team', () => {
    const moved = withSlotOverride(away, 1, { x: -10, y: -5 })
    const s = createInitialSnapshot(home, moved)
    expect(s.players[playerId('away', 1)]?.pos).toEqual({ x: 10, y: 5 })
  })

  it('is deterministic', () => {
    expect(createInitialSnapshot(home, away)).toEqual(snap)
  })
})

describe('playerId / playerRef', () => {
  it('round-trips', () => {
    for (let id = 0; id < 22; id++) {
      const { side, slotIndex } = playerRef(id)
      expect(playerId(side, slotIndex)).toBe(id)
    }
    expect(playerRef(11)).toEqual({ side: 'away', slotIndex: 0 })
    expect(() => playerRef(22)).toThrow(RangeError)
  })
})
