import {
  createInitialSnapshot,
  FixedStepRunner,
  spaceControl,
  type Phase,
  type PlayerTarget,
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
import { useUiStore } from '../../state/uiStore'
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
  publishWhy(null, null, 0)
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
  /** Home share of the pitch by Voronoi, whole percent; only while that overlay is on (M6). */
  readonly homeSpace: number | null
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
    homeSpace: useUiStore.getState().overlays.voronoi ? Math.round(100 * spaceControl(s.players.map((p) => p.pos)).share.home) : null,
  }
  const sameSecond = next !== null && status !== null && Math.floor(next.tick * TICK_DT) === Math.floor(status.tick * TICK_DT)
  // The space share drifts every tick; refresh it with the clock (once a second), but at once when the overlay toggles.
  const sameSpace = next?.homeSpace === status?.homeSpace || (next?.homeSpace != null && status?.homeSpace != null)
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
    sameSpace &&
    sameSecond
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

// --- The selected player's explanation for the inspector (M6) -------------

export interface WhyStatus {
  readonly playerId: number
  readonly tick: number
  readonly phase: Phase
  readonly target: PlayerTarget
}

let why: WhyStatus | null = null
const whyListeners = new Set<() => void>()
let lastWhyAt = -Infinity
/** The inspector list updates at most this often; the pitch arrows are per frame. */
const WHY_INTERVAL_MS = 250

/**
 * Publishes the selected player's target and contributions for the inspector
 * (invariant 4: React never reads per-frame data). Throttled, and skipped when
 * the target object did not change (targets are re-adopted every 4 ticks).
 * @param now a render-side clock in ms (the engine never reads clocks)
 */
export function publishWhy(s: Snapshot | null, playerId: number | null, now: number): void {
  const target = s && playerId !== null ? s.targets[playerId] : undefined
  if (!s || playerId === null || !target) {
    if (why === null) return
    why = null
  } else {
    const samePlayer = why?.playerId === playerId
    if (samePlayer && (why?.target === target || now - lastWhyAt < WHY_INTERVAL_MS)) return
    const side: TeamSide = playerId < s.players.length / 2 ? 'home' : 'away'
    why = { playerId, tick: s.tick, phase: s.phase[side], target }
    lastWhyAt = now
  }
  for (const l of whyListeners) l()
}

export function subscribeWhy(listener: () => void): () => void {
  whyListeners.add(listener)
  return () => whyListeners.delete(listener)
}

export function getWhy(): WhyStatus | null {
  return why
}
