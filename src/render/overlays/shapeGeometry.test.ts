import { describe, expect, it } from 'vitest'
import { convexFill, teamHull, teamLinePolylines } from './shapeGeometry'

// A 4-4-2 outfield in the HOME frame (= world): back four, midfield four, two strikers.
const shape = [
  { x: -30, y: -24 },
  { x: -32, y: -8 },
  { x: -32, y: 8 },
  { x: -30, y: 24 },
  { x: -17, y: -25 },
  { x: -19, y: -7 },
  { x: -19, y: 7 },
  { x: -17, y: 25 },
  { x: -4, y: -7 },
  { x: -4, y: 7 },
]

describe('team line polylines', () => {
  it('finds three lines, deepest first, each ordered across the pitch', () => {
    const lines = teamLinePolylines(shape, 'home')
    expect(lines.map((l) => l.points.length)).toEqual([4, 4, 2])
    for (const l of lines) {
      const ys = l.points.map((p) => p.y)
      expect(ys).toEqual([...ys].sort((a, b) => a - b))
    }
  })

  it('groups by depth in the team frame, so the away team gets the same lines', () => {
    const away = shape.map((p) => ({ x: -p.x, y: -p.y }))
    expect(teamLinePolylines(away, 'away').map((l) => l.points.length)).toEqual([4, 4, 2])
  })

  it('skips one-player lines', () => {
    expect(teamLinePolylines([...shape.slice(0, 9)], 'home').map((l) => l.points.length)).toEqual([4, 4])
  })
})

describe('hull', () => {
  it('wraps the outfield and fans into n − 2 triangles', () => {
    const hull = teamHull(shape)
    expect(hull.length).toBeGreaterThanOrEqual(3)
    const fill = convexFill(hull, 0.02)
    expect(fill.indices.length).toBe(3 * (hull.length - 2))
    expect(fill.positions.length).toBe(3 * hull.length)
  })

  it('is empty when degenerate', () => {
    expect(teamHull([{ x: 0, y: 0 }, { x: 1, y: 1 }])).toEqual([])
  })
})
