import { useSyncExternalStore } from 'react'
import { CONFIG } from '../../engine'
import { getStatus, subscribeStatus } from '../../render/sim/simHost'
import { usePlaybackStore } from '../../state/playbackStore'
import { useTacticStore } from '../../state/tacticStore'
import { clockText, describeEvent, describePress, PHASE_LABEL } from './eventText'

/**
 * Canvas pill with the live sim status: clock, each team's phase, who has the
 * ball, the running press (M5) and the last ball event. Updates a few times per second at most
 * (simHost.publishStatus), never per frame.
 */
export function SimStatus() {
  const status = useSyncExternalStore(subscribeStatus, getStatus)
  const mode = usePlaybackStore((s) => s.mode)
  const teams = useTacticStore((s) => s.teams)
  if (!status || mode === 'edit') return null

  const kit = (side: 'home' | 'away') => teams[side].kit.primary
  return (
    <div
      className="pointer-events-none absolute right-3 top-3 flex max-w-[460px] flex-col items-end gap-1 rounded-md border border-line/70 bg-canvas/75 px-3 py-2 text-[11px] text-muted backdrop-blur-sm"
      aria-live="polite"
    >
      <div className="flex items-center gap-2">
        {mode === 'simulate' && <span className="font-mono text-ink">{clockText(status.tick, CONFIG.tickHz)}</span>}
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-2 rounded-full" style={{ background: kit(status.possession) }} aria-hidden />
          <span className="text-ink">{status.possession === 'home' ? 'Home' : 'Away'} ball</span>
        </span>
        <span className="text-faint">·</span>
        <span>
          <span className="text-faint">Home</span> {PHASE_LABEL[status.phase.home]} <span className="text-faint">· Away</span>{' '}
          {PHASE_LABEL[status.phase.away]}
        </span>
      </div>
      {mode === 'simulate' && status.press && (
        <div className="flex items-center gap-1.5">
          <span className="inline-block size-2 rounded-full" style={{ background: kit(status.press.side) }} aria-hidden />
          <span>{describePress(status.press)}</span>
        </div>
      )}
      {status.homeSpace !== null && (
        <div>
          <span className="text-faint">Space control</span> Home {status.homeSpace} % · Away {100 - status.homeSpace} %
        </div>
      )}
      {mode === 'simulate' && status.lastEvent && <div className="text-ink">{describeEvent(status.lastEvent, teams)}</div>}
    </div>
  )
}
