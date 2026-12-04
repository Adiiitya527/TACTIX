import { CONFIG } from '../../config'
import { holdBackLine, sideOf, type RoleModifier } from './types'

/** In possession he leaves the back line and tucks into the half-space next to the pivot. */
export const invertedFullBack: RoleModifier = (input) => {
  const { ctx, slot } = input
  if (!ctx.inPossession) return holdBackLine(input, 'Inverted full-back')
  const side = sideOf(slot)
  if (side === 0) return null
  const c = CONFIG.roles.invertedFullBack
  const extra = ctx.phase === 'finalThird' ? c.finalThirdExtra : 0
  return {
    to: { x: ctx.block.lineX + c.aheadOfLine + extra, y: side * c.y },
    label: 'Inverted full-back: tucks into the half-space next to the pivot',
  }
}
