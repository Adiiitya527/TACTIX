import { CONFIG } from '../../config'
import { sideOf, type RoleModifier } from './types'

/** Holds the touchline high up (pinning the full-back); drops into midfield without the ball. */
export const traditionalWinger: RoleModifier = ({ ctx, slot, shaped }) => {
  const c = CONFIG.roles.winger
  const side = sideOf(slot)
  if (ctx.inPossession) {
    if (side === 0) return null
    return {
      to: { x: Math.max(shaped.x, ctx.opponents.defensiveLineX - c.behindLastLine), y: side * c.touchlineY },
      label: 'Traditional winger: holds the touchline, pins the full-back',
    }
  }
  return {
    to: { x: ctx.block.midfieldLineX + c.tradOopAhead, y: shaped.y },
    label: 'Traditional winger: drops to the midfield line to track the full-back',
  }
}
