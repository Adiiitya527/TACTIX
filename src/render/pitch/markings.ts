import { PITCH, type Vec2 } from '../../engine'
import { toScene } from '../coords'

/**
 * Pitch markings as engine-space polylines, then turned into one flat
 * triangle ribbon mesh (WebGL ignores line widths > 1 px, so lines must be
 * geometry to have a real 12 cm width).
 */
export interface Polyline {
  readonly points: readonly Vec2[]
  readonly closed: boolean
  /** Ribbon width override (m). Defaults to the pitch line width. */
  readonly width?: number
}

const ARC_SEGMENTS_PER_RADIAN = 24

/** Points on a circular arc from angle a0 to a1 (radians, CCW from +x), inclusive. */
export function arc(center: Vec2, radius: number, a0: number, a1: number): Vec2[] {
  const segments = Math.max(4, Math.ceil(Math.abs(a1 - a0) * ARC_SEGMENTS_PER_RADIAN))
  const out: Vec2[] = []
  for (let i = 0; i <= segments; i++) {
    const a = a0 + ((a1 - a0) * i) / segments
    out.push({ x: center.x + radius * Math.cos(a), y: center.y + radius * Math.sin(a) })
  }
  return out
}

/** A full circle as a closed polyline (the duplicate end point is dropped). */
function circle(center: Vec2, radius: number, width?: number): Polyline {
  const pts = arc(center, radius, 0, 2 * Math.PI)
  pts.pop()
  return width === undefined ? { points: pts, closed: true } : { points: pts, closed: true, width }
}

/** Box (penalty or goal area) open on the goal line. `side` −1 = left end, +1 = right end. */
function box(side: -1 | 1, depth: number, width: number): Polyline {
  const goalX = side * PITCH.halfLength
  const innerX = goalX - side * depth
  const h = width / 2
  return {
    points: [
      { x: goalX, y: -h },
      { x: innerX, y: -h },
      { x: innerX, y: h },
      { x: goalX, y: h },
    ],
    closed: false,
  }
}

/** The arc ("D") outside the penalty area, centred on the penalty spot. */
function penaltyArc(side: -1 | 1): Polyline {
  const spotX = side * (PITCH.halfLength - PITCH.penaltySpotDistance)
  // The arc starts where the circle meets the penalty-area line.
  const inset = PITCH.penaltyAreaDepth - PITCH.penaltySpotDistance // 5.5 m
  const half = Math.acos(inset / PITCH.penaltyArcRadius)
  const facing = side === -1 ? 0 : Math.PI // toward the halfway line
  return { points: arc({ x: spotX, y: 0 }, PITCH.penaltyArcRadius, facing - half, facing + half), closed: false }
}

/** Spots are drawn as tiny circles whose ribbon fills them completely. */
const SPOT_RADIUS = 0.11

export function pitchMarkingPolylines(): Polyline[] {
  const L = PITCH.halfLength
  const W = PITCH.halfWidth
  const r = PITCH.cornerArcRadius
  const spot = (x: number): Polyline => circle({ x, y: 0 }, SPOT_RADIUS / 2, SPOT_RADIUS)

  return [
    // Touchlines and goal lines
    {
      points: [
        { x: -L, y: -W },
        { x: L, y: -W },
        { x: L, y: W },
        { x: -L, y: W },
      ],
      closed: true,
    },
    // Halfway line
    { points: [{ x: 0, y: -W }, { x: 0, y: W }], closed: false },
    circle({ x: 0, y: 0 }, PITCH.centreCircleRadius),
    spot(0),
    box(-1, PITCH.penaltyAreaDepth, PITCH.penaltyAreaWidth),
    box(1, PITCH.penaltyAreaDepth, PITCH.penaltyAreaWidth),
    box(-1, PITCH.goalAreaDepth, PITCH.goalAreaWidth),
    box(1, PITCH.goalAreaDepth, PITCH.goalAreaWidth),
    spot(-(L - PITCH.penaltySpotDistance)),
    spot(L - PITCH.penaltySpotDistance),
    penaltyArc(-1),
    penaltyArc(1),
    // Corner arcs, each a quarter circle inside the field
    { points: arc({ x: -L, y: -W }, r, 0, Math.PI / 2), closed: false },
    { points: arc({ x: L, y: -W }, r, Math.PI / 2, Math.PI), closed: false },
    { points: arc({ x: L, y: W }, r, Math.PI, 1.5 * Math.PI), closed: false },
    { points: arc({ x: -L, y: W }, r, 1.5 * Math.PI, 2 * Math.PI), closed: false },
  ]
}

export interface RibbonGeometry {
  /** xyz triples in scene space. */
  readonly positions: Float32Array
  readonly indices: Uint32Array
}

/** Miter joins are capped so very sharp corners don't spike. */
const MITER_LIMIT = 4

/**
 * Builds flat ribbons (centred on each polyline, mitred at joins) in one
 * buffer so all markings render in a single draw call.
 */
export function buildRibbons(lines: readonly Polyline[], defaultWidth: number, height: number): RibbonGeometry {
  const positions: number[] = []
  const indices: number[] = []

  for (const line of lines) {
    const pts = line.points
    const n = pts.length
    if (n < 2) continue
    const half = (line.width ?? defaultWidth) / 2
    const base = positions.length / 3

    const normalOf = (a: Vec2, b: Vec2): Vec2 => {
      const dx = b.x - a.x
      const dy = b.y - a.y
      const len = Math.hypot(dx, dy) || 1
      return { x: -dy / len, y: dx / len }
    }

    for (let i = 0; i < n; i++) {
      const p = pts[i] as Vec2
      const prev = line.closed ? pts[(i - 1 + n) % n] : pts[i - 1]
      const next = line.closed ? pts[(i + 1) % n] : pts[i + 1]
      const nIn = prev ? normalOf(prev, p) : undefined
      const nOut = next ? normalOf(p, next) : undefined

      let m: Vec2
      let scale = half
      if (nIn && nOut) {
        const sx = nIn.x + nOut.x
        const sy = nIn.y + nOut.y
        const len = Math.hypot(sx, sy)
        m = len < 1e-9 ? nOut : { x: sx / len, y: sy / len }
        const cos = m.x * nOut.x + m.y * nOut.y
        scale = Math.min(half / Math.max(cos, 1e-6), half * MITER_LIMIT)
      } else {
        m = (nIn ?? nOut) as Vec2
      }

      positions.push(...toScene({ x: p.x + m.x * scale, y: p.y + m.y * scale }, height))
      positions.push(...toScene({ x: p.x - m.x * scale, y: p.y - m.y * scale }, height))
    }

    const segments = line.closed ? n : n - 1
    for (let i = 0; i < segments; i++) {
      const a = base + 2 * i
      const b = base + 2 * ((i + 1) % n)
      // Counter-clockwise seen from above, so faces point up (+Y) in the scene.
      indices.push(a, a + 1, b, a + 1, b + 1, b)
    }
  }

  return { positions: new Float32Array(positions), indices: new Uint32Array(indices) }
}
