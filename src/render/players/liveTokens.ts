import type { Vec2 } from '../../engine'

/**
 * Render-local, mutable per-frame token state (CLAUDE.md invariant 4): read
 * and written in useFrame / pointer handlers, never put in React or Zustand.
 * In M3 the runner's interpolated snapshot will feed `positions` each frame.
 */
export interface LiveTokens {
  /** World positions, index = global player id. */
  positions: Vec2[]
  /** World headings (radians), index = global player id. */
  facings: number[]
  /** Token being dragged and its preview position (world), if any. */
  drag: { id: number; pos: Vec2 } | null
  /** Set when instance matrices must be rewritten on the next frame. */
  dirty: boolean
}

export function createLiveTokens(): LiveTokens {
  return { positions: [], facings: [], drag: null, dirty: true }
}

/** Where token `id` should be drawn right now (drag preview wins). */
export function livePosition(live: LiveTokens, id: number): Vec2 | undefined {
  return live.drag?.id === id ? live.drag.pos : live.positions[id]
}
