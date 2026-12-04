import { z } from 'zod'
import { parseSavedTactic, type ParseResult, type SavedTactic } from './schema'

/** The subset of the Web Storage API we use; injectable so tests run in Node. */
export interface KeyValueStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

/** All localStorage keys are namespaced under `tactix:` (ARCHITECTURE.md §7). */
export const SAVES_KEY = 'tactix:saves'

export interface SaveEntry {
  readonly id: string
  readonly name: string
  readonly savedAt: string
  readonly tactic: SavedTactic
}

export interface SaveList {
  readonly entries: SaveEntry[]
  /** Entries present in storage that failed validation. They are kept, not deleted. */
  readonly unreadable: number
  /** Set when the storage itself could not be read or parsed. */
  readonly error?: string
}

/** Envelope only; each tactic is validated separately so one bad entry can't hide the rest. */
const envelopeSchema = z.array(z.object({ id: z.string().min(1), name: z.string().min(1).max(48), savedAt: z.string(), tactic: z.unknown() }))
type RawEntry = z.infer<typeof envelopeSchema>[number]

function readRaw(storage: KeyValueStorage): ParseResult<RawEntry[]> {
  let text: string | null
  try {
    text = storage.getItem(SAVES_KEY)
  } catch (e) {
    return { ok: false, error: `Saved tactics are unavailable (${errorMessage(e)}).` }
  }
  if (text === null) return { ok: true, value: [] }
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, error: 'Saved tactics in this browser are corrupted (invalid JSON).' }
  }
  const parsed = envelopeSchema.safeParse(data)
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, error: 'Saved tactics in this browser are corrupted.' }
}

function writeRaw(storage: KeyValueStorage, entries: readonly RawEntry[]): ParseResult<null> {
  try {
    storage.setItem(SAVES_KEY, JSON.stringify(entries))
    return { ok: true, value: null }
  } catch (e) {
    return { ok: false, error: `Could not save (${errorMessage(e)}).` }
  }
}

export function listSaves(storage: KeyValueStorage): SaveList {
  const raw = readRaw(storage)
  if (!raw.ok) return { entries: [], unreadable: 0, error: raw.error }
  const entries: SaveEntry[] = []
  let unreadable = 0
  for (const r of raw.value) {
    const t = parseSavedTactic(r.tactic)
    if (t.ok) entries.push({ id: r.id, name: r.name, savedAt: r.savedAt, tactic: t.value })
    else unreadable++
  }
  // Newest first.
  entries.sort((a, b) => b.savedAt.localeCompare(a.savedAt))
  return { entries, unreadable }
}

/** Adds a save, replacing any existing save with the same name (case-insensitive). */
export function putSave(storage: KeyValueStorage, entry: SaveEntry): ParseResult<null> {
  const raw = readRaw(storage)
  // Refuse to overwrite storage we couldn't read: that would destroy the user's data.
  if (!raw.ok) return raw
  const others = raw.value.filter((r) => r.name.toLowerCase() !== entry.name.toLowerCase())
  return writeRaw(storage, [...others, entry])
}

export function deleteSave(storage: KeyValueStorage, id: string): ParseResult<null> {
  const raw = readRaw(storage)
  if (!raw.ok) return raw
  return writeRaw(
    storage,
    raw.value.filter((r) => r.id !== id),
  )
}

/** The browser's localStorage, or undefined if it is blocked (e.g. some privacy modes). */
export function browserStorage(): KeyValueStorage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage
  } catch {
    return undefined
  }
}

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}
