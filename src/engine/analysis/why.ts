import { add, distance, type Vec2 } from '../geometry/vec2'
import type { Contribution, PlayerTarget } from '../model/types'

export interface WhyStep {
  readonly source: Contribution['source']
  readonly label: string
  readonly from: Vec2
  readonly to: Vec2
  /** Length of this step (m). */
  readonly length: number
}

export interface WhyChain {
  /** The base slot: where the explanation starts (the first contribution is absolute, D-033). */
  readonly origin: Vec2
  /** One step per displacement contribution, in pipeline order; their ends chain to the target. */
  readonly steps: readonly WhyStep[]
  readonly target: Vec2
}

/**
 * Turns a target's labelled contributions into a chain the UI can draw:
 * base slot → block shift → role → constraints → behaviour → target.
 * Steps shorter than `minLength` (default 5 cm) are dropped from the drawing
 * but their displacement is still carried, so the chain always ends exactly
 * on the target.
 */
export function whyChain(t: PlayerTarget, minLength = 0.05): WhyChain {
  const [first, ...rest] = t.contributions
  const origin = first?.delta ?? t.target
  const steps: WhyStep[] = []
  let at = origin
  for (const c of rest) {
    const to = add(at, c.delta)
    const length = distance(at, to)
    if (length >= minLength) steps.push({ source: c.source, label: c.label, from: at, to, length })
    at = to
  }
  return { origin, steps, target: at }
}
