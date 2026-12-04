import { describe, expect, it } from 'vitest'
import { getFormation } from './presets'
import {
  createTeamTactic,
  duplicateNumberSlots,
  slotPosition,
  withFormation,
  withPlayer,
  withSlotOverride,
} from './tactic'

describe('team tactic', () => {
  const base = createTeamTactic('Home', '4-3-3')

  it('starts with preset roles and numbers, no names, no overrides', () => {
    const f = getFormation('4-3-3')
    expect(base.players).toHaveLength(11)
    expect(base.slotOverrides).toEqual(Array(11).fill(null))
    base.players.forEach((p, i) => {
      expect(p.role).toBe(f.slots[i]?.role)
      expect(p.number).toBe(f.slots[i]?.number)
      expect(p.name).toBe('')
    })
  })

  it('formation change keeps names, numbers and attributes, resets roles, clears overrides (D-022)', () => {
    let t = withPlayer(base, 5, { name: 'Busquets-like', number: 5, attributes: { pace: 0.3, passing: 0.95 } })
    t = withSlotOverride(t, 5, { x: -20, y: 2 })
    const changed = withFormation(t, '4-4-2')
    const f = getFormation('4-4-2')
    expect(changed.players[5]).toEqual({ ...t.players[5], role: f.slots[5]?.role })
    expect(changed.slotOverrides).toEqual(Array(11).fill(null))
    changed.players.forEach((p, i) => expect(p.role).toBe(f.slots[i]?.role))
  })

  it('withFormation to the same formation is a no-op (overrides kept)', () => {
    const t = withSlotOverride(base, 2, { x: -40, y: -10 })
    expect(withFormation(t, '4-3-3')).toBe(t)
  })

  it('slot overrides replace the preset position and are clamped to the pitch', () => {
    expect(slotPosition(base, 1)).toEqual(getFormation('4-3-3').slots[1]?.position)
    const t = withSlotOverride(base, 1, { x: -80, y: -50 })
    expect(slotPosition(t, 1)).toEqual({ x: -52.5, y: -34 })
    expect(slotPosition(withSlotOverride(t, 1, null), 1)).toEqual(getFormation('4-3-3').slots[1]?.position)
  })

  it('does not mutate the input tactic', () => {
    const before = JSON.stringify(base)
    withSlotOverride(base, 3, { x: 0, y: 0 })
    withPlayer(base, 3, { name: 'x' })
    withFormation(base, '3-5-2')
    expect(JSON.stringify(base)).toBe(before)
  })

  it('rejects invalid slot indices', () => {
    expect(() => withPlayer(base, 11, {})).toThrow(RangeError)
    expect(() => withSlotOverride(base, -1, null)).toThrow(RangeError)
  })

  it('flags duplicate shirt numbers by slot', () => {
    expect(duplicateNumberSlots(base).size).toBe(0)
    const t = withPlayer(base, 10, { number: 9 }) // slot 9 is the striker, #9
    expect([...duplicateNumberSlots(t)].sort((a, b) => a - b)).toEqual([9, 10])
  })
})
