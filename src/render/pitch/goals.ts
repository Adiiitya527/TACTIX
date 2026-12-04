import { BoxGeometry, type BufferGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { PITCH } from '../../engine'
import { toScene, type ScenePoint } from '../coords'

/** Frame tube thickness (m). Real posts are ≤ 12 cm (Law 1). */
const BAR = 0.12
// ASSUMPTION: frame depth 2 m behind the goal line (Law 1 does not fix it). The
// frame is drawn as a simple box; real goals have sloped or curved stanchions.
const DEPTH = 2

/** An axis-aligned bar between two scene points, as a box. */
function bar(a: ScenePoint, b: ScenePoint): BufferGeometry {
  const g = new BoxGeometry(Math.abs(b[0] - a[0]) + BAR, Math.abs(b[1] - a[1]) + BAR, Math.abs(b[2] - a[2]) + BAR)
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
  return g
}

/** One goal frame behind the goal line at x = side · 52.5 (engine metres). */
function goalBars(side: -1 | 1): BufferGeometry[] {
  // Posts stand on the goal line (centred on it, like the line); the frame lies outside the field.
  const x0 = side * PITCH.halfLength
  const x1 = side * (PITCH.halfLength + DEPTH)
  const h = PITCH.goalHeight
  const y = PITCH.goalWidth / 2 + BAR / 2 // post centre, so the inner width is 7.32 m
  const p = (x: number, yy: number, z: number): ScenePoint => toScene({ x, y: yy }, z)
  return [
    bar(p(x0, -y, 0), p(x0, -y, h)), // posts
    bar(p(x0, y, 0), p(x0, y, h)),
    bar(p(x0, -y, h), p(x0, y, h)), // crossbar
    bar(p(x0, -y, h), p(x1, -y, h)), // top side bars
    bar(p(x0, y, h), p(x1, y, h)),
    bar(p(x1, -y, 0), p(x1, -y, h)), // rear posts
    bar(p(x1, y, 0), p(x1, y, h)),
    bar(p(x1, -y, h), p(x1, y, h)), // rear top bar
    bar(p(x1, -y, 0), p(x1, y, 0)), // rear ground bar
    bar(p(x0, -y, 0), p(x1, -y, 0)), // side ground bars
    bar(p(x0, y, 0), p(x1, y, 0)),
  ]
}

/** Both goals merged into one geometry: a single draw call. */
export function buildGoalsGeometry(): BufferGeometry {
  const parts = [...goalBars(-1), ...goalBars(1)]
  const merged = mergeGeometries(parts)
  for (const g of parts) g.dispose()
  if (!merged) throw new Error('buildGoalsGeometry: mergeGeometries failed')
  return merged
}
