import { describe, expect, it } from 'vitest'
import { createTeamTactic } from '../engine'
import { serializeTactic } from './schema'
import { deleteSave, listSaves, putSave, SAVES_KEY, type KeyValueStorage, type SaveEntry } from './storage'

class MemoryStorage implements KeyValueStorage {
  readonly data = new Map<string, string>()
  getItem(k: string) {
    return this.data.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.data.set(k, v)
  }
}

const kit = { primary: '#3b82f6', ink: '#ffffff', goalkeeper: '#e5e7eb', goalkeeperInk: '#111827' }
const tactic = serializeTactic(
  { home: { ...createTeamTactic('Home', '4-3-3'), kit }, away: { ...createTeamTactic('Away', '4-4-2'), kit } },
  '2026-12-04T10:00:00.000Z',
)
const entry = (id: string, name: string, savedAt: string): SaveEntry => ({ id, name, savedAt, tactic })

describe('localStorage saves', () => {
  it('starts empty, then lists saves newest first', () => {
    const s = new MemoryStorage()
    expect(listSaves(s)).toEqual({ entries: [], unreadable: 0 })
    expect(putSave(s, entry('a', 'Positional', '2026-12-01T00:00:00Z')).ok).toBe(true)
    expect(putSave(s, entry('b', 'Low block', '2026-12-03T00:00:00Z')).ok).toBe(true)
    expect(listSaves(s).entries.map((e) => e.name)).toEqual(['Low block', 'Positional'])
  })

  it('uses the tactix: namespace', () => {
    expect(SAVES_KEY.startsWith('tactix:')).toBe(true)
  })

  it('overwrites a save with the same name (case-insensitive)', () => {
    const s = new MemoryStorage()
    putSave(s, entry('a', 'Gegenpress', '2026-12-01T00:00:00Z'))
    putSave(s, entry('b', 'gegenpress', '2026-12-02T00:00:00Z'))
    const { entries } = listSaves(s)
    expect(entries).toHaveLength(1)
    expect(entries[0]?.id).toBe('b')
  })

  it('deletes by id', () => {
    const s = new MemoryStorage()
    putSave(s, entry('a', 'One', '2026-12-01T00:00:00Z'))
    putSave(s, entry('b', 'Two', '2026-12-02T00:00:00Z'))
    deleteSave(s, 'a')
    expect(listSaves(s).entries.map((e) => e.id)).toEqual(['b'])
  })

  it('skips (but keeps) entries whose tactic is invalid', () => {
    const s = new MemoryStorage()
    putSave(s, entry('a', 'Good', '2026-12-01T00:00:00Z'))
    const raw = JSON.parse(s.getItem(SAVES_KEY) ?? '[]') as unknown[]
    raw.push({ id: 'x', name: 'Broken', savedAt: '2026-12-02T00:00:00Z', tactic: { app: 'tactix', schemaVersion: 1 } })
    s.setItem(SAVES_KEY, JSON.stringify(raw))

    const list = listSaves(s)
    expect(list.entries.map((e) => e.id)).toEqual(['a'])
    expect(list.unreadable).toBe(1)
    // Saving another tactic must not delete the unreadable entry.
    putSave(s, entry('b', 'Another', '2026-12-03T00:00:00Z'))
    expect((JSON.parse(s.getItem(SAVES_KEY) ?? '[]') as unknown[]).length).toBe(3)
  })

  it('reports corrupted storage without throwing, and refuses to overwrite it', () => {
    const s = new MemoryStorage()
    s.setItem(SAVES_KEY, '{{{')
    const list = listSaves(s)
    expect(list.entries).toEqual([])
    expect(list.error).toContain('corrupted')
    expect(putSave(s, entry('a', 'New', '2026-12-01T00:00:00Z')).ok).toBe(false)
    expect(s.getItem(SAVES_KEY)).toBe('{{{')
  })

  it('reports storage that throws (quota, blocked) without throwing', () => {
    const throwing: KeyValueStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    }
    const r = putSave(throwing, entry('a', 'X', '2026-12-01T00:00:00Z'))
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining('QuotaExceededError') })
  })
})
