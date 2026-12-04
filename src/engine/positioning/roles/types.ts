import type { Vec2 } from '../../geometry/vec2'
import type { TeamContext } from '../context'

export interface RoleInput {
  readonly ctx: TeamContext
  readonly slotIndex: number
  /** Base slot (team frame, override applied). Its y decides the player's side. */
  readonly slot: Vec2
  /** Position after the block shift (team frame). */
  readonly shaped: Vec2
}

/** Where the role wants the player (absolute, team frame) and why. */
export interface RoleEffect {
  readonly to: Vec2
  readonly label: string
}

/** null = the role adds nothing in this situation. */
export type RoleModifier = (input: RoleInput) => RoleEffect | null

/** −1 right side, +1 left side, 0 central (|y| < 0.5 m) — from the base slot. */
export function sideOf(slot: Vec2): -1 | 0 | 1 {
  return Math.abs(slot.y) < 0.5 ? 0 : slot.y < 0 ? -1 : 1
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Out of possession every defender holds the same x: a flat back line. */
export function holdBackLine(input: RoleInput, role: string): RoleEffect | null {
  const { ctx, shaped } = input
  if (ctx.inPossession) return null
  return { to: { x: ctx.block.lineX, y: shaped.y }, label: `${role}: holds the back line` }
}
