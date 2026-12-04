import { describe, expect, it } from 'vitest'
import { isInsidePitch, PITCH } from '../geometry/pitch'
import { ROLES } from '../model/roles'
import { FORMATION_IDS, FORMATIONS } from './presets'

describe('formation presets', () => {
  it('provides the 6 MVP presets', () => {
    expect([...FORMATION_IDS].sort()).toEqual(['3-4-3', '3-5-2', '4-1-4-1', '4-2-3-1', '4-3-3', '4-4-2'])
  })

  describe.each(FORMATION_IDS)('%s', (id) => {
    const f = FORMATIONS[id]

    it('id matches its key', () => {
      expect(f.id).toBe(id)
    })

    it('has 11 slots', () => {
      expect(f.slots).toHaveLength(11)
    })

    it('has exactly 1 goalkeeper, at index 0', () => {
      expect(f.slots.filter((s) => s.role === 'goalkeeper')).toHaveLength(1)
      expect(f.slots[0]?.role).toBe('goalkeeper')
    })

    it('matches the outfield line counts in its name', () => {
      // e.g. "4-2-3-1" → [4, 2, 3, 1] = 10 outfield players
      const counts = id.split('-').map(Number)
      expect(counts.reduce((a, b) => a + b, 0)).toBe(10)
    })

    it('has every slot inside the pitch and in its own half (x ≤ 0, D-012)', () => {
      for (const s of f.slots) {
        expect(isInsidePitch(s.position), s.label).toBe(true)
        expect(s.position.x, s.label).toBeLessThanOrEqual(0)
      }
    })

    it('keeps the goalkeeper in his penalty area', () => {
      const gk = f.slots[0]
      expect(gk).toBeDefined()
      if (!gk) return
      expect(gk.position.x).toBeLessThanOrEqual(-PITCH.halfLength + PITCH.penaltyAreaDepth)
    })

    it('has unique labels and shirt numbers', () => {
      expect(new Set(f.slots.map((s) => s.label)).size).toBe(11)
      expect(new Set(f.slots.map((s) => s.number)).size).toBe(11)
    })

    it('uses only MVP roles', () => {
      for (const s of f.slots) expect(ROLES[s.role], s.label).toBeDefined()
    })

    it('puts right-sided labels on −y and left-sided labels on +y', () => {
      for (const s of f.slots) {
        if (s.label.startsWith('R')) expect(s.position.y, s.label).toBeLessThan(0)
        if (s.label.startsWith('L')) expect(s.position.y, s.label).toBeGreaterThan(0)
      }
    })

    it('has no two slots closer than 5 m', () => {
      for (let i = 0; i < f.slots.length; i++) {
        for (let j = i + 1; j < f.slots.length; j++) {
          const a = f.slots[i]?.position
          const b = f.slots[j]?.position
          if (!a || !b) continue
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(5)
        }
      }
    })
  })
})
