import { CONFIG } from '../config'
import type { Snapshot } from '../model/types'
import { step, type StepInput } from './step'

export const TICK_DT = 1 / CONFIG.tickHz

/**
 * Fixed-timestep accumulator (ARCHITECTURE.md §4). Owns `prev` and `current`
 * snapshots so the renderer can interpolate with `alpha`. Wall-clock time only
 * decides HOW MANY ticks run; each tick is the pure `step`, so the sequence of
 * snapshots is deterministic for a given input sequence.
 */
export class FixedStepRunner {
  prev: Snapshot
  current: Snapshot
  readonly dt: number
  private accumulator = 0

  constructor(initial: Snapshot, dt: number = TICK_DT) {
    this.dt = dt
    this.prev = initial
    this.current = initial
  }

  /** Advances by a frame's worth of time; returns the number of ticks run. */
  advance(frameSeconds: number, speed: number, input: StepInput): number {
    this.accumulator += Math.max(0, frameSeconds) * Math.max(0, speed)
    let steps = 0
    while (this.accumulator >= this.dt && steps < CONFIG.runner.maxStepsPerFrame) {
      this.prev = this.current
      this.current = step(this.current, input, this.dt)
      this.accumulator -= this.dt
      steps++
    }
    // After a long stall (tab in background) drop the backlog instead of fast-forwarding.
    if (this.accumulator >= this.dt) this.accumulator %= this.dt
    return steps
  }

  /** Exactly one tick, regardless of accumulated time (the Step button). */
  stepOnce(input: StepInput): void {
    this.prev = this.current
    this.current = step(this.current, input, this.dt)
    this.accumulator = 0
  }

  /** Interpolation factor between prev and current, in [0, 1). */
  get alpha(): number {
    return this.accumulator / this.dt
  }

  reset(snapshot: Snapshot): void {
    this.prev = snapshot
    this.current = snapshot
    this.accumulator = 0
  }
}

/** Runs `ticks` steps with a constant input (tests, determinism checks, scenario settling). */
export function runSim(initial: Snapshot, input: StepInput, ticks: number, dt: number = TICK_DT): Snapshot {
  let s = initial
  for (let i = 0; i < ticks; i++) s = step(s, input, dt)
  return s
}
