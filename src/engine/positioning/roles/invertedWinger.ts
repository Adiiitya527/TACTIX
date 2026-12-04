import { CONFIG } from '../../config'
import { sideOf, type RoleModifier } from './types'

/** Width until the final third, then moves inside into the half-space; narrows into midfield without the ball. */
export const invertedWinger: RoleModifier = ({ ctx, slot, shaped }) => {
  const c = CONFIG.roles.winger
  const side = sideOf(slot)
  if (ctx.inPossession) {
    if (side === 0) return null
    const x = Math.max(shaped.x, ctx.opponents.defensiveLineX - c.behindLastLine)
    return ctx.phase === 'finalThird'
      ? { to: { x, y: side * c.halfSpaceY }, label: 'Inverted winger: moves inside into the half-space' }
      : { to: { x, y: side * c.touchlineY }, label: 'Inverted winger: holds width until the final third' }
  }
  return {
    to: { x: ctx.block.midfieldLineX, y: shaped.y - side * c.oopNarrow },
    label: 'Inverted winger: narrows into the midfield line',
  }
}
