import { describe, expect, it } from 'vitest'
import { PITCH } from '../../engine'
import { arc, buildRibbons, pitchMarkingPolylines, type Polyline } from './markings'

function vertex(pos: Float32Array, i: number): [number, number, number] {
  return [pos[3 * i] ?? NaN, pos[3 * i + 1] ?? NaN, pos[3 * i + 2] ?? NaN]
}

describe('pitch markings', () => {
  const lines = pitchMarkingPolylines()
  const allPoints = lines.flatMap((l) => l.points)

  it('contains boundary, halfway, centre circle, 2 penalty + 2 goal areas, 3 spots, 2 arcs, 4 corner arcs', () => {
    expect(lines).toHaveLength(16)
  })

  it('keeps every marking on the pitch', () => {
    for (const p of allPoints) {
      expect(Math.abs(p.x)).toBeLessThanOrEqual(PITCH.halfLength + 1e-9)
      expect(Math.abs(p.y)).toBeLessThanOrEqual(PITCH.halfWidth + 1e-9)
    }
  })

  it('draws the centre circle at 9.15 m', () => {
    const circle = lines[2]
    expect(circle?.closed).toBe(true)
    for (const p of circle?.points ?? []) expect(Math.hypot(p.x, p.y)).toBeCloseTo(9.15, 9)
  })

  it('draws penalty areas 16.5 m deep and 40.32 m wide', () => {
    const left = lines[4]?.points ?? []
    expect(left.map((p) => p.x)).toEqual([-52.5, -36, -36, -52.5])
    expect(Math.max(...left.map((p) => p.y)) - Math.min(...left.map((p) => p.y))).toBeCloseTo(40.32, 9)
  })

  it('starts and ends each penalty arc on the penalty-area line', () => {
    for (const idx of [10, 11]) {
      const pts = lines[idx]?.points ?? []
      const first = pts[0]
      const last = pts[pts.length - 1]
      const edgeX = (idx === 10 ? -1 : 1) * (PITCH.halfLength - PITCH.penaltyAreaDepth)
      expect(first?.x).toBeCloseTo(edgeX, 9)
      expect(last?.x).toBeCloseTo(edgeX, 9)
      // and the rest of the arc lies outside the area (toward halfway)
      for (const p of pts) expect(Math.abs(p.x)).toBeLessThanOrEqual(Math.abs(edgeX) + 1e-9)
    }
  })

  it('arc() includes both end points', () => {
    const pts = arc({ x: 0, y: 0 }, 1, 0, Math.PI / 2)
    expect(pts[0]?.x).toBeCloseTo(1, 12)
    expect(pts[pts.length - 1]?.y).toBeCloseTo(1, 12)
  })
})

describe('buildRibbons', () => {
  it('builds a straight segment as one quad of the requested width', () => {
    const line: Polyline = { points: [{ x: 0, y: 0 }, { x: 10, y: 0 }], closed: false }
    const { positions, indices } = buildRibbons([line], 0.2, 0.01)
    expect(positions.length).toBe(4 * 3)
    expect(indices.length).toBe(6)
    // left edge at engine y = +0.1 → scene z = −0.1
    expect(vertex(positions, 0)[2]).toBeCloseTo(-0.1, 6)
    expect(vertex(positions, 1)[2]).toBeCloseTo(0.1, 6)
    expect(vertex(positions, 0)[1]).toBeCloseTo(0.01, 6)
  })

  it('mitres the corners of a closed rectangle', () => {
    const rect: Polyline = {
      points: [
        { x: -1, y: -1 },
        { x: 1, y: -1 },
        { x: 1, y: 1 },
        { x: -1, y: 1 },
      ],
      closed: true,
    }
    const { positions, indices } = buildRibbons([rect], 0.2, 0)
    expect(indices.length).toBe(4 * 6)
    // The two vertices at corner (1, −1) sit at (1 ± 0.1, −1 ∓ 0.1).
    const xs = [vertex(positions, 2)[0], vertex(positions, 3)[0]].sort()
    expect(xs[0]).toBeCloseTo(0.9, 6)
    expect(xs[1]).toBeCloseTo(1.1, 6)
  })

  it('makes every triangle face upward (+Y) so it is not back-face culled', () => {
    const { positions, indices } = buildRibbons(pitchMarkingPolylines(), PITCH.lineWidth, 0.01)
    for (let t = 0; t < indices.length; t += 3) {
      const a = vertex(positions, indices[t] ?? 0)
      const b = vertex(positions, indices[t + 1] ?? 0)
      const c = vertex(positions, indices[t + 2] ?? 0)
      const ux = b[0] - a[0]
      const uz = b[2] - a[2]
      const vx = c[0] - a[0]
      const vz = c[2] - a[2]
      // y-component of (b − a) × (c − a)
      const ny = uz * vx - ux * vz
      // Spot discs have zero inner radius, so some triangles are degenerate (float32 noise).
      expect(ny).toBeGreaterThanOrEqual(-1e-6)
    }
  })
})
