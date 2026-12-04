import { create } from 'zustand'
import type { TeamSide } from '../engine'

/**
 * edit: players stand on their base slots and slots can be dragged.
 * scrub: the engine runs; the user drags the ball and picks who has it (D-029).
 */
export type PlaybackMode = 'edit' | 'scrub'

interface PlaybackState {
  readonly mode: PlaybackMode
  /** Team in possession while scrubbing (there is no ball logic until M4). */
  readonly possession: TeamSide
  setMode: (mode: PlaybackMode) => void
  setPossession: (side: TeamSide) => void
}

/** Playback configuration only; per-tick sim state lives in render/sim/simHost (invariant 4). */
export const usePlaybackStore = create<PlaybackState>()((set) => ({
  mode: 'edit',
  possession: 'home',
  setMode: (mode) => set({ mode }),
  setPossession: (possession) => set({ possession }),
}))
