import { describe, expect, it } from 'vitest'
import { createRng, nextFloat, nextInt, type RngState } from './rng'

function draw(rng: RngState, n: number): number[] {
  const out: number[] = []
  let r = rng
  for (let i = 0; i < n; i++) {
    const [v, next] = nextFloat(r)
    out.push(v)
    r = next
  }
  return out
}

describe('rng (mulberry32)', () => {
  it('matches the reference mulberry32 output', () => {
    // Values from the canonical mulberry32 snippet, seed 42 and seed 0.
    expect(draw(createRng(42), 3)).toEqual([0.6011037519201636, 0.44829055899754167, 0.8524657934904099])
    expect(draw(createRng(0), 2)).toEqual([0.26642920868471265, 0.0003297457005828619])
  })

  it('is reproducible for a given seed', () => {
    expect(draw(createRng(1234), 1000)).toEqual(draw(createRng(1234), 1000))
  })

  it('differs between seeds', () => {
    expect(draw(createRng(1), 10)).not.toEqual(draw(createRng(2), 10))
  })

  it('does not mutate the input state', () => {
    const r = createRng(7)
    const before = { ...r }
    nextFloat(r)
    expect(r).toEqual(before)
  })

  it('stays within [0, 1) and is roughly uniform', () => {
    const xs = draw(createRng(99), 10_000)
    for (const x of xs) {
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThan(1)
    }
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length
    expect(mean).toBeGreaterThan(0.48)
    expect(mean).toBeLessThan(0.52)
  })

  it('draws integers in an inclusive range', () => {
    let r = createRng(5)
    const seen = new Set<number>()
    for (let i = 0; i < 500; i++) {
      const [v, next] = nextInt(r, 1, 6)
      seen.add(v)
      r = next
    }
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6])
    expect(() => nextInt(r, 3, 1)).toThrow(RangeError)
  })
})
