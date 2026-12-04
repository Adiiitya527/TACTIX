import { CONFIG } from '../../config'
import { clamp, type RoleModifier } from './types'

/** Stays near goal, steps up with the back line; mirrors the ball's side a little. */
export const goalkeeper: RoleModifier = ({ ctx }) => {
  const c = CONFIG.roles.goalkeeper
  return {
    to: {
      x: clamp(ctx.block.lineX - c.behindLine, c.minX, c.maxX),
      y: clamp(c.ballYFollow * ctx.ball.y, -c.maxY, c.maxY),
    },
    label: ctx.inPossession
      ? 'Goalkeeper: stays near goal, steps up with the back line'
      : 'Goalkeeper: stays near goal, covers the space behind the back line',
  }
}
