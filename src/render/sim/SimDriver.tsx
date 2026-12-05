import { useFrame } from '@react-three/fiber'
import { useEffect } from 'react'
import { wrapAngle } from '../../engine'
import { usePlaybackStore } from '../../state/playbackStore'
import { useTacticStore } from '../../state/tacticStore'
import { useUiStore } from '../../state/uiStore'
import { markLiveDirty } from '../players/liveTokens'
import { currentInput, publishStatus, publishWhy, simHost, startSim, stopSim } from './simHost'

/** Longest frame we feed the runner; longer stalls just pause the sim. */
const MAX_FRAME_SECONDS = 0.25

/**
 * Runs the fixed-timestep engine in scrub and simulate mode and writes the
 * interpolated snapshot into the live tokens and ball every frame. Must be
 * mounted BEFORE the components that read them, so their useFrame sees this
 * frame's positions (R3F runs subscribers in mount order).
 */
export function SimDriver() {
  const mode = usePlaybackStore((s) => s.mode)
  // The seed only matters to a simulation; changing it restarts the match.
  const seedKey = usePlaybackStore((s) => (s.mode === 'simulate' ? s.seed : null))

  useEffect(() => {
    if (mode === 'edit') return
    const { home, away } = useTacticStore.getState().teams
    startSim(home, away, usePlaybackStore.getState().seed)
    return stopSim
  }, [mode, seedKey])

  // The status carries the Voronoi share only while that overlay is on: refresh it on toggle, even when paused.
  const voronoi = useUiStore((s) => s.overlays.voronoi)
  useEffect(() => {
    if (simHost.runner) publishStatus(simHost.runner.current)
  }, [voronoi])

  useFrame((_, delta) => {
    const runner = simHost.runner
    if (!runner) return
    const { mode: m, playing, speed } = usePlaybackStore.getState()
    // Scrub mode always runs (players must follow the dragged ball); simulate obeys play/pause.
    const rate = m === 'simulate' ? (playing ? speed : 0) : 1
    // Tactic edits apply live: the next tick reads the current store state.
    const steps = runner.advance(Math.min(delta, MAX_FRAME_SECONDS), rate, currentInput())
    if (steps > 0) publishStatus(runner.current)
    publishWhy(runner.current, useUiStore.getState().selectedPlayerId, performance.now())

    // Interpolate between the last two ticks (invariant 3).
    const a = runner.alpha
    const { prev, current } = runner
    const live = simHost.live
    live.positions = current.players.map((p, i) => {
      const q = prev.players[i] ?? p
      return { x: q.pos.x + (p.pos.x - q.pos.x) * a, y: q.pos.y + (p.pos.y - q.pos.y) * a }
    })
    live.facings = current.players.map((p, i) => {
      const q = prev.players[i]?.facing ?? p.facing
      return q + wrapAngle(p.facing - q) * a
    })
    // In scrub mode the ball follows the pointer directly (no one-tick lag).
    const pb = prev.ball.pos
    const cb = current.ball.pos
    simHost.liveBall = m === 'simulate' ? { x: pb.x + (cb.x - pb.x) * a, y: pb.y + (cb.y - pb.y) * a } : simHost.ball
    markLiveDirty(live)
  })

  return null
}
