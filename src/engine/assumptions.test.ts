import { describe, expect, it } from 'vitest'
import { ASSUMPTIONS, configValue, flattenConfig } from './assumptions'
import { CONFIG } from './config'
// Vite raw import: the decision log is the source of truth for the ids cited.
import decisions from '../../docs/DECISIONS.md?raw'

describe('assumptions catalogue', () => {
  it('ids are unique', () => {
    expect(new Set(ASSUMPTIONS.map((a) => a.id)).size).toBe(ASSUMPTIONS.length)
  })

  it('every referenced config path resolves to a number (the panel shows live values)', () => {
    for (const a of ASSUMPTIONS) for (const p of a.config) expect(configValue(p), `${a.id}: ${p}`).toBeTypeOf('number')
  })

  it('every referenced decision exists in docs/DECISIONS.md', () => {
    for (const a of ASSUMPTIONS) for (const d of a.decisions) expect(decisions, `${a.id}: ${d}`).toContain(`**${d} ·`)
  })

  it('reads values from CONFIG, not copies', () => {
    expect(configValue('pressing.window')).toBe(CONFIG.pressing.window)
    expect(configValue('pressing')).toBeUndefined()
    expect(configValue('nope.nothing')).toBeUndefined()
  })

  it('flattens every numeric constant with its path', () => {
    const flat = flattenConfig()
    expect(flat).toContainEqual(['tickHz', CONFIG.tickHz])
    expect(flat).toContainEqual(['block.outOfPossession.lowLineX', CONFIG.block.outOfPossession.lowLineX])
    for (const [path, v] of flat) expect(configValue(path)).toBe(v)
  })
})
