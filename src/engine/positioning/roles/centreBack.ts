import { CONFIG } from '../../config'
import { holdBackLine, sideOf, type RoleModifier } from './types'

/** In build-up the centre-backs split wide (and drop a little) to open passing angles. */
export const centreBack: RoleModifier = (input) => {
  const { ctx, slot, shaped } = input
  if (!ctx.inPossession) return holdBackLine(input, 'Centre-back')
  const side = sideOf(slot)
  if (ctx.phase !== 'buildUp' || side === 0) return null
  const c = CONFIG.roles.centreBack
  return {
    to: { x: shaped.x - c.buildUpDropX, y: shaped.y + side * c.buildUpSplitY },
    label: 'Centre-back: splits wide to start the build-up',
  }
}
