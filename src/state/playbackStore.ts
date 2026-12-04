import { create } from 'zustand'
import { DEFAULT_SEED, type TeamSide } from '../engine'

/**
 * edit: players stand on their base slots and slots can be dragged.
 * scrub: the engine positions players; the user drags the ball and picks who has it (D-029).
 * simulate: autonomous play with passing and interceptions (M4).
 */
export type PlaybackMode = 'edit' | 'scrub' | 'simulate'

export const SPEEDS = [0.25, 0.5, 1, 2, 4] as const
export type Speed = (typeof SPEEDS)[number]

interface PlaybackState {
  readonly mode: PlaybackMode
  /** Team in possession while scrubbing (simulate mode decides it itself). */
  readonly possession: TeamSide
  /** Simulate mode: running or paused. */
  readonly playing: boolean
  readonly speed: Speed
  /** Seed of the simulation's PRNG; same seed + same tactic = same match (invariant 2). */
  readonly seed: number
  setMode: (mode: PlaybackMode) => void
  setPossession: (side: TeamSide) => void
  setPlaying: (playing: boolean) => void
  togglePlaying: () => void
  setSpeed: (speed: Speed) => void
  setSeed: (seed: number) => void
}

/** Playback configuration only; per-tick sim state lives in render/sim/simHost (invariant 4). */
export const usePlaybackStore = create<PlaybackState>()((set) => ({
  mode: 'edit',
  possession: 'home',
  playing: true,
  speed: 1,
  seed: DEFAULT_SEED,
  // Entering simulate always starts playing, so the mode switch shows something happening.
  setMode: (mode) => set(mode === 'simulate' ? { mode, playing: true } : { mode }),
  setPossession: (possession) => set({ possession }),
  setPlaying: (playing) => set({ playing }),
  togglePlaying: () => set((s) => ({ playing: !s.playing })),
  setSpeed: (speed) => set({ speed }),
  setSeed: (seed) => set({ seed: Number.isInteger(seed) ? seed : DEFAULT_SEED }),
}))
