import { createInitialSnapshot, FixedStepRunner, type Snapshot, type TeamTactic, type Vec2 } from '../../engine'
import { createLiveTokens, type LiveTokens } from '../players/liveTokens'

export type PhaseView = Snapshot['phase']

/**
 * Render-side owner of the running simulation (ARCHITECTURE.md §4): a module
 * singleton, so per-tick data never passes through React or Zustand
 * (invariant 4). React subscribes only to the low-frequency phase label.
 */
export const simHost: {
  readonly live: LiveTokens
  runner: FixedStepRunner | null
  /** Ball position (world) while scrubbing; written directly by the ball drag. */
  ball: Vec2
} = {
  live: createLiveTokens(),
  runner: null,
  ball: { x: 0, y: 0 },
}

export function startSim(home: TeamTactic, away: TeamTactic): void {
  simHost.runner = new FixedStepRunner(createInitialSnapshot(home, away))
  publishPhase(simHost.runner.current.phase)
}

export function stopSim(): void {
  simHost.runner = null
  publishPhase(null)
}

/** Back to base slots and the ball on the centre spot. */
export function resetSim(home: TeamTactic, away: TeamTactic): void {
  simHost.ball = { x: 0, y: 0 }
  startSim(home, away)
}

// --- Phase label, for useSyncExternalStore ---------------------------------

let phase: PhaseView | null = null
const listeners = new Set<() => void>()

export function publishPhase(next: PhaseView | null): void {
  if (next?.home === phase?.home && next?.away === phase?.away) return
  phase = next
  for (const l of listeners) l()
}

export function subscribePhase(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getPhase(): PhaseView | null {
  return phase
}
