import { describe, expect, it } from 'vitest'
import { createTeamTactic } from '../formation/tactic'
import { PITCH } from '../geometry/pitch'
import { distance, type Vec2 } from '../geometry/vec2'
import { createInitialSnapshot } from '../sim/initial'
import { spaceControl } from './spaceControl'

const PITCH_AREA = PITCH.length * PITCH.width

describe('Voronoi space control', () => {
  const players = createInitialSnapshot(createTeamTactic('H', '4-3-3'), createTeamTactic('A', '4-4-2')).players.map((p) => p.pos)
  const sc = spaceControl(players)

  it('one cell per player, and the cells tile the pitch', () => {
    expect(sc.cells).toHaveLength(22)
    const sum = sc.cells.reduce((a, c) => a + c.area, 0)
    expect(sum).toBeCloseTo(PITCH_AREA, 6)
    expect(sc.share.home + sc.share.away).toBeCloseTo(1, 12)
  })

  it('every cell contains its player and stays on the pitch', () => {
    for (const c of sc.cells) {
      for (const v of c.polygon) {
        expect(Math.abs(v.x)).toBeLessThanOrEqual(PITCH.halfLength + 1e-9)
        expect(Math.abs(v.y)).toBeLessThanOrEqual(PITCH.halfWidth + 1e-9)
      }
      // A vertex of a Voronoi cell is never closer to another player than to the cell's own.
      const own = players[c.playerId] as Vec2
      for (const v of c.polygon) {
        const dOwn = distance(v, own)
        for (const q of players) expect(distance(v, q)).toBeGreaterThanOrEqual(dOwn - 1e-6)
      }
    }
  })

  it('mirror-symmetric starts split the pitch evenly', () => {
    const t = createTeamTactic('T', '4-3-3')
    const sym = spaceControl(createInitialSnapshot(t, t).players.map((p) => p.pos))
    expect(sym.share.home).toBeCloseTo(0.5, 9)
  })

  it('a team pushed up controls more of the pitch', () => {
    const up = players.map((p, i) => (i < 11 && i > 0 ? { x: p.x + 15, y: p.y } : p))
    expect(spaceControl(up).share.home).toBeGreaterThan(sc.share.home)
  })

  it('players on the same spot do not break it', () => {
    const stacked = players.map((p, i) => (i === 12 ? (players[13] as Vec2) : p))
    const s = spaceControl(stacked)
    expect(s.cells.reduce((a, c) => a + c.area, 0)).toBeCloseTo(PITCH_AREA, 6)
  })
})
