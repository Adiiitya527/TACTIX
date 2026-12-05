import { describe, expect, it } from 'vitest'
import { createTeamTactic, withPlayer } from '../formation/tactic'
import type { PlayerTarget } from '../model/types'
import { createInitialSnapshot } from '../sim/initial'
import { runSim } from '../sim/runner'
import { whyChain } from './why'

describe('why chain', () => {
  it('starts at the base slot and ends exactly on the target', () => {
    const t: PlayerTarget = {
      target: { x: 3, y: 4 },
      contributions: [
        { source: 'slot', label: 'Base slot', delta: { x: 1, y: 1 } },
        { source: 'block', label: 'Team shape', delta: { x: 2, y: 0 } },
        { source: 'role', label: 'Role', delta: { x: 0, y: 3 } },
      ],
    }
    const c = whyChain(t)
    expect(c.origin).toEqual({ x: 1, y: 1 })
    expect(c.steps.map((s) => s.source)).toEqual(['block', 'role'])
    expect(c.steps[0]?.to).toEqual(c.steps[1]?.from)
    expect(c.target).toEqual({ x: 3, y: 4 })
  })

  it('hides tiny steps but still ends on the target', () => {
    const t: PlayerTarget = {
      target: { x: 2.01, y: 0 },
      contributions: [
        { source: 'slot', label: 'Base slot', delta: { x: 0, y: 0 } },
        { source: 'constraint', label: 'Nudge', delta: { x: 0.01, y: 0 } },
        { source: 'block', label: 'Team shape', delta: { x: 2, y: 0 } },
      ],
    }
    const c = whyChain(t)
    expect(c.steps).toHaveLength(1)
    expect(c.steps[0]?.from).toEqual({ x: 0.01, y: 0 })
    expect(c.target.x).toBeCloseTo(2.01, 12)
  })

  it('matches every engine target (scrub, inverted full-back in build-up)', () => {
    const home = withPlayer(createTeamTactic('H', '4-3-3'), 1, { role: 'invertedFullBack' })
    const s = runSim(createInitialSnapshot(home, createTeamTactic('A', '4-4-2')), { tactics: { home, away: createTeamTactic('A', '4-4-2') }, control: { kind: 'scrub', possession: 'home', ball: { x: -30, y: 0 } } }, 40)
    for (const t of s.targets) {
      const c = whyChain(t)
      expect(c.target.x).toBeCloseTo(t.target.x, 9)
      expect(c.target.y).toBeCloseTo(t.target.y, 9)
    }
    expect(whyChain(s.targets[1] as PlayerTarget).steps.some((x) => x.source === 'role')).toBe(true)
  })
})
