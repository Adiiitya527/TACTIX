import { useFrame } from '@react-three/fiber'
import { useEffect } from 'react'
import { wrapAngle, type StepInput } from '../../engine'
import { usePlaybackStore } from '../../state/playbackStore'
import { useTacticStore } from '../../state/tacticStore'
import { markLiveDirty } from '../players/liveTokens'
import { publishPhase, simHost, startSim, stopSim } from './simHost'

/** Longest frame we feed the runner; longer stalls just pause the sim. */
const MAX_FRAME_SECONDS = 0.25

/**
 * Runs the fixed-timestep engine in scrub mode and writes the interpolated
 * snapshot into the live tokens every frame. Must be mounted BEFORE the
 * components that read the live tokens, so their useFrame sees this frame's
 * positions (R3F runs subscribers in mount order).
 */
export function SimDriver() {
  const mode = usePlaybackStore((s) => s.mode)

  useEffect(() => {
    if (mode !== 'scrub') return
    const { home, away } = useTacticStore.getState().teams
    startSim(home, away)
    return stopSim
  }, [mode])

  useFrame((_, delta) => {
    const runner = simHost.runner
    if (!runner) return
    // Tactic edits apply live: the next tick reads the current store state.
    const input: StepInput = {
      tactics: useTacticStore.getState().teams,
      possession: usePlaybackStore.getState().possession,
      ball: simHost.ball,
    }
    const steps = runner.advance(Math.min(delta, MAX_FRAME_SECONDS), 1, input)
    if (steps > 0) publishPhase(runner.current.phase)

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
    markLiveDirty(live)
  })

  return null
}
