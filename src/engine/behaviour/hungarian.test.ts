import { describe, expect, it } from 'vitest'
import { createRng, nextFloat, type RngState } from '../sim/rng'
import { assignmentCost, hungarian } from './hungarian'

/** Exhaustive optimum for small matrices (reference). */
function bruteForce(cost: number[][]): number {
  const n = cost.length
  const m = cost[0]?.length ?? 0
  let best = Infinity
  const used = new Array<boolean>(m).fill(false)
  const rec = (i: number, acc: number) => {
    if (i === n) {
      best = Math.min(best, acc)
      return
    }
    for (let j = 0; j < m; j++) {
      if (used[j]) continue
      used[j] = true
      rec(i + 1, acc + (cost[i]?.[j] ?? 0))
      used[j] = false
    }
  }
  rec(0, 0)
  return best
}

function randomMatrix(rng: RngState, n: number, m: number): [number[][], RngState] {
  let r = rng
  const out: number[][] = []
  for (let i = 0; i < n; i++) {
    const row: number[] = []
    for (let j = 0; j < m; j++) {
      const [f, next] = nextFloat(r)
      r = next
      row.push(Math.round(f * 100) / 10)
    }
    out.push(row)
  }
  return [out, r]
}

describe('hungarian', () => {
  it('solves a textbook square case', () => {
    const cost = [
      [4, 1, 3],
      [2, 0, 5],
      [3, 2, 2],
    ]
    const a = hungarian(cost)
    expect(assignmentCost(cost, a)).toBe(5)
    expect(new Set(a).size).toBe(3)
  })

  it('matches brute force on random rectangular matrices', () => {
    let rng = createRng(11)
    for (let k = 0; k < 60; k++) {
      const n = 1 + (k % 4)
      const m = n + (k % 4)
      const [cost, next] = randomMatrix(rng, n, m)
      rng = next
      const a = hungarian(cost)
      expect(new Set(a).size).toBe(n)
      for (const j of a) expect(j).toBeGreaterThanOrEqual(0)
      expect(assignmentCost(cost, a)).toBeCloseTo(bruteForce(cost), 9)
    }
  })

  it('breaks ties toward the lowest column, deterministically', () => {
    expect(hungarian([[1, 1, 1]])).toEqual([0])
    expect(hungarian([[0, 0], [0, 0]])).toEqual(hungarian([[0, 0], [0, 0]]))
  })

  it('rejects bad input', () => {
    expect(hungarian([])).toEqual([])
    expect(() => hungarian([[1], [2]])).toThrow(RangeError)
    expect(() => hungarian([[1, Infinity]])).toThrow(RangeError)
  })
})
