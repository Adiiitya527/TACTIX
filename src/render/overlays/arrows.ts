import { add, distance, scale, sub, type Vec2 } from '../../engine'
import type { Polyline } from '../pitch/markings'

const HEAD_LENGTH = 1.6
const HEAD_HALF_WIDTH = 1

/** Vertex / index capacity of one arrow built with buildRibbons: shaft (2 points) + open head (3 points). */
export const ARROW_VERTICES = 10
export const ARROW_INDICES = 18

/**
 * Shaft plus an open arrowhead, as polylines in world metres. Short arrows get
 * a proportionally smaller head; arrows under `minLength` are not drawn.
 */
export function arrowPolylines(from: Vec2, to: Vec2, headScale = 1, minLength = 0.5): Polyline[] {
  const len = distance(from, to)
  if (len < minLength) return []
  const dir = scale(sub(to, from), 1 / len)
  const perp = { x: -dir.y, y: dir.x }
  const head = Math.min(HEAD_LENGTH * headScale, len / 2)
  const back = sub(to, scale(dir, head))
  const half = (HEAD_HALF_WIDTH * head) / HEAD_LENGTH
  return [
    { points: [from, to], closed: false },
    { points: [add(back, scale(perp, half)), to, add(back, scale(perp, -half))], closed: false },
  ]
}
