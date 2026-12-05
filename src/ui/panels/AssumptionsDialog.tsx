import { useEffect, useMemo, useRef } from 'react'
import { ASSUMPTIONS, configValue, flattenConfig, type Assumption } from '../../engine'
import { useUiStore } from '../../state/uiStore'
import { buttonClass, legendClass } from '../components/styles'

/** Up to 4 significant digits, no trailing zeros. */
function formatValue(v: number): string {
  return Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(4)))
}

/**
 * Model assumptions (PRD §2.6): what the engine assumes, in plain language,
 * with the live values of the numbers behind each statement, so nobody reads a
 * tuned number as a football fact. The full list of constants is underneath.
 */
export function AssumptionsDialog() {
  const open = useUiStore((s) => s.assumptionsOpen)
  const close = () => useUiStore.getState().setAssumptionsOpen(false)
  const closeButton = useRef<HTMLButtonElement>(null)
  const groups = useMemo(() => {
    const m = new Map<string, Assumption[]>()
    for (const a of ASSUMPTIONS) m.set(a.group, [...(m.get(a.group) ?? []), a])
    return [...m.entries()]
  }, [])
  const constants = useMemo(() => flattenConfig(), [])

  useEffect(() => {
    if (open) closeButton.current?.focus()
  }, [open])
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-6 backdrop-blur-sm" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="assumptions-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-full w-full max-w-3xl flex-col rounded-xl border border-line bg-surface shadow-2xl"
      >
        <header className="flex items-start gap-4 border-b border-line px-6 py-4">
          <div>
            <h2 id="assumptions-title" className="text-base font-semibold">
              Model assumptions
            </h2>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted">
              TACTIX is a rule-based model, not a recording of real football. Every number below was chosen by us and tuned by eye;
              none is measured from match data. Decision ids refer to docs/DECISIONS.md in the repository.
            </p>
          </div>
          <button ref={closeButton} type="button" onClick={close} className={`${buttonClass} ml-auto shrink-0`}>
            Close (Esc)
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {groups.map(([group, items]) => (
            <section key={group} className="mb-6">
              <h3 className={`${legendClass} mb-3`}>{group}</h3>
              <ul className="flex flex-col gap-4">
                {items.map((a) => (
                  <li key={a.id} className="rounded-lg border border-line/70 bg-surface-raised px-4 py-3">
                    <div className="flex items-baseline gap-2">
                      <p className="text-sm font-medium text-ink">{a.title}</p>
                      {a.decisions.length > 0 && <span className="ml-auto font-mono text-[10px] text-faint">{a.decisions.join(' · ')}</span>}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{a.text}</p>
                    {a.config.length > 0 && (
                      <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                        {a.config.map((path) => (
                          <div key={path} className="flex gap-1.5 font-mono text-[11px]">
                            <dt className="text-faint">{path}</dt>
                            <dd className="tabular-nums text-ink">{formatValue(configValue(path) ?? Number.NaN)}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <details className="rounded-lg border border-line/70 bg-surface-raised px-4 py-3">
            <summary className="cursor-pointer text-sm text-muted hover:text-ink">All tuned constants ({constants.length})</summary>
            <p className="mt-2 text-[11px] leading-relaxed text-faint">
              Units: metres, seconds, m/s, m/s², radians; positions in a team’s own frame (attacking +x). Comments for each live in
              src/engine/config.ts.
            </p>
            <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-6 gap-y-0.5 font-mono text-[11px]">
              {constants.map(([path, v]) => (
                <div key={path} className="contents">
                  <dt className="text-faint">{path}</dt>
                  <dd className="text-right tabular-nums text-ink">{formatValue(v)}</dd>
                </div>
              ))}
            </dl>
          </details>
        </div>
      </div>
    </div>
  )
}
