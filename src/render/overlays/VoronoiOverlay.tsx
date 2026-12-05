import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { DoubleSide, MeshBasicMaterial } from 'three'
import { PLAYERS_PER_TEAM, spaceControl, TEAM_SIDES, type Vec2 } from '../../engine'
import { useTacticStore } from '../../state/tacticStore'
import { useUiStore } from '../../state/uiStore'
import { buildRibbons } from '../pitch/markings'
import { livePosition } from '../players/liveTokens'
import { simHost } from '../sim/simHost'
import { DynamicGeometry } from './dynamicGeometry'
import { convexFills } from './shapeGeometry'

// Below the shape overlays (fill 1.7 cm), above the pitch markings (1.5 cm).
const FILL_HEIGHT = 0.016
const EDGE_HEIGHT = 0.0165
const EDGE_WIDTH = 0.12
const PLAYERS = 2 * PLAYERS_PER_TEAM
// A clipped Voronoi cell of 22 sites has at most 21 + 4 sides; 24 per cell is generous in practice.
const MAX_CELL_VERTS = 24
const TEAM_VERTS = PLAYERS_PER_TEAM * MAX_CELL_VERTS
const TEAM_FILL_INDICES = 3 * TEAM_VERTS
const EDGE_VERTS = 2 * PLAYERS * MAX_CELL_VERTS
const EDGE_INDICES = 6 * PLAYERS * MAX_CELL_VERTS

/**
 * Voronoi space-control overlay (M6): each player's cell (the part of the pitch
 * nearer to him than to anyone else) tinted in his kit colour, with thin
 * borders. Recomputed from the live positions whenever they change.
 * ASSUMPTION: distance only, not time to reach (see engine/analysis/spaceControl.ts).
 */
export function VoronoiOverlay() {
  const on = useUiStore((s) => s.overlays.voronoi)
  const homeKit = useTacticStore((s) => s.teams.home.kit.primary)
  const awayKit = useTacticStore((s) => s.teams.away.kit.primary)

  const parts = useMemo(() => {
    const mat = (opacity: number) =>
      new MeshBasicMaterial({
        transparent: true,
        opacity,
        depthWrite: false,
        side: DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    return {
      fills: {
        home: { geom: new DynamicGeometry(TEAM_VERTS, TEAM_FILL_INDICES), mat: mat(0.16) },
        away: { geom: new DynamicGeometry(TEAM_VERTS, TEAM_FILL_INDICES), mat: mat(0.16) },
      },
      edges: { geom: new DynamicGeometry(EDGE_VERTS, EDGE_INDICES), mat: mat(0.25) },
    }
  }, [])
  useEffect(
    () => () => {
      for (const p of [parts.fills.home, parts.fills.away, parts.edges]) {
        p.geom.geometry.dispose()
        p.mat.dispose()
      }
    },
    [parts],
  )
  useEffect(() => {
    parts.fills.home.mat.color.set(homeKit)
    parts.fills.away.mat.color.set(awayKit)
    parts.edges.mat.color.set('#ffffff')
  }, [parts, homeKit, awayKit])

  const seenRevision = useRef(-1)
  useEffect(() => {
    seenRevision.current = -1
  }, [on])

  useFrame(() => {
    const live = simHost.live
    if (!on) {
      for (const p of [parts.fills.home, parts.fills.away, parts.edges]) p.geom.clear()
      return
    }
    if (live.revision === seenRevision.current) return
    const positions: Vec2[] = []
    for (let id = 0; id < PLAYERS; id++) {
      const p = livePosition(live, id)
      if (!p) return
      positions.push(p)
    }
    seenRevision.current = live.revision
    // Cells that would overflow the buffers (never seen in practice) are skipped, not drawn wrong.
    const cells = spaceControl(positions).cells.filter((c) => c.polygon.length <= MAX_CELL_VERTS)
    for (const side of TEAM_SIDES) {
      const mine = cells.filter((c) => (c.playerId < PLAYERS_PER_TEAM) === (side === 'home')).map((c) => c.polygon)
      const f = convexFills(mine, FILL_HEIGHT)
      parts.fills[side].geom.write(f.positions, f.indices)
    }
    const e = buildRibbons(
      cells.filter((c) => c.polygon.length >= 3).map((c) => ({ points: c.polygon, closed: true })),
      EDGE_WIDTH,
      EDGE_HEIGHT,
    )
    parts.edges.geom.write(e.positions, e.indices)
  })

  return (
    <group>
      <mesh geometry={parts.fills.home.geom.geometry} material={parts.fills.home.mat} frustumCulled={false} />
      <mesh geometry={parts.fills.away.geom.geometry} material={parts.fills.away.mat} frustumCulled={false} />
      <mesh geometry={parts.edges.geom.geometry} material={parts.edges.mat} frustumCulled={false} />
    </group>
  )
}
