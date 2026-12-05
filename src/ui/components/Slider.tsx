interface SliderProps {
  id: string
  label: string
  /** 0–1 in the model; shown as 0–100. */
  value: number
  onChange: (value: number) => void
  /** Tooltip / accessible description, e.g. what 0 and 100 mean. */
  hint?: string
  /** inline: label | slider | value on one row (inspector). stacked: label and value above a full-width slider (narrow panels). */
  layout?: 'inline' | 'stacked'
}

/** A 0–1 parameter as a 0–100 range input with its value. */
export function Slider({ id, label, value, onChange, hint, layout = 'inline' }: SliderProps) {
  const shown = Math.round(value * 100)
  const input = (
    <input
      id={id}
      type="range"
      min={0}
      max={100}
      step={1}
      value={shown}
      aria-description={hint}
      onChange={(e) => onChange(Number(e.target.value) / 100)}
      className="w-full min-w-0 accent-[var(--color-accent)]"
    />
  )
  const valueText = <span className="text-right font-mono text-xs tabular-nums text-ink">{shown}</span>
  if (layout === 'stacked') {
    return (
      <div className="flex flex-col gap-0.5" title={hint}>
        <div className="flex items-baseline justify-between">
          <label htmlFor={id} className="text-xs text-muted">
            {label}
          </label>
          {valueText}
        </div>
        {input}
      </div>
    )
  }
  return (
    <div className="grid grid-cols-[64px_1fr_32px] items-center gap-3" title={hint}>
      <label htmlFor={id} className="text-xs text-muted">
        {label}
      </label>
      {input}
      {valueText}
    </div>
  )
}
