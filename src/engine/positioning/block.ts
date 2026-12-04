import { CONFIG } from '../config'
import { PITCH } from '../geometry/pitch'
import type { Vec2 } from '../geometry/vec2'
import type { Formation, TeamParams } from '../model/types'

/** The team-wide shape parameters for one tick (SIMULATION_ENGINE.md §2.1). Team frame. */
export interface BlockShape {
  /** Back-line x. */
  readonly lineX: number
  readonly depthScale: number
  readonly widthScale: number
  readonly lateralShift: number
  /** The formation's preset back-line x, the anchor that maps onto lineX. */
  readonly backLineX: number
  /** Where midfielders hold when out of possession. */
  readonly midfieldLineX: number
  /** Out of possession: no outfield target beyond lineX + maxDepth (compactness). */
  readonly maxDepth: number
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Deepest outfield preset slot: the formation's back line. */
export function formationBackLineX(formation: Formation): number {
  return Math.min(...formation.slots.filter((s) => s.role !== 'goalkeeper').map((s) => s.position.x))
}

export function blockShape(formation: Formation, params: TeamParams, inPossession: boolean, ball: Vec2): BlockShape {
  const backLineX = formationBackLineX(formation)
  if (inPossession) {
    const c = CONFIG.block.inPossession
    const lineX = clamp(c.baseLineX + c.ballPullX * ball.x, c.minLineX, c.maxLineX)
    return {
      lineX,
      depthScale: c.depthScale,
      widthScale: lerp(c.widthMin, c.widthMax, params.widthInPossession),
      lateralShift: c.lateralShift,
      backLineX,
      midfieldLineX: lineX + CONFIG.block.midfieldLineDepth * c.depthScale,
      maxDepth: Number.POSITIVE_INFINITY,
    }
  }
  const c = CONFIG.block.outOfPossession
  const lineX = clamp(lerp(c.lowLineX, c.highLineX, params.blockHeight) + c.ballPullX * ball.x, c.minLineX, c.maxLineX)
  const depthScale = lerp(c.depthLoose, c.depthTight, params.compactness)
  return {
    lineX,
    depthScale,
    widthScale: lerp(c.widthLoose, c.widthTight, params.compactness),
    lateralShift: c.lateralShift,
    backLineX,
    midfieldLineX: lineX + CONFIG.block.midfieldLineDepth * depthScale,
    maxDepth: lerp(c.maxDepthLoose, c.maxDepthTight, params.compactness),
  }
}

/** Maps a base slot through the block: line height, depth/width scaling, ball-side shift. */
export function applyBlock(shape: BlockShape, slot: Vec2, ball: Vec2): Vec2 {
  return {
    x: shape.lineX + (slot.x - shape.backLineX) * shape.depthScale,
    y: clamp(slot.y * shape.widthScale + shape.lateralShift * ball.y, -PITCH.halfWidth, PITCH.halfWidth),
  }
}
