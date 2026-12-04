import {
  createInitialSnapshot,
  FixedStepRunner,
  type PressTrigger,
  type SimEvent,
  type Snapshot,
  type StepInput,
  type TeamSide,
  type TeamTactic,
  type Vec2,
  TICK_DT,
} from '../../engine'
import { usePlaybackStore } from '../../state/playbackStore'
import { useTacticStore } from '../../state/tacticStore'
import { createLiveTokens, type LiveTokens } from '../players/liveTokens'

/**
 * Render-side owner of the running simulation (ARCHITECTURE.md §4): a module
 * singleton, so per-tick data never passes through React or Zustand
 * (invariant 4). React subscribes only to the low-frequency status below.
 */
export const simHost: {
  readonly live: LiveTokens
  runner: FixedStepRunner | null
  /** Scrub mode: ball position (world) set by the user's drag. */
  ball: Vec2
  /** Where the ball is drawn this frame (interpolated in simulate mode). */
  liveBall: Vec2
} = {
  live: createLiveTokens(),
  runner: null,
  ball: { x: 0, y: 0 },
  liveBall: { x: 0, y: 0 },
}

export function startSim(home: TeamTactic, away: TeamTactic, seed: number): void {
  simHost.runner = new FixedStepRunner(createInitialSnapshot(home, away, seed))
  publishStatus(simHost.runner.current)
}

export function stopSim(): void {
  simHost.runner = null
  publishStatus(null)
}

/** Back to base slots: scrub puts the ball on the centre spot, simulate restarts the match with the current seed. */
export function resetSim(): void {
  const { home, away } = useTacticStore.getState().teams
  simHost.ball = { x: 0, y: 0 }
  simHost.liveBall = { x: 0, y: 0 }
  startSim(home, away, usePlaybackStore.getState().seed)
}

/** The step input for this frame, read from the stores without subscribing. */
export function currentInput(): StepInput {
  const { mode, possession } = usePlaybackStore.getState()
  return {
    tactics: useTacticStore.getState().teams,
    control: mode === 'simulate' ? { kind: 'simulate' } : { kind: 'scrub', possession, ball: simHost.ball },
  }
}

/** One tick while paused (the Step button). */
export function stepSim(): void {
  const r = simHost.runner
  if (!r) return
  r.stepOnce(currentInput())
  publishStatus(r.current)
}

// --- Status for React (useSyncExternalStore) -------------------------------

export interface SimStatus {
  readonly phase: Snapshot['phase']
  readonly possession: TeamSide
  readonly lastEvent: SimEvent | null
  readonly tick: number
  /** The running press and how many players it commits right now (M5). */
  readonly press: { readonly side: TeamSide; readonly trigger: PressTrigger; readonly pressers: number } | null
}

let status: SimStatus | null = null
const listeners = new Set<() => void>()

/**
 * Publishes only when something React shows has changed (phase, possession,
 * event, press, or the clock to the second), so the UI re-renders a few times per
 * second at most, never per frame.
 */
export function publishStatus(s: Snapshot | null): void {
  const next: SimStatus | null = s && {
    phase: s.phase,
    possession: s.possession,
    lastEvent: s.lastEvent,
    tick: s.tick,
    press: s.press && { side: s.press.side, trigger: s.press.trigger, pressers: s.pressAssignments.length },
  }
  const same =
    next !== null &&
    status !== null &&
    next.phase.home === status.phase.home &&
    next.phase.away === status.phase.away &&
    next.possession === status.possession &&
    next.lastEvent === status.lastEvent &&
    next.press?.side === status.press?.side &&
    next.press?.trigger === status.press?.trigger &&
    next.press?.pressers === status.press?.pressers &&
    Math.floor(next.tick * TICK_DT) === Math.floor(status.tick * TICK_DT)
  if (same || (next === null && status === null)) return
  status = next
  for (const l of listeners) l()
}

export function subscribeStatus(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getStatus(): SimStatus | null {
  return status
}
