import { CONFIG } from '../../config'
import type { RoleModifier } from './types'

/** Lives on the last defender's shoulder (offside-aware); first presser without the ball. */
export const advancedForward: RoleModifier = ({ ctx, shaped }) => {
  const c = CONFIG.roles.forward
  if (ctx.inPossession) {
    return {
      to: { x: ctx.opponents.offsideLimitX - c.offsideMargin, y: shaped.y },
      label: "Advanced forward: plays on the last defender's shoulder",
    }
  }
  return {
    to: { x: shaped.x, y: shaped.y + c.oopBallYFollow * (ctx.ball.y - shaped.y) },
    label: 'Advanced forward: first presser, leans toward the ball',
  }
}
