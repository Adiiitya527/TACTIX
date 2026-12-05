import { lazy, Suspense } from 'react'
import { usePlaybackStore } from '../state/playbackStore'
import { useUiStore } from '../state/uiStore'
import { buttonClass } from '../ui/components/styles'
import { InspectorPanel } from '../ui/inspector/InspectorPanel'
import { AssumptionsDialog } from '../ui/panels/AssumptionsDialog'
import { SavedTacticsPanel } from '../ui/panels/SavedTacticsPanel'
import { TeamPanel } from '../ui/panels/TeamPanel'
import { PlaybackBar } from '../ui/timeline/PlaybackBar'
import { SimStatus } from '../ui/timeline/SimStatus'
import { useGlobalHotkeys } from '../ui/useGlobalHotkeys'

// three.js + R3F are most of the bundle: load them in their own chunk so the panels paint first.
const Scene = lazy(() => import('../render/Scene').then((m) => ({ default: m.Scene })))

/** Layout shell: left panel | pitch (+ bottom bar) | right inspector. */
export function App() {
  useGlobalHotkeys()
  const cameraMode = useUiStore((s) => s.cameraMode)
  const playbackMode = usePlaybackStore((s) => s.mode)
  const hint =
    playbackMode === 'simulate'
      ? 'Simulate · the engine plays the ball. Space pauses.'
      : playbackMode === 'scrub'
      ? 'Scrub · drag the ball; choose who has it below. Both teams reposition from the rules.'
      : cameraMode === 'edit'
        ? 'Edit view · click to select, drag to move a base slot'
        : 'Tactical view · click to select · drag to orbit, scroll to zoom, right-drag to pan'

  return (
    <div className="grid h-full grid-cols-[288px_minmax(0,1fr)_300px] grid-rows-[minmax(0,1fr)_52px]">
      <aside aria-label="Tactic" className="row-span-2 flex flex-col gap-4 overflow-y-auto border-r border-line bg-surface p-4 [scrollbar-gutter:stable]">
        <header className="px-1 pb-2 pt-1">
          <h1 className="text-lg font-bold tracking-[0.2em]">
            TACTI<span className="text-accent">X</span>
          </h1>
          <p className="mt-0.5 text-xs text-faint">Explainable tactics simulator</p>
          <button type="button" onClick={() => useUiStore.getState().setAssumptionsOpen(true)} className={`${buttonClass} mt-3`}>
            Model assumptions
          </button>
        </header>
        <TeamPanel side="home" />
        <TeamPanel side="away" />
        <SavedTacticsPanel />
      </aside>

      <main className="relative min-h-0 min-w-0">
        <Suspense fallback={<div className="grid h-full place-items-center text-xs text-faint">Loading pitch…</div>}>
          <Scene />
        </Suspense>
        <div className="pointer-events-none absolute left-3 top-3 rounded-md border border-line/70 bg-canvas/70 px-2.5 py-1.5 text-[11px] text-muted backdrop-blur-sm">
          {hint}
        </div>
        <SimStatus />
      </main>

      <div className="row-span-2">
        <InspectorPanel />
      </div>

      <div className="col-start-2">
        <PlaybackBar />
      </div>
      <AssumptionsDialog />
    </div>
  )
}
