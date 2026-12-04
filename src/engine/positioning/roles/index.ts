import type { RoleId } from '../../model/types'
import { advancedForward } from './advancedForward'
import { advancedPlaymaker } from './advancedPlaymaker'
import { boxToBox } from './boxToBox'
import { centreBack } from './centreBack'
import { falseNine } from './falseNine'
import { fullBack } from './fullBack'
import { goalkeeper } from './goalkeeper'
import { invertedFullBack } from './invertedFullBack'
import { invertedWinger } from './invertedWinger'
import { pivot } from './pivot'
import { traditionalWinger } from './traditionalWinger'
import type { RoleModifier } from './types'

/**
 * Every MVP role has a modifier: a role without an engine effect does not ship (PRD §2.3).
 *
 * ASSUMPTION: each modifier is a simplified reading of how the role is commonly
 * described by coaches and analysts (SIMULATION_ENGINE.md §2.3), reduced to one
 * target point per phase. They are modelling choices, not established rules.
 * Distances come from CONFIG.roles.
 */
export const ROLE_MODIFIERS: Readonly<Record<RoleId, RoleModifier>> = {
  goalkeeper,
  centreBack,
  fullBack,
  invertedFullBack,
  pivot,
  boxToBox,
  advancedPlaymaker,
  traditionalWinger,
  invertedWinger,
  advancedForward,
  falseNine,
}
