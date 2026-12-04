import { CONFIG } from '../config'
import type { Phase, TeamParams } from '../model/types'

/**
 * Phase by ball position, per team (SIMULATION_ENGINE.md §2.2).
 * Transition phases (counter-press / counter-attack windows) arrive in M4/M5.
 *
 * Phases are ordered "bands" along the ball's x in the team frame. A small
 * hysteresis keeps the previous phase until the ball is clearly across a
 * boundary, so dragging the ball along a boundary doesn't make shapes flicker.
 */
const IN_POSSESSION: readonly Phase[] = ['buildUp', 'progression', 'finalThird']
const OUT_OF_POSSESSION: readonly Phase[] = ['lowBlock', 'midBlock', 'press']

export function isInPossessionPhase(p: Phase): boolean {
  return IN_POSSESSION.includes(p)
}

/** Ball-x boundaries between the bands (ascending). */
export function phaseBoundaries(inPossession: boolean, params: TeamParams): [number, number] {
  const c = CONFIG.phase
  if (inPossession) return [-c.thirdBoundaryX, c.thirdBoundaryX]
  // A higher block starts its press shape with the ball further from the opponent's goal.
  const pressX = c.pressBallXLowBlock + (c.pressBallXHighBlock - c.pressBallXLowBlock) * params.blockHeight
  return [c.lowBlockBallX, Math.max(c.lowBlockBallX + 2 * c.hysteresis, pressX)]
}

function bandIndex(x: number, b: readonly [number, number]): number {
  return x < b[0] ? 0 : x < b[1] ? 1 : 2
}

/**
 * @param prev previous phase of this team (undefined on the first tick)
 * @param ballX ball x in this team's frame
 */
export function teamPhase(prev: Phase | undefined, inPossession: boolean, ballX: number, params: TeamParams): Phase {
  const bands = inPossession ? IN_POSSESSION : OUT_OF_POSSESSION
  const bounds = phaseBoundaries(inPossession, params)
  const raw = bandIndex(ballX, bounds)

  const prevIdx = prev === undefined ? -1 : bands.indexOf(prev)
  if (prevIdx >= 0 && Math.abs(raw - prevIdx) === 1) {
    const boundary = bounds[Math.min(raw, prevIdx)] as number
    if (Math.abs(ballX - boundary) < CONFIG.phase.hysteresis) return prev as Phase
  }
  return bands[raw] as Phase
}
