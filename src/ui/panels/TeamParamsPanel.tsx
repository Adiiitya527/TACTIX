import { useId } from 'react'
import { matchingPreset, TEAM_PARAM_KEYS, TEAM_PRESETS, type TeamParams, type TeamSide } from '../../engine'
import { useTacticStore } from '../../state/tacticStore'
import { Slider } from '../components/Slider'
import { legendClass } from '../components/styles'

const PARAM_UI: Readonly<Record<keyof TeamParams, { label: string; hint: string }>> = {
  blockHeight: { label: 'Block height', hint: '0 = deep low block, 100 = high line' },
  pressingIntensity: { label: 'Pressing', hint: '0 = only contain the ball, 100 = press on every trigger with many players' },
  widthInPossession: { label: 'Width (ball)', hint: 'How wide the team stretches with the ball' },
  compactness: { label: 'Compactness', hint: 'How tightly the team closes distances without the ball' },
  directness: { label: 'Directness', hint: '0 = patient possession, 100 = forward passes and risk' },
}

/**
 * The five team parameters (PRD §2.4) and the named presets. Changes apply
 * live in scrub and simulate mode. A preset stays highlighted until a slider
 * moves away from it.
 */
export function TeamParamsPanel({ side }: { side: TeamSide }) {
  const params = useTacticStore((s) => s.teams[side].params)
  const setParams = useTacticStore((s) => s.setParams)
  const applyTeamPreset = useTacticStore((s) => s.applyTeamPreset)
  const baseId = useId()
  const active = matchingPreset(params)

  return (
    // min-w-0: a fieldset defaults to min-content width, which let the range inputs push the panel wider.
    <fieldset className="mt-4 flex min-w-0 flex-col gap-2">
      <legend className={`${legendClass} mb-2`}>Style</legend>
      <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Style presets">
        {TEAM_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            title={p.summary}
            aria-pressed={active === p.id}
            onClick={() => applyTeamPreset(side, p.id)}
            className={[
              'rounded-md border px-1.5 py-1.5 text-[11px] leading-tight transition-colors',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
              active === p.id ? 'border-accent/60 bg-accent/15 text-ink' : 'border-line bg-surface text-muted hover:border-faint hover:text-ink',
            ].join(' ')}
          >
            {p.name}
          </button>
        ))}
      </div>
      <p className="text-[11px] leading-relaxed text-faint">
        {active ? TEAM_PRESETS.find((p) => p.id === active)?.summary : 'Custom mix. Presets are our reading of each style, not data.'}
      </p>
      {TEAM_PARAM_KEYS.map((k) => (
        <Slider
          key={k}
          id={`${baseId}-${k}`}
          label={PARAM_UI[k].label}
          hint={PARAM_UI[k].hint}
          layout="stacked"
          value={params[k]}
          onChange={(v) => setParams(side, { [k]: v })}
        />
      ))}
    </fieldset>
  )
}
