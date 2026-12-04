import { describe, expect, it } from 'vitest'
import { dragToSlotOverride, dragWorldPosition } from './drag'

describe('drag maths', () => {
  it('keeps the grab offset so the token does not jump to the cursor', () => {
    expect(dragWorldPosition({ x: 10, y: 5 }, { x: 0.5, y: -0.5 })).toEqual({ x: 9.5, y: 5.5 })
  })

  it('clamps to the pitch', () => {
    expect(dragWorldPosition({ x: 70, y: -40 }, { x: 0, y: 0 })).toEqual({ x: 52.5, y: -34 })
  })

  it('stores home overrides as-is (team frame = world frame)', () => {
    expect(dragToSlotOverride({ x: -20, y: -15 }, 'home')).toEqual({ x: -20, y: -15 })
  })

  it('rotates away overrides into the away team frame', () => {
    // Dragging an away player toward the top-right corner of the screen moves him
    // deep (−x) and to his RIGHT (−y) in his own frame.
    expect(dragToSlotOverride({ x: 40, y: 30 }, 'away')).toEqual({ x: -40, y: -30 })
  })
})
