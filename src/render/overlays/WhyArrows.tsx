import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { DoubleSide, MeshBasicMaterial } from 'three'
import { whyChain, type Vec2 } from '../../engine'
import { useUiStore } from '../../state/uiStore'
import { buildRibbons } from '../pitch/markings'
import { livePosition } from '../players/liveTokens'
import { simHost } from '../sim/simHost'
import { ARROW_INDICES, ARROW_VERTICES, arrowPolylines } from './arrows'
import { DynamicGeometry } from './dynamicGeometry'
import { WHY_COLORS } from './whyColors'

const HEIGHT = 0.027
const WIDTH = 0.28
/** Block, role, a few constraints, spacing, bounds, behaviour: 10 is plenty. */
const MAX_STEPS = 10
const MARKER_RADIUS = 0.7

/** A small open square around the base slot, so the chain has a visible start. */
function slotMarker(c: Vec2): { points: Vec2[]; closed: true }[] {
  const r = MARKER_RADIUS
  return [
    {
      points: [
        { x: c.x - r, y: c.y - r },
        { x: c.x + r, y: c.y - r },
        { x: c.x + r, y: c.y + r },
        { x: c.x - r, y: c.y + r },
      ],
      closed: true,
    },
  ]
}

/**
 * "Why" arrows (M6) for the selected player: from his base slot, one arrow per
 * labelled contribution (team shape, role, constraints, behaviour), chained head
 * to tail so they end on his target; plus a faint line from where he is drawn
 * now to that target. Colours match the inspector's breakdown. Shown in scrub
 * and simulate mode (in edit mode a player simply stands on his slot).
 */
export function WhyArrows() {
  const selected = useUiStore((s) => s.selectedPlayerId)
  const parts = useMemo(() => {
    const mat = (opacity: number) => new MeshBasicMaterial({ transparent: true, opacity, depthWrite: false, side: DoubleSide })
    return {
      steps: Array.from({ length: MAX_STEPS }, () => ({ geom: new DynamicGeometry(ARROW_VERTICES, ARROW_INDICES), mat: mat(0.95) })),
      marker: { geom: new DynamicGeometry(8, 24), mat: mat(0.9) },
      toTarget: { geom: new DynamicGeometry(4, 6), mat: mat(0.35) },
    }
  }, [])
  useEffect(() => {
    parts.marker.mat.color.set(WHY_COLORS.slot)
    parts.toTarget.mat.color.set('#ffffff')
    return () => {
      for (const p of [...parts.steps, parts.marker, parts.toTarget]) {
        p.geom.geometry.dispose()
        p.mat.dispose()
      }
    }
  }, [parts])

  useFrame(() => {
    const s = simHost.runner?.current
    const t = selected !== null && s ? s.targets[selected] : undefined
    if (!t || selected === null) {
      for (const p of [...parts.steps, parts.marker, parts.toTarget]) p.geom.clear()
      return
    }
    const chain = whyChain(t)
    for (const [i, part] of parts.steps.entries()) {
      const step = chain.steps[i]
      const lines = step ? arrowPolylines(step.from, step.to, 0.6, 0.2) : []
      if (!step || lines.length === 0) {
        part.geom.clear()
        continue
      }
      const r = buildRibbons(lines, WIDTH, HEIGHT)
      part.geom.write(r.positions, r.indices)
      part.mat.color.set(WHY_COLORS[step.source])
    }
    const m = buildRibbons(slotMarker(chain.origin), WIDTH, HEIGHT)
    parts.marker.geom.write(m.positions, m.indices)
    const at = livePosition(simHost.live, selected)
    if (at) {
      const r = buildRibbons([{ points: [at, chain.target], closed: false }], 0.15, HEIGHT)
      parts.toTarget.geom.write(r.positions, r.indices)
    } else parts.toTarget.geom.clear()
  })

  return (
    <group>
      {[...parts.steps, parts.marker, parts.toTarget].map((p, i) => (
        <mesh key={i} geometry={p.geom.geometry} material={p.mat} frustumCulled={false} renderOrder={2} />
      ))}
    </group>
  )
}
