import { useSyncExternalStore } from 'react'
import type { Phase, TeamSide } from '../../engine'
import { getPhase, resetSim, subscribePhase } from '../../render/sim/simHost'
import { usePlaybackStore, type PlaybackMode } from '../../state/playbackStore'
import { useTacticStore } from '../../state/tacticStore'
import { useUiStore, type CameraMode, type OverlayId } from '../../state/uiStore'
import { buttonClass } from '../components/styles'

const PHASE_LABEL: Record<Phase, string> = {
  buildUp: 'Build-up',
  progression: 'Progression',
  finalThird: 'Final third',
  press: 'Press',
  midBlock: 'Mid-block',
  lowBlock: 'Low block',
  transitionDefence: 'Def. transition',
  transitionAttack: 'Att. transition',
}

interface Option<T extends string> {
  readonly value: T
  readonly label: string
}

interface SegmentedProps<T extends string> {
  readonly label: string
  readonly options: readonly Option<T>[]
  readonly value: T
  readonly onChange: (v: T) => void
  readonly disabled?: boolean
}

/** Small radio-group of buttons. */
function Segmented<T extends string>({ label, options, value, onChange, disabled = false }: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className={['flex rounded-lg border border-line bg-canvas p-0.5', disabled ? 'opacity-40' : ''].join(' ')}>
      {options.map((o) => {
        const active = value === o.value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={[
              'whitespace-nowrap rounded-md px-2.5 py-1 text-xs transition-colors disabled:cursor-not-allowed',
              'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent',
              active ? 'bg-surface-raised text-ink shadow-sm' : 'text-muted hover:text-ink',
            ].join(' ')}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

const MODE_OPTIONS: readonly Option<PlaybackMode>[] = [
  { value: 'edit', label: 'Edit' },
  { value: 'scrub', label: 'Scrub' },
]
const POSSESSION_OPTIONS: readonly Option<TeamSide>[] = [
  { value: 'home', label: 'Home' },
  { value: 'away', label: 'Away' },
]
const CAMERA_OPTIONS: readonly Option<CameraMode>[] = [
  { value: 'edit', label: 'Edit' },
  { value: 'tactical', label: 'Tactical' },
]
const OVERLAYS: readonly Option<OverlayId>[] = [
  { value: 'lines', label: 'Lines' },
  { value: 'hull', label: 'Hull' },
]

/**
 * Bottom bar: mode (edit / scrub), possession while scrubbing (D-029), the
 * live phase per team, overlay toggles and the camera switch.
 * Play / step / speed arrive with the ball in M4.
 */
export function PlaybackBar() {
  const mode = usePlaybackStore((s) => s.mode)
  const setMode = usePlaybackStore((s) => s.setMode)
  const possession = usePlaybackStore((s) => s.possession)
  const setPossession = usePlaybackStore((s) => s.setPossession)
  const cameraMode = useUiStore((s) => s.cameraMode)
  const setCameraMode = useUiStore((s) => s.setCameraMode)
  const overlays = useUiStore((s) => s.overlays)
  const toggleOverlay = useUiStore((s) => s.toggleOverlay)
  const phase = useSyncExternalStore(subscribePhase, getPhase)

  const scrubbing = mode === 'scrub'
  const reset = () => {
    const { home, away } = useTacticStore.getState().teams
    resetSim(home, away)
  }

  return (
    <div className="flex h-full items-center gap-3 overflow-x-auto border-t border-line bg-surface px-4">
      <Segmented label="Mode" options={MODE_OPTIONS} value={mode} onChange={setMode} />
      <div className="flex items-center gap-1.5">
        <span className="text-xs text-faint">Ball</span>
        <Segmented label="Possession" options={POSSESSION_OPTIONS} value={possession} onChange={setPossession} disabled={!scrubbing} />
      </div>
      <button type="button" className={buttonClass} disabled={!scrubbing} onClick={reset} title="Players back to their slots, ball to the centre spot">
        Reset
      </button>

      <div className="min-w-[180px] text-xs" aria-live="polite">
        {phase ? (
          <span className="text-muted">
            <span className="text-faint">Home</span> {PHASE_LABEL[phase.home]} <span className="text-faint">· Away</span> {PHASE_LABEL[phase.away]}
          </span>
        ) : (
          <span className="text-faint">Phase shown while scrubbing</span>
        )}
      </div>

      <div className="ml-auto flex items-center gap-3">
        <div className="flex items-center gap-1" role="group" aria-label="Overlays">
          {OVERLAYS.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={overlays[o.value]}
              onClick={() => toggleOverlay(o.value)}
              className={[buttonClass, overlays[o.value] ? 'border-accent/60 text-ink' : ''].join(' ')}
            >
              {o.label}
            </button>
          ))}
        </div>
        <span className="whitespace-nowrap text-xs text-faint">
          Camera <kbd className="rounded border border-line bg-surface-raised px-1.5 py-0.5 font-mono text-[10px] text-muted">C</kbd>
        </span>
        <Segmented label="Camera" options={CAMERA_OPTIONS} value={cameraMode} onChange={setCameraMode} />
      </div>
    </div>
  )
}
