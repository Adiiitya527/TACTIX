import { CONFIG } from '../../config'
import { sideOf, type RoleModifier } from './types'

/** Holds the midfield line; in the final third he arrives in the box. */
export const boxToBox: RoleModifier = ({ ctx, slot, shaped }) => {
  if (!ctx.inPossession) {
    return { to: { x: ctx.block.midfieldLineX, y: shaped.y }, label: 'Box-to-box: holds the midfield line' }
  }
  if (ctx.phase !== 'finalThird') return null
  const c = CONFIG.roles.boxToBox
  return {
    to: { x: Math.max(shaped.x, c.boxX), y: sideOf(slot) * c.boxY },
    label: 'Box-to-box: arrives in the box',
  }
}
