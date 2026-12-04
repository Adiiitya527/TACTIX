import { describe, expect, it } from 'vitest'
import { turnoverCost, XT_COLS, XT_GRID, XT_ROWS, xtAt } from './xt'

describe('xT surface (hand-made, D-037)', () => {
  it('is a 12 × 8 grid of small positive values', () => {
    expect(XT_GRID).toHaveLength(XT_ROWS)
    for (const row of XT_GRID) {
      expect(row).toHaveLength(XT_COLS)
      for (const v of row) expect(v).toBeGreaterThan(0)
    }
  })

  it('rises toward the opponent goal through the centre', () => {
    const xs = [-45, -25, -5, 15, 35, 48]
    const vals = xs.map((x) => xtAt({ x, y: 0 }))
    for (let i = 1; i < vals.length; i++) expect(vals[i]).toBeGreaterThan(vals[i - 1] as number)
  })

  it('is higher centrally than wide near goal, and symmetric', () => {
    expect(xtAt({ x: 45, y: 0 })).toBeGreaterThan(xtAt({ x: 45, y: 30 }))
    expect(xtAt({ x: 30, y: 20 })).toBeCloseTo(xtAt({ x: 30, y: -20 }), 12)
  })

  it('stays in the published scale: ~0.01 in your own half, ≤ ~0.35 at most', () => {
    expect(xtAt({ x: -30, y: 0 })).toBeLessThan(0.015)
    expect(Math.max(...XT_GRID.flat())).toBeLessThan(0.35)
  })

  it('losing the ball costs most near your own goal', () => {
    expect(turnoverCost({ x: -45, y: 0 })).toBeGreaterThan(turnoverCost({ x: 0, y: 0 }))
    expect(turnoverCost({ x: 0, y: 0 })).toBeGreaterThan(turnoverCost({ x: 45, y: 0 }) - 1e-12)
  })

  it('clamps points off the pitch to edge zones', () => {
    expect(xtAt({ x: 80, y: 0 })).toBe(xtAt({ x: 52, y: 0 }))
  })
})
