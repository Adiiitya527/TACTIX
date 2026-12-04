import { CONFIG } from '../../config'
import { clamp, type RoleModifier } from './types'

/** Central ahead of the centre-backs; shifts a little toward the ball's side. */
export const pivot: RoleModifier = ({ ctx }) => {
  const c = CONFIG.roles.pivot
  if (ctx.inPossession) {
    return {
      to: { x: ctx.block.lineX + c.aheadOfLineIP, y: clamp(c.ballYFollowIP * ctx.ball.y, -c.maxY, c.maxY) },
      label: 'Pivot: stays central ahead of the centre-backs, shifts to the ball side',
    }
  }
  return {
    to: { x: ctx.block.lineX + c.aheadOfLineOOP, y: clamp(c.ballYFollowOOP * ctx.ball.y, -c.maxY, c.maxY) },
    label: 'Pivot: screens in front of the centre-backs',
  }
}
