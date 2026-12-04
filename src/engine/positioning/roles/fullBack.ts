import { CONFIG } from '../../config'
import { holdBackLine, sideOf, type RoleModifier } from './types'

/** Attacking full-back: width in build-up, then high and wide in progression and the final third. */
export const fullBack: RoleModifier = (input) => {
  const { ctx, slot, shaped } = input
  if (!ctx.inPossession) return holdBackLine(input, 'Full-back')
  const side = sideOf(slot)
  if (side === 0) return null
  const c = CONFIG.roles.fullBack
  if (ctx.phase === 'buildUp') {
    return {
      to: { x: shaped.x, y: side * Math.max(Math.abs(shaped.y), c.buildUpWidth) },
      label: 'Full-back: holds width in the build-up',
    }
  }
  const push = ctx.phase === 'finalThird' ? c.finalThirdPush : c.progressionPush
  return {
    to: { x: Math.max(shaped.x, ctx.block.lineX + push), y: side * Math.max(Math.abs(shaped.y), c.highWidth) },
    label: 'Full-back: pushes high and wide',
  }
}
