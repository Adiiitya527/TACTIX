import { useId, useRef, useState, type FormEvent } from 'react'
import { parseTacticJson, serializeTactic, tacticToJson, type SavedTactic } from '../../persistence/schema'
import { browserStorage, deleteSave, listSaves, putSave, type SaveList } from '../../persistence/storage'
import { useTacticStore } from '../../state/tacticStore'
import { buttonClass, inputClass, legendClass } from '../components/styles'

type Status = { tone: 'ok' | 'error'; text: string } | null

const NAME_MAX = 48

function readSaves(): SaveList {
  const storage = browserStorage()
  return storage ? listSaves(storage) : { entries: [], unreadable: 0, error: 'This browser blocks local storage.' }
}

function formatDate(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

/** Fail loudly in dev, gracefully in the UI (CLAUDE.md). */
function reportError(context: string, error: string): void {
  if (import.meta.env.DEV) console.error(`[tactix] ${context}: ${error}`)
}

/** Named saves in localStorage, plus JSON export/import (D-025). */
export function SavedTacticsPanel() {
  const [saves, setSaves] = useState<SaveList>(readSaves)
  const [name, setName] = useState('')
  const [status, setStatus] = useState<Status>(null)
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const nameId = useId()

  const trimmed = name.trim()
  const existing = saves.entries.find((e) => e.name.toLowerCase() === trimmed.toLowerCase())

  const currentTactic = (): SavedTactic => serializeTactic(useTacticStore.getState().teams, new Date().toISOString())

  const load = (tactic: SavedTactic, label: string) => {
    useTacticStore.getState().loadTeams(tactic.teams)
    setStatus({ tone: 'ok', text: `Loaded ${label}.` })
  }

  const onSave = (e: FormEvent) => {
    e.preventDefault()
    const storage = browserStorage()
    if (!trimmed || !storage) return
    const tactic = currentTactic()
    const r = putSave(storage, { id: crypto.randomUUID(), name: trimmed, savedAt: tactic.savedAt, tactic })
    if (r.ok) {
      setStatus({ tone: 'ok', text: `${existing ? 'Replaced' : 'Saved'} “${trimmed}”.` })
      setName('')
    } else {
      reportError('save', r.error)
      setStatus({ tone: 'error', text: r.error })
    }
    setSaves(readSaves())
  }

  const onDelete = (id: string) => {
    if (pendingDelete !== id) {
      setPendingDelete(id)
      return
    }
    const storage = browserStorage()
    if (!storage) return
    const r = deleteSave(storage, id)
    if (!r.ok) {
      reportError('delete', r.error)
      setStatus({ tone: 'error', text: r.error })
    }
    setPendingDelete(null)
    setSaves(readSaves())
  }

  const onExport = () => {
    const tactic = currentTactic()
    const { home, away } = tactic.teams
    const blob = new Blob([tacticToJson(tactic)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tactix-${home.formationId}-vs-${away.formationId}-${tactic.savedAt.slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setStatus({ tone: 'ok', text: 'Exported JSON.' })
  }

  const onImport = async (file: File | undefined) => {
    if (!file) return
    const text = await file.text()
    const r = parseTacticJson(text)
    if (r.ok) load(r.value, file.name)
    else {
      reportError(`import ${file.name}`, r.error)
      setStatus({ tone: 'error', text: r.error })
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <section aria-labelledby={`${nameId}-heading`} className="rounded-xl border border-line bg-surface-raised p-4">
      <h2 id={`${nameId}-heading`} className="mb-3 text-sm font-semibold tracking-wide">
        Saved tactics
      </h2>

      <form onSubmit={onSave} className="flex gap-1.5">
        <label htmlFor={nameId} className="sr-only">
          Save name
        </label>
        <input
          id={nameId}
          value={name}
          maxLength={NAME_MAX}
          placeholder="Name this setup"
          onChange={(e) => setName(e.target.value)}
          className={`${inputClass} py-1 text-xs`}
        />
        <button type="submit" disabled={!trimmed || !!saves.error} className={buttonClass}>
          {existing ? 'Replace' : 'Save'}
        </button>
      </form>

      {saves.error && <p className="mt-2 text-[11px] text-red-300">{saves.error}</p>}
      {saves.unreadable > 0 && (
        <p className="mt-2 text-[11px] text-amber-300">
          {saves.unreadable} saved {saves.unreadable === 1 ? 'entry' : 'entries'} could not be read and{' '}
          {saves.unreadable === 1 ? 'is' : 'are'} hidden.
        </p>
      )}

      {saves.entries.length > 0 && (
        <ul className="mt-3 flex flex-col divide-y divide-line rounded-md border border-line">
          {saves.entries.map((e) => (
            <li key={e.id} className="flex items-center gap-2 px-2.5 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs text-ink">{e.name}</p>
                <p className="text-[10px] text-faint">
                  {e.tactic.teams.home.formationId} v {e.tactic.teams.away.formationId} · {formatDate(e.savedAt)}
                </p>
              </div>
              <button type="button" onClick={() => load(e.tactic, `“${e.name}”`)} className={buttonClass}>
                Load
              </button>
              <button
                type="button"
                onClick={() => onDelete(e.id)}
                onBlur={() => setPendingDelete(null)}
                className={`${buttonClass} ${pendingDelete === e.id ? 'border-red-400/60 text-red-300' : ''}`}
                aria-label={pendingDelete === e.id ? `Confirm delete ${e.name}` : `Delete ${e.name}`}
              >
                {pendingDelete === e.id ? 'Sure?' : '✕'}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex items-center gap-1.5">
        <span className={`${legendClass} mr-auto`}>JSON file</span>
        <button type="button" onClick={onExport} className={buttonClass}>
          Export
        </button>
        <button type="button" onClick={() => fileRef.current?.click()} className={buttonClass}>
          Import
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => void onImport(e.target.files?.[0])}
        />
      </div>

      <p
        aria-live="polite"
        className={`mt-2 whitespace-pre-wrap text-[11px] leading-relaxed ${status?.tone === 'error' ? 'text-red-300' : 'text-muted'}`}
      >
        {status?.text}
      </p>
    </section>
  )
}
