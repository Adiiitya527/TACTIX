/**
 * Seeded PRNG: mulberry32 (32-bit state, period 2^32).
 * The ONLY source of randomness the engine may use (CLAUDE.md invariant 2).
 *
 * Functional API: the state is a plain number so it can live inside an
 * immutable sim snapshot; every draw returns the next state explicitly.
 */
export interface RngState {
  readonly seed: number
  /** Current 32-bit state (signed int32). */
  readonly s: number
}

const GOLDEN_GAMMA = 0x6d2b79f5

export function createRng(seed: number): RngState {
  const s = seed | 0
  return { seed: s, s }
}

/** Uniform float in [0, 1) and the next state. */
export function nextFloat(rng: RngState): [number, RngState] {
  const s = (rng.s + GOLDEN_GAMMA) | 0
  let t = s
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296
  return [value, { seed: rng.seed, s }]
}

/** Uniform integer in [min, max] (both inclusive). */
export function nextInt(rng: RngState, min: number, max: number): [number, RngState] {
  if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
    throw new RangeError(`nextInt: invalid range [${min}, ${max}]`)
  }
  const [f, next] = nextFloat(rng)
  return [min + Math.floor(f * (max - min + 1)), next]
}
