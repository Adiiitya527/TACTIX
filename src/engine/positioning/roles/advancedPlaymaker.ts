import { CONFIG } from '../../config'
import { sideOf, type RoleModifier } from './types'

/** Finds space between the opposition's midfield and defensive lines, in his half-space (or centrally). */
export const advancedPlaymaker: RoleModifier = ({ ctx, slot, shaped }) => {
  const c = CONFIG.roles.advancedPlaymaker
  if (ctx.inPossession) {
    const between = (ctx.opponents.defensiveLineX + ctx.opponents.midfieldLineX) / 2
    return {
      to: { x: Math.max(between, ctx.block.midfieldLineX), y: sideOf(slot) * c.halfSpaceY },
      label: 'Advanced playmaker: finds space between the opposition lines',
    }
  }
  return {
    to: { x: ctx.block.midfieldLineX + c.oopStepUp, y: shaped.y + c.oopBallYFollow * (ctx.ball.y - shaped.y) },
    label: 'Advanced playmaker: first midfielder to step out and press',
  }
}
