import { useId, useState } from 'react'
import type { TeamSide } from '../../engine'
import { resetSim, stepSim } from '../../render/sim/simHost'
import { SPEEDS, usePlaybackStore, type PlaybackMode, type Speed } from '../../state/playbackStore'
import { useUiStore, type CameraMode, type OverlayId } from '../../state/uiStore'
import { buttonClass } from '../components/styles'

interface Option<T extends string> {
  readonly value: T
  readonly label: string
}

interface SegmentedProps<T extends string> {
  readonly label: string
  readonly options: readonly Option<T>[]
  readonly value: T
  readonly onChange: (v: T) => void
}

/** Small radio-group of buttons. */
function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-lg border border-line bg-canvas p-0.5">
      {options.map((o) => {
        const active = value === o.value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={[
              'whitespace-nowrap rounded-md px-2.5 py-1 text-xs transition-colors',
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
  { value: 'simulate', label: 'Simulate' },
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
  { value: 'voronoi', label: 'Space' },
  { value: 'passes', label: 'Passes' },
  { value: 'press', label: 'Pressing' },
]

const OVERLAY_HINT: Record<OverlayId, string> = {
  lines: "Defensive and midfield lines of each team",
  hull: "Convex hull of each team’s outfield players",
  voronoi: "Space control: the part of the pitch nearest to each player (distance only)",
  passes: "The carrier’s passing options, coloured by estimated success p",
  press: "Who presses whom: red on the ball, amber blocking passing lanes",
}

/** Seed field: edits are committed on Enter or blur, so typing doesn't restart the match per keystroke. */
function SeedInput() {
  const seed = usePlaybackStore((s) => s.seed)
  const setSeed = usePlaybackStore((s) => s.setSeed)
  const [draft, setDraft] = useState<string | null>(null)
  const id = useId()
  const commit = () => {
    if (draft === null) return
    const n = Number(draft)
    if (Number.isInteger(n) && n >= 0 && n <= 0xffffffff) setSeed(n)
    setDraft(null)
  }
  return (
    <label htmlFor={id} className="flex items-center gap-1.5 text-xs text-faint">
      Seed
      <input
        id={id}
        inputMode="numeric"
        value={draft ?? String(seed)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit()
          if (e.key === 'Escape') setDraft(null)
        }}
        title="Same seed and same tactic always give the same match. Enter to apply."
        className="w-16 rounded-md border border-line bg-canvas px-2 py-1 font-mono text-xs text-ink focus-visible:border-accent/60 focus-visible:outline-none"
      />
    </label>
  )
}

/**
 * Bottom bar: mode (edit / scrub / simulate); in scrub, the possession
 * toggle (D-029); in simulate, play/pause, single step, speed and seed;
 * reset; overlay toggles; camera switch. Live status sits on the canvas (SimStatus).
 */
export function PlaybackBar() {
  const mode = usePlaybackStore((s) => s.mode)
  const setMode = usePlaybackStore((s) => s.setMode)
  const possession = usePlaybackStore((s) => s.possession)
  const setPossession = usePlaybackStore((s) => s.setPossession)
  const playing = usePlaybackStore((s) => s.playing)
  const togglePlaying = usePlaybackStore((s) => s.togglePlaying)
  const speed = usePlaybackStore((s) => s.speed)
  const setSpeed = usePlaybackStore((s) => s.setSpeed)
  const cameraMode = useUiStore((s) => s.cameraMode)
  const setCameraMode = useUiStore((s) => s.setCameraMode)
  const overlays = useUiStore((s) => s.overlays)
  const toggleOverlay = useUiStore((s) => s.toggleOverlay)

  return (
    <div className="flex h-full items-center gap-3 overflow-x-auto border-t border-line bg-surface px-4">
      <Segmented label="Mode" options={MODE_OPTIONS} value={mode} onChange={setMode} />

      {mode === 'scrub' && (
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-faint">Ball</span>
          <Segmented label="Possession" options={POSSESSION_OPTIONS} value={possession} onChange={setPossession} />
        </div>
      )}

      {mode === 'simulate' && (
        <div className="flex items-center gap-1.5">
          <button type="button" className={[buttonClass, 'w-16'].join(' ')} onClick={togglePlaying} aria-pressed={playing} title="Play / pause (Space)">
            {playing ? 'Pause' : 'Play'}
          </button>
          <button type="button" className={buttonClass} disabled={playing} onClick={stepSim} title="Advance one tick (1/20 s)">
            Step
          </button>
          <select
            aria-label="Speed"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value) as Speed)}
            className="rounded-md border border-line bg-canvas px-1.5 py-1 text-xs text-ink focus-visible:outline-2 focus-visible:outline-accent"
          >
            {SPEEDS.map((v) => (
              <option key={v} value={v}>
                {v}×
              </option>
            ))}
          </select>
          <SeedInput />
        </div>
      )}

      {mode !== 'edit' && (
        <button
          type="button"
          className={buttonClass}
          onClick={resetSim}
          title={mode === 'simulate' ? 'Restart the match from kick-off with this seed' : 'Players back to their slots, ball to the centre spot'}
        >
          Reset
        </button>
      )}

      <div className="ml-auto flex items-center gap-3">
        <div className="flex items-center gap-1" role="group" aria-label="Overlays">
          {OVERLAYS.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={overlays[o.value]}
              onClick={() => toggleOverlay(o.value)}
              title={OVERLAY_HINT[o.value]}
              className={[buttonClass, overlays[o.value] ? 'border-accent/70! bg-accent/15! text-ink!' : ''].join(' ')}
            >
              {o.label}
            </button>
          ))}
        </div>
        <Segmented label="Camera (C)" options={CAMERA_OPTIONS} value={cameraMode} onChange={setCameraMode} />
      </div>
    </div>
  )
}
