import type { TeamParams } from '../model/types'

export type TeamPresetId = 'positionalPlay' | 'gegenpress' | 'midBlock' | 'lowBlockCounter'

export interface TeamPreset {
  readonly id: TeamPresetId
  readonly name: string
  /** One line on the idea, shown in the UI. */
  readonly summary: string
  readonly params: TeamParams
}

/**
 * Named combinations of the five team parameters (PRD §2.4).
 *
 * ASSUMPTION: the values are our reading of each style in this engine's terms,
 * tuned by eye so each preset looks distinct and credible on the pitch. They are
 * not measured from any team's data, and the names describe broad styles, not
 * a specific club or coach.
 */
export const TEAM_PRESETS: readonly TeamPreset[] = Object.freeze([
  {
    id: 'positionalPlay',
    name: 'Positional Play',
    summary: 'Wide and patient with the ball; a high line and a quick press to win it back.',
    params: Object.freeze({ blockHeight: 0.7, pressingIntensity: 0.65, widthInPossession: 0.9, compactness: 0.6, directness: 0.15 }),
  },
  {
    id: 'gegenpress',
    name: 'Gegenpress',
    summary: 'Very high and aggressive without the ball; plays forward quickly after winning it.',
    params: Object.freeze({ blockHeight: 0.85, pressingIntensity: 0.95, widthInPossession: 0.6, compactness: 0.8, directness: 0.7 }),
  },
  {
    id: 'midBlock',
    name: 'Mid-Block',
    summary: 'Compact shape around halfway; presses only on clear triggers.',
    params: Object.freeze({ blockHeight: 0.45, pressingIntensity: 0.4, widthInPossession: 0.5, compactness: 0.75, directness: 0.5 }),
  },
  {
    id: 'lowBlockCounter',
    name: 'Low Block & Counter',
    summary: 'Deep and narrow without the ball; goes direct into space after winning it.',
    params: Object.freeze({ blockHeight: 0.1, pressingIntensity: 0.2, widthInPossession: 0.45, compactness: 0.9, directness: 0.9 }),
  },
])

export const TEAM_PARAM_KEYS: readonly (keyof TeamParams)[] = [
  'blockHeight',
  'pressingIntensity',
  'widthInPossession',
  'compactness',
  'directness',
]

/** The preset these parameters match exactly, or null once the user has adjusted any slider. */
export function matchingPreset(params: TeamParams): TeamPresetId | null {
  const hit = TEAM_PRESETS.find((p) => TEAM_PARAM_KEYS.every((k) => Math.abs(p.params[k] - params[k]) < 1e-9))
  return hit?.id ?? null
}

export function getTeamPreset(id: TeamPresetId): TeamPreset {
  const p = TEAM_PRESETS.find((x) => x.id === id)
  if (!p) throw new RangeError(`unknown team preset ${id}`)
  return p
}
