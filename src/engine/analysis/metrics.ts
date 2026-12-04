import { cross, sub, type Vec2 } from '../geometry/vec2'

/**
 * Groups players into "lines" by depth: sort by x, then start a new line
 * wherever two consecutive players are more than `gap` metres apart.
 *
 * ASSUMPTION: a single gap threshold (CONFIG.lineGap) is a simplification of
 * how analysts read lines; it is good enough for overlays and scenario tests.
 *
 * Returns groups of indices into `xs`, deepest (lowest x) group first; each
 * group is sorted by x.
 */
export function groupByDepth(xs: readonly number[], gap: number): number[][] {
  const order = xs.map((_, i) => i).sort((a, b) => (xs[a] ?? 0) - (xs[b] ?? 0) || a - b)
  const groups: number[][] = []
  let current: number[] = []
  let lastX = Number.NEGATIVE_INFINITY
  for (const i of order) {
    const x = xs[i] ?? 0
    if (current.length > 0 && x - lastX > gap) {
      groups.push(current)
      current = []
    }
    current.push(i)
    lastX = x
  }
  if (current.length > 0) groups.push(current)
  return groups
}

export function mean(values: readonly number[]): number {
  return values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length
}

/**
 * Convex hull (Andrew's monotone chain), counter-clockwise, no collinear
 * points. Deterministic for equal inputs. Fewer than 3 distinct points
 * returns them as-is.
 */
export function convexHull(points: readonly Vec2[]): Vec2[] {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  if (pts.length < 3) return pts
  const lower: Vec2[] = []
  for (const p of pts) {
    while (lower.length >= 2 && turn(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop()
    lower.push(p)
  }
  const upper: Vec2[] = []
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i] as Vec2
    while (upper.length >= 2 && turn(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop()
    upper.push(p)
  }
  lower.pop()
  upper.pop()
  return [...lower, ...upper]
}

function turn(a: Vec2 | undefined, b: Vec2 | undefined, c: Vec2): number {
  if (!a || !b) return 1
  return cross(sub(b, a), sub(c, a))
}

/** Area of a simple polygon (shoelace), positive for counter-clockwise order. */
export function polygonArea(poly: readonly Vec2[]): number {
  let s = 0
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i] as Vec2
    const b = poly[(i + 1) % poly.length] as Vec2
    s += a.x * b.y - b.x * a.y
  }
  return s / 2
}
