import { useUiStore, type CameraMode } from '../../state/uiStore'

const CAMERA_OPTIONS: readonly { mode: CameraMode; label: string }[] = [
  { mode: 'edit', label: 'Edit' },
  { mode: 'tactical', label: 'Tactical' },
]

/** Bottom bar: playback placeholder (M3–M4) and the camera switch. */
export function PlaybackBar() {
  const cameraMode = useUiStore((s) => s.cameraMode)
  const setCameraMode = useUiStore((s) => s.setCameraMode)

  return (
    <div className="flex h-full items-center gap-4 border-t border-line bg-surface px-4">
      <div className="flex items-center gap-1.5" aria-label="Playback (not available yet)">
        {['Play', 'Step'].map((label) => (
          <button
            key={label}
            type="button"
            disabled
            className="cursor-not-allowed rounded-md border border-line px-3 py-1.5 text-xs text-faint"
          >
            {label}
          </button>
        ))}
        <span className="ml-2 text-xs text-faint">Simulation arrives in a later milestone</span>
      </div>

      <div className="ml-auto flex items-center gap-3">
        <span className="text-xs text-faint">
          Camera <kbd className="rounded border border-line bg-surface-raised px-1.5 py-0.5 font-mono text-[10px] text-muted">C</kbd>
        </span>
        <div role="radiogroup" aria-label="Camera" className="flex rounded-lg border border-line bg-canvas p-0.5">
          {CAMERA_OPTIONS.map(({ mode, label }) => {
            const active = cameraMode === mode
            return (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setCameraMode(mode)}
                className={[
                  'rounded-md px-3 py-1 text-xs transition-colors',
                  'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent',
                  active ? 'bg-surface-raised text-ink shadow-sm' : 'text-muted hover:text-ink',
                ].join(' ')}
              >
                {label}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
