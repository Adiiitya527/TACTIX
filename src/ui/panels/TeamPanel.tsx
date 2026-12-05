import { FORMATION_IDS, type TeamSide } from '../../engine'
import { useTacticStore } from '../../state/tacticStore'
import { buttonClass } from '../components/styles'
import { TeamParamsPanel } from './TeamParamsPanel'

interface TeamPanelProps {
  side: TeamSide
}

/** One team's card: kit swatch, attacking direction, formation picker and style (team parameters). */
export function TeamPanel({ side }: TeamPanelProps) {
  const team = useTacticStore((s) => s.teams[side])
  const setFormation = useTacticStore((s) => s.setFormation)
  const resetSlotOverrides = useTacticStore((s) => s.resetSlotOverrides)
  const movedCount = team.slotOverrides.filter((o) => o !== null).length
  const headingId = `team-${side}-heading`

  return (
    <section aria-labelledby={headingId} className="rounded-xl border border-line bg-surface-raised p-4">
      <header className="mb-3 flex items-center gap-3">
        <span
          aria-hidden
          className="size-3.5 rounded-full ring-2 ring-white/10"
          style={{ backgroundColor: team.kit.primary }}
        />
        <h2 id={headingId} className="text-sm font-semibold tracking-wide">
          {team.name}
        </h2>
        <span className="ml-auto text-xs text-muted">
          {side === 'home' ? 'attacks →' : '← attacks'}
        </span>
      </header>

      <fieldset>
        <legend className="mb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-faint">Formation</legend>
        <div className="grid grid-cols-3 gap-1.5">
          {FORMATION_IDS.map((id) => {
            const active = team.formationId === id
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setFormation(side, id)}
                className={[
                  'whitespace-nowrap rounded-md border px-1 py-1.5 font-mono text-xs tabular-nums transition-colors',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                  active
                    ? 'border-accent/60 bg-accent/15 text-ink'
                    : 'border-line bg-surface text-muted hover:border-faint hover:text-ink',
                ].join(' ')}
              >
                {id}
              </button>
            )
          })}
        </div>
      </fieldset>

      <div className="mt-3 flex items-center gap-2">
        <span className="text-[11px] text-faint">
          {movedCount === 0 ? 'All players on preset slots' : `${movedCount} moved`}
        </span>
        <button
          type="button"
          disabled={movedCount === 0}
          onClick={() => resetSlotOverrides(side)}
          className={`${buttonClass} ml-auto`}
        >
          Reset positions
        </button>
      </div>

      <TeamParamsPanel side={side} />
    </section>
  )
}
