import { describe, expect, it } from 'vitest'
import { getFormation } from '../formation/presets'
import { createInitialSnapshot, PLAYERS_PER_TEAM } from './initial'

describe('createInitialSnapshot', () => {
  const snap = createInitialSnapshot(getFormation('4-3-3'), getFormation('4-4-2'))

  it('has 22 players with ids 0–21', () => {
    expect(snap.players.map((p) => p.id)).toEqual([...Array(22).keys()])
  })

  it('puts home in the left half facing +x and away in the right half facing −x', () => {
    const home = snap.players.slice(0, PLAYERS_PER_TEAM)
    const away = snap.players.slice(PLAYERS_PER_TEAM)
    for (const p of home) {
      expect(p.pos.x).toBeLessThanOrEqual(0)
      expect(p.facing).toBe(0)
    }
    for (const p of away) {
      expect(p.pos.x).toBeGreaterThanOrEqual(0)
      expect(Math.abs(p.facing)).toBeCloseTo(Math.PI, 12)
    }
  })

  it('is deterministic', () => {
    expect(createInitialSnapshot(getFormation('4-3-3'), getFormation('4-4-2'))).toEqual(snap)
  })
})
