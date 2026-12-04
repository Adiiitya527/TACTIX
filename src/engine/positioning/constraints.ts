import { CONFIG } from '../config'
import { PITCH } from '../geometry/pitch'
import { sub, type Vec2 } from '../geometry/vec2'
import type { Contribution } from '../model/types'
import type { TeamContext } from './context'

interface Constrained {
  readonly pos: Vec2
  readonly corrections: Contribution[]
}

function correction(label: string, from: Vec2, to: Vec2): Contribution[] {
  const delta = sub(to, from)
  return Math.abs(delta.x) < 1e-9 && Math.abs(delta.y) < 1e-9 ? [] : [{ source: 'constraint', label, delta }]
}

/** Keeps a target on the pitch (outfield players stay a margin inside the lines). */
export function keepOnPitch(pos: Vec2, isGoalkeeper: boolean): Constrained {
  const m = isGoalkeeper ? 0 : CONFIG.constraints.pitchMargin
  const to = {
    x: Math.min(PITCH.halfLength - m, Math.max(-PITCH.halfLength + m, pos.x)),
    y: Math.min(PITCH.halfWidth - m, Math.max(-PITCH.halfWidth + m, pos.y)),
  }
  return { pos: to, corrections: correction('Kept on the pitch', pos, to) }
}

/**
 * Per-player rules, applied in order: team depth limit (out of possession),
 * offside line (in possession), pitch bounds. Goalkeepers skip the first two.
 */
export function applyPlayerConstraints(ctx: TeamContext, pos: Vec2, isGoalkeeper: boolean): Constrained {
  const corrections: Contribution[] = []
  let p = pos
  if (!isGoalkeeper) {
    if (!ctx.inPossession) {
      const maxX = ctx.block.lineX + ctx.block.maxDepth
      if (p.x > maxX) {
        const to = { x: maxX, y: p.y }
        corrections.push(...correction('Team compactness: stays within reach of the back line', p, to))
        p = to
      }
    } else {
      const maxX = ctx.opponents.offsideLimitX - CONFIG.constraints.offsideMargin
      if (p.x > maxX) {
        const to = { x: maxX, y: p.y }
        corrections.push(...correction('Stays onside', p, to))
        p = to
      }
    }
  }
  const onPitch = keepOnPitch(p, isGoalkeeper)
  corrections.push(...onPitch.corrections)
  return { pos: onPitch.pos, corrections }
}

/**
 * Pushes teammates' targets apart when closer than CONFIG.constraints.minSpacing.
 * Every pair is resolved from the SAME input positions (Jacobi style), so the
 * result does not depend on iteration order beyond the fixed index order.
 * Goalkeepers are neither pushed nor push.
 */
export function applySpacing(positions: readonly Vec2[], isGoalkeeper: readonly boolean[]): Vec2[] {
  const min = CONFIG.constraints.minSpacing
  const shift = positions.map(() => ({ x: 0, y: 0 }))
  for (let i = 0; i < positions.length; i++) {
    if (isGoalkeeper[i]) continue
    for (let j = i + 1; j < positions.length; j++) {
      if (isGoalkeeper[j]) continue
      const a = positions[i] as Vec2
      const b = positions[j] as Vec2
      let dx = b.x - a.x
      let dy = b.y - a.y
      let d = Math.hypot(dx, dy)
      if (d >= min) continue
      if (d < 1e-6) {
        // Coincident targets: separate along y in index order (deterministic).
        dx = 0
        dy = 1
        d = 0
      } else {
        dx /= d
        dy /= d
      }
      const push = (min - d) / 2
      const si = shift[i] as { x: number; y: number }
      const sj = shift[j] as { x: number; y: number }
      si.x -= dx * push
      si.y -= dy * push
      sj.x += dx * push
      sj.y += dy * push
    }
  }
  return positions.map((p, i) => ({ x: p.x + (shift[i]?.x ?? 0), y: p.y + (shift[i]?.y ?? 0) }))
}
