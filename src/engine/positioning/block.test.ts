import { describe, expect, it } from 'vitest'
import { getFormation } from '../formation/presets'
import { DEFAULT_TEAM_PARAMS } from '../formation/tactic'
import { applyBlock, blockShape, formationBackLineX } from './block'

const F = getFormation('4-3-3')
const P = DEFAULT_TEAM_PARAMS
const CENTRE = { x: 0, y: 0 }

describe('block shift', () => {
  it('uses the deepest outfield slot as the back line', () => {
    expect(formationBackLineX(F)).toBe(-32)
  })

  it('maps the back line onto lineX', () => {
    const s = blockShape(F, P, false, CENTRE)
    expect(applyBlock(s, { x: -32, y: 8.5 }, CENTRE).x).toBeCloseTo(s.lineX, 12)
  })

  it('a higher block defends higher', () => {
    const low = blockShape(F, { ...P, blockHeight: 0 }, false, CENTRE)
    const high = blockShape(F, { ...P, blockHeight: 1 }, false, CENTRE)
    expect(high.lineX).toBeGreaterThan(low.lineX + 15)
  })

  it('more compactness shrinks depth and width out of possession', () => {
    const loose = blockShape(F, { ...P, compactness: 0 }, false, CENTRE)
    const tight = blockShape(F, { ...P, compactness: 1 }, false, CENTRE)
    const st = { x: -3, y: 0 }
    const fb = { x: -30, y: -24 }
    expect(applyBlock(tight, st, CENTRE).x - tight.lineX).toBeLessThan(applyBlock(loose, st, CENTRE).x - loose.lineX)
    expect(Math.abs(applyBlock(tight, fb, CENTRE).y)).toBeLessThan(Math.abs(applyBlock(loose, fb, CENTRE).y))
  })

  it('in possession the team is wider with widthInPossession and follows the ball up the pitch', () => {
    const narrow = blockShape(F, { ...P, widthInPossession: 0 }, true, CENTRE)
    const wide = blockShape(F, { ...P, widthInPossession: 1 }, true, CENTRE)
    expect(wide.widthScale).toBeGreaterThan(narrow.widthScale)
    const deep = blockShape(F, P, true, { x: -40, y: 0 })
    const high = blockShape(F, P, true, { x: 30, y: 0 })
    expect(high.lineX).toBeGreaterThan(deep.lineX + 20)
  })

  it('shifts toward the ball side and never leaves the pitch', () => {
    const ball = { x: 0, y: -33 }
    const s = blockShape(F, P, false, ball)
    expect(applyBlock(s, { x: -16, y: 0 }, ball).y).toBeLessThan(-10)
    expect(applyBlock(s, { x: -30, y: -34 }, ball).y).toBeGreaterThanOrEqual(-34)
  })
})
