import { useSyncExternalStore } from 'react'
import { whyChain } from '../../engine'
import { WHY_COLORS, WHY_SOURCE_LABEL } from '../../render/overlays/whyColors'
import { getWhy, subscribeWhy } from '../../render/sim/simHost'
import { usePlaybackStore } from '../../state/playbackStore'
import { PHASE_LABEL } from '../timeline/eventText'
import { legendClass } from '../components/styles'

/**
 * "Why is he here?" (PRD §2.6): the selected player's target broken into the
 * labelled contributions the engine produced, in pipeline order, with the
 * same colours as the arrows on the pitch. Updates a few times per second
 * (simHost.publishWhy), never per frame.
 */
export function WhyBreakdown({ playerId }: { playerId: number }) {
  const why = useSyncExternalStore(subscribeWhy, getWhy)
  const mode = usePlaybackStore((s) => s.mode)

  if (mode === 'edit' || !why || why.playerId !== playerId) {
    return (
      <section className="flex flex-col gap-2">
        <h3 className={legendClass}>Why here?</h3>
        <p className="text-[11px] leading-relaxed text-faint">
          In the Edit view he stands on his base slot. Switch to Scrub or Simulate to see how the rules move him, with arrows on the pitch.
        </p>
      </section>
    )
  }

  const chain = whyChain(why.target)
  const offset = Math.hypot(chain.target.x - chain.origin.x, chain.target.y - chain.origin.y)
  return (
    <section className="flex flex-col gap-2" aria-live="off">
      <div className="flex items-baseline gap-2">
        <h3 className={legendClass}>Why here?</h3>
        <span className="ml-auto text-[11px] text-faint">{PHASE_LABEL[why.phase]}</span>
      </div>
      <ol className="flex flex-col gap-1.5">
        <Row color={WHY_COLORS.slot} kind={WHY_SOURCE_LABEL.slot} label={why.target.contributions[0]?.label ?? 'Base slot'} />
        {chain.steps.map((s, i) => (
          <Row key={i} color={WHY_COLORS[s.source]} kind={WHY_SOURCE_LABEL[s.source]} label={s.label} metres={s.length} />
        ))}
      </ol>
      <p className="text-[11px] leading-relaxed text-faint">
        Target is {offset.toFixed(1)} m from his base slot. Each step is a rule in the engine; tuned numbers behind them are listed under Model assumptions.
      </p>
    </section>
  )
}

function Row({ color, kind, label, metres }: { color: string; kind: string; label: string; metres?: number }) {
  return (
    <li className="grid grid-cols-[10px_1fr_auto] items-start gap-2">
      <span aria-hidden className="mt-1 size-2.5 rounded-sm" style={{ backgroundColor: color }} />
      <span className="text-xs leading-snug">
        <span className="text-faint">{kind} · </span>
        <span className="text-ink">{label}</span>
      </span>
      {metres !== undefined && <span className="font-mono text-[11px] tabular-nums text-muted">{metres.toFixed(1)} m</span>}
    </li>
  )
}
