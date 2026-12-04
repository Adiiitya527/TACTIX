import { CONFIG } from '../../config'
import type { RoleModifier } from './types'

/** Drops off the defenders into the space between their midfield and defensive lines. */
export const falseNine: RoleModifier = ({ ctx, shaped }) => {
  if (ctx.inPossession) {
    return {
      to: { x: (ctx.opponents.defensiveLineX + ctx.opponents.midfieldLineX) / 2, y: 0 },
      label: 'False nine: drops between the opposition midfield and defence',
    }
  }
  const c = CONFIG.roles.forward
  return {
    to: { x: shaped.x, y: shaped.y + c.oopBallYFollow * (ctx.ball.y - shaped.y) },
    label: 'False nine: first presser, leans toward the ball',
  }
}
