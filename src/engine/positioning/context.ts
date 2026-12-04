import { groupByDepth, mean } from '../analysis/metrics'
import { CONFIG } from '../config'
import { worldToTeam, type TeamSide } from '../geometry/frames'
import type { Vec2 } from '../geometry/vec2'
import type { Formation, Phase, TeamTactic } from '../model/types'
import type { BlockShape } from './block'

/**
 * What a team knows about its opponents this tick, in ITS OWN frame (so the
 * opponents defend the +x goal). Built from the previous tick's positions,
 * which keeps the step independent of update order (deterministic).
 */
export interface OpponentView {
  /** Index 0 is the goalkeeper. */
  readonly positions: readonly Vec2[]
  /** Mean x of the opponents' deepest outfield line (their back line). */
  readonly defensiveLineX: number
  /** Mean x of their next line (midfield). Falls back to defensiveLineX − 12 if they have only one line. */
  readonly midfieldLineX: number
  /** Attackers must stay at or below this x to be onside (Law 11). */
  readonly offsideLimitX: number
}

export interface TeamContext {
  readonly side: TeamSide
  readonly tactic: TeamTactic
  readonly formation: Formation
  readonly inPossession: boolean
  readonly phase: Phase
  /** Ball position in the team frame. */
  readonly ball: Vec2
  readonly block: BlockShape
  readonly opponents: OpponentView
  /** How far the line stepped up for a press this tick (0 when not pressing). */
  readonly lineStepUp: number
}

// ASSUMPTION: with a single opponent line, their "midfield" is 12 m ahead of it.
const FALLBACK_LINE_SPACING = 12

/**
 * @param opponentWorld the 11 opponents' world positions, goalkeeper first
 * @param side the team whose frame we view them in
 * @param ball ball position in that team's frame
 */
export function opponentView(opponentWorld: readonly Vec2[], side: TeamSide, ball: Vec2): OpponentView {
  const positions = opponentWorld.map((p) => worldToTeam(p, side))
  const outfield = positions.slice(1)

  // Their deepest line is at the HIGHEST x in our frame.
  const groups = groupByDepth(
    outfield.map((p) => p.x),
    CONFIG.lineGap,
  )
  const lineX = (g: number[] | undefined) => mean((g ?? []).map((i) => outfield[i]?.x ?? 0))
  const defensiveLineX = lineX(groups[groups.length - 1])
  const midfieldLineX = groups.length >= 2 ? lineX(groups[groups.length - 2]) : defensiveLineX - FALLBACK_LINE_SPACING

  // Law 11: onside if level with the second-last opponent or the ball, or in your own half.
  const xsDesc = positions.map((p) => p.x).sort((a, b) => b - a)
  const secondLast = xsDesc[1] ?? 0
  const offsideLimitX = Math.max(secondLast, ball.x, 0)

  return { positions, defensiveLineX, midfieldLineX, offsideLimitX }
}
