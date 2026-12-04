import { describe, expect, it } from 'vitest'
import { convexHull, groupByDepth, mean, polygonArea } from './metrics'

describe('groupByDepth', () => {
  it('splits players into lines at gaps larger than the threshold', () => {
    // back four, pivot, midfield four, striker (4-1-4-1)
    const xs = [-30, -30.5, -29.8, -30.2, -24, -15, -14, -16, -15.5, -3]
    const groups = groupByDepth(xs, 4)
    expect(groups.map((g) => g.length)).toEqual([4, 1, 4, 1])
    expect(groups[0]?.sort()).toEqual([0, 1, 2, 3])
  })

  it('chains close players into one line even if the line is long', () => {
    expect(groupByDepth([0, 3, 6, 9], 4)).toEqual([[0, 1, 2, 3]])
  })

  it('handles empty input', () => {
    expect(groupByDepth([], 5)).toEqual([])
  })

  it('is deterministic for ties (index order)', () => {
    expect(groupByDepth([1, 1, 1], 5)).toEqual([[0, 1, 2]])
  })
})

describe('convexHull', () => {
  it('returns the CCW hull without interior points', () => {
    const hull = convexHull([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
      { x: 5, y: 5 },
      { x: 5, y: 0 }, // collinear on an edge
    ])
    expect(hull).toHaveLength(4)
    expect(polygonArea(hull)).toBeCloseTo(100, 9)
  })

  it('passes through fewer than 3 points', () => {
    expect(convexHull([{ x: 1, y: 2 }])).toEqual([{ x: 1, y: 2 }])
  })
})

describe('mean', () => {
  it('averages, and is 0 for empty input', () => {
    expect(mean([1, 2, 3])).toBe(2)
    expect(mean([])).toBe(0)
  })
})
