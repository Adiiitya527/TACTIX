import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, DoubleSide, MeshBasicMaterial } from 'three'
import { PLAYERS_PER_TEAM, TEAM_SIDES, type TeamSide, type Vec2 } from '../../engine'
import { useTacticStore } from '../../state/tacticStore'
import { useUiStore } from '../../state/uiStore'
import { buildRibbons } from '../pitch/markings'
import { livePosition } from '../players/liveTokens'
import { simHost } from '../sim/simHost'
import { convexFill, teamHull, teamLinePolylines } from './shapeGeometry'

// Just above the pitch markings (1.5 cm), below the token shadows.
const FILL_HEIGHT = 0.017
const LINE_HEIGHT = 0.019
const LINE_WIDTH = 0.35
const HULL_EDGE_WIDTH = 0.2

/** Fixed-capacity geometry: rewriting in place avoids leaking a GPU buffer per frame. */
class DynamicGeometry {
  readonly geometry = new BufferGeometry()
  private readonly pos: BufferAttribute
  private readonly idx: BufferAttribute

  constructor(maxVertices: number, maxIndices: number) {
    this.pos = new BufferAttribute(new Float32Array(maxVertices * 3), 3)
    this.idx = new BufferAttribute(new Uint32Array(maxIndices), 1)
    this.geometry.setAttribute('position', this.pos)
    this.geometry.setIndex(this.idx)
    this.geometry.setDrawRange(0, 0)
  }

  write(positions: Float32Array, indices: Uint32Array): void {
    const posArr = this.pos.array as Float32Array
    const idxArr = this.idx.array as Uint32Array
    if (positions.length > posArr.length || indices.length > idxArr.length) throw new RangeError('overlay geometry over capacity')
    posArr.set(positions)
    idxArr.set(indices)
    this.pos.needsUpdate = true
    this.idx.needsUpdate = true
    this.geometry.setDrawRange(0, indices.length)
    this.geometry.computeBoundingSphere()
  }

  clear(): void {
    this.geometry.setDrawRange(0, 0)
  }
}

// Capacity for 10 outfield players: ribbons use 2 vertices per point, 6 indices per segment.
const OUTFIELD = PLAYERS_PER_TEAM - 1
const RIBBON_VERTS = 2 * OUTFIELD
const RIBBON_INDICES = 6 * OUTFIELD

interface TeamOverlay {
  lines: DynamicGeometry
  hullEdge: DynamicGeometry
  hullFill: DynamicGeometry
  lineMat: MeshBasicMaterial
  edgeMat: MeshBasicMaterial
  fillMat: MeshBasicMaterial
}

function createTeamOverlay(): TeamOverlay {
  const mat = (opacity: number) =>
    new MeshBasicMaterial({
      transparent: true,
      opacity,
      depthWrite: false,
      side: DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  return {
    lines: new DynamicGeometry(RIBBON_VERTS, RIBBON_INDICES),
    hullEdge: new DynamicGeometry(RIBBON_VERTS, RIBBON_INDICES),
    hullFill: new DynamicGeometry(OUTFIELD, 3 * OUTFIELD),
    lineMat: mat(0.85),
    edgeMat: mat(0.5),
    fillMat: mat(0.14),
  }
}

/** Outfield world positions of one team, drag preview included (slot 0 is the goalkeeper, D-022). */
function outfield(side: TeamSide): Vec2[] {
  const offset = side === 'home' ? 0 : PLAYERS_PER_TEAM
  const out: Vec2[] = []
  for (let slot = 1; slot < PLAYERS_PER_TEAM; slot++) {
    const p = livePosition(simHost.live, offset + slot)
    if (p) out.push(p)
  }
  return out
}

/**
 * Lines and hull overlays (M3) for both teams, in kit colours. Recomputed from
 * the live (interpolated) positions whenever they change, so they stay glued
 * to the tokens in both edit and scrub mode.
 */
export function ShapeOverlays() {
  const overlays = useUiStore((s) => s.overlays)
  const homeKit = useTacticStore((s) => s.teams.home.kit.primary)
  const awayKit = useTacticStore((s) => s.teams.away.kit.primary)

  const teams = useMemo(() => ({ home: createTeamOverlay(), away: createTeamOverlay() }), [])
  useEffect(
    () => () => {
      for (const t of Object.values(teams)) {
        for (const g of [t.lines, t.hullEdge, t.hullFill]) g.geometry.dispose()
        for (const m of [t.lineMat, t.edgeMat, t.fillMat]) m.dispose()
      }
    },
    [teams],
  )

  useEffect(() => {
    for (const [side, kit] of [['home', homeKit], ['away', awayKit]] as const) {
      for (const m of [teams[side].lineMat, teams[side].edgeMat, teams[side].fillMat]) m.color.set(kit)
    }
  }, [teams, homeKit, awayKit])

  // Force a rebuild when an overlay is switched on.
  const seenRevision = useRef(-1)
  useEffect(() => {
    seenRevision.current = -1
  }, [overlays])

  useFrame(() => {
    const live = simHost.live
    if (live.revision === seenRevision.current || live.positions.length === 0) return
    seenRevision.current = live.revision
    for (const side of TEAM_SIDES) {
      const t = teams[side]
      const pts = outfield(side)
      if (overlays.lines) {
        const r = buildRibbons(teamLinePolylines(pts, side), LINE_WIDTH, LINE_HEIGHT)
        t.lines.write(r.positions, r.indices)
      } else t.lines.clear()
      if (overlays.hull) {
        const hull = teamHull(pts)
        const edge = buildRibbons([{ points: hull, closed: true }], HULL_EDGE_WIDTH, LINE_HEIGHT)
        const fill = convexFill(hull, FILL_HEIGHT)
        t.hullEdge.write(edge.positions, edge.indices)
        t.hullFill.write(fill.positions, fill.indices)
      } else {
        t.hullEdge.clear()
        t.hullFill.clear()
      }
    }
  })

  return (
    <group>
      {TEAM_SIDES.map((side) => (
        <group key={side}>
          <mesh geometry={teams[side].hullFill.geometry} material={teams[side].fillMat} frustumCulled={false} />
          <mesh geometry={teams[side].hullEdge.geometry} material={teams[side].edgeMat} frustumCulled={false} />
          <mesh geometry={teams[side].lines.geometry} material={teams[side].lineMat} frustumCulled={false} />
        </group>
      ))}
    </group>
  )
}
