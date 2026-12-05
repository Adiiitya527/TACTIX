import { useId, useState, type ReactNode } from 'react'
import {
  duplicateNumberSlots,
  getFormation,
  playerRef,
  ROLES,
  slotPosition,
  type RoleId,
} from '../../engine'
import { useTacticStore } from '../../state/tacticStore'
import { Slider } from '../components/Slider'
import { buttonClass, inputClass, legendClass } from '../components/styles'
import { WhyBreakdown } from './WhyBreakdown'

const OUTFIELD_ROLES = (Object.keys(ROLES) as RoleId[]).filter((r) => r !== 'goalkeeper')

interface PlayerInspectorProps {
  playerId: number
}

/**
 * Edits one player's setup. Re-mounted per player (keyed by id in the parent),
 * so local drafts never leak between players.
 */
export function PlayerInspector({ playerId }: PlayerInspectorProps) {
  const { side, slotIndex } = playerRef(playerId)
  const team = useTacticStore((s) => s.teams[side])
  const updatePlayer = useTacticStore((s) => s.updatePlayer)
  const setSlotOverride = useTacticStore((s) => s.setSlotOverride)

  const player = team.players[slotIndex]
  const slot = getFormation(team.formationId).slots[slotIndex]
  const [numberDraft, setNumberDraft] = useState(() => String(player?.number ?? ''))
  const ids = { name: useId(), number: useId(), role: useId(), pace: useId(), passing: useId() }
  if (!player || !slot) return null

  const isGoalkeeperSlot = slot.role === 'goalkeeper'
  const pos = slotPosition(team, slotIndex)
  const moved = team.slotOverrides[slotIndex] != null
  const duplicate = duplicateNumberSlots(team).has(slotIndex)

  const parsedNumber = Number(numberDraft)
  const numberValid = /^\d{1,2}$/.test(numberDraft) && parsedNumber >= 1 && parsedNumber <= 99
  const onNumberChange = (v: string) => {
    setNumberDraft(v)
    const n = Number(v)
    if (/^\d{1,2}$/.test(v) && n >= 1 && n <= 99) updatePlayer(side, slotIndex, { number: n })
  }

  const kitColour = isGoalkeeperSlot ? team.kit.goalkeeper : team.kit.primary

  return (
    <div className="flex flex-col gap-5 px-5 py-4">
      <header className="flex items-center gap-3">
        <span
          aria-hidden
          className="grid size-10 place-items-center rounded-full font-mono text-sm font-bold ring-2 ring-white/10"
          style={{ backgroundColor: kitColour, color: isGoalkeeperSlot ? team.kit.goalkeeperInk : team.kit.ink }}
        >
          {player.number}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{player.name || 'Unnamed player'}</p>
          <p className="text-xs text-muted">
            {team.name} · {slot.label} · {team.formationId}
          </p>
        </div>
      </header>

      <WhyBreakdown playerId={playerId} />

      <Field label="Name" htmlFor={ids.name}>
        <input
          id={ids.name}
          type="text"
          value={player.name}
          maxLength={32}
          placeholder="Unnamed"
          onChange={(e) => updatePlayer(side, slotIndex, { name: e.target.value })}
          className={inputClass}
        />
      </Field>

      <Field
        label="Number"
        htmlFor={ids.number}
        message={
          !numberValid
            ? { tone: 'error', text: 'Use a whole number from 1 to 99.' }
            : duplicate
              ? { tone: 'warn', text: `#${player.number} is used by another ${team.name} player.` }
              : undefined
        }
      >
        <input
          id={ids.number}
          type="text"
          inputMode="numeric"
          value={numberDraft}
          aria-invalid={!numberValid}
          onChange={(e) => onNumberChange(e.target.value.trim())}
          onBlur={() => setNumberDraft(String(player.number))}
          className={`${inputClass} w-20 font-mono tabular-nums`}
        />
      </Field>

      <Field
        label="Role"
        htmlFor={ids.role}
        message={{
          tone: 'note',
          text: isGoalkeeperSlot
            ? 'Slot 1 is always the goalkeeper.'
            : ROLES[player.role].description,
        }}
      >
        <select
          id={ids.role}
          value={player.role}
          disabled={isGoalkeeperSlot}
          onChange={(e) => updatePlayer(side, slotIndex, { role: e.target.value as RoleId })}
          className={`${inputClass} disabled:cursor-not-allowed disabled:opacity-60`}
        >
          {(isGoalkeeperSlot ? (['goalkeeper'] as RoleId[]) : OUTFIELD_ROLES).map((r) => (
            <option key={r} value={r}>
              {ROLES[r].label}
              {r === slot.role ? ' (default)' : ''}
            </option>
          ))}
        </select>
      </Field>

      <fieldset className="flex flex-col gap-3">
        <legend className={legendClass}>Attributes</legend>
        <Slider
          id={ids.pace}
          label="Pace"
          value={player.attributes.pace}
          onChange={(pace) => updatePlayer(side, slotIndex, { attributes: { ...player.attributes, pace } })}
        />
        <Slider
          id={ids.passing}
          label="Passing"
          value={player.attributes.passing}
          onChange={(passing) => updatePlayer(side, slotIndex, { attributes: { ...player.attributes, passing } })}
        />
        <p className="text-[11px] leading-relaxed text-faint">
          Pace sets top speed and acceleration (movement, chasing, interceptions). Passing sets how firm his passes are and how reliably he picks the best option.
        </p>
      </fieldset>

      <section className="flex flex-col gap-2">
        <h3 className={legendClass}>Base position (team frame)</h3>
        <div className="flex items-center gap-2">
          <p className="font-mono text-xs tabular-nums text-muted">
            x {pos.x.toFixed(1)} m · y {pos.y.toFixed(1)} m
          </p>
          {moved && (
            <span className="rounded border border-accent/40 bg-accent/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-accent">
              Moved
            </span>
          )}
        </div>
        <button
          type="button"
          disabled={!moved}
          onClick={() => setSlotOverride(side, slotIndex, null)}
          className={`${buttonClass} self-start`}
        >
          Reset to {team.formationId} slot
        </button>
        <p className="text-[11px] leading-relaxed text-faint">
          Drag the player in the Edit view to move his base slot. x is toward the opponent's goal, y toward his
          team's left touchline.
        </p>
      </section>
    </div>
  )
}


interface FieldProps {
  label: string
  htmlFor: string
  message?: { tone: 'error' | 'warn' | 'note'; text: string } | undefined
  children: ReactNode
}

function Field({ label, htmlFor, message, children }: FieldProps) {
  const toneClass = { error: 'text-red-300', warn: 'text-amber-300', note: 'text-faint' }
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className={legendClass}>
        {label}
      </label>
      {children}
      {message && (
        <p role={message.tone === 'error' ? 'alert' : undefined} className={`text-[11px] leading-relaxed ${toneClass[message.tone]}`}>
          {message.text}
        </p>
      )}
    </div>
  )
}
