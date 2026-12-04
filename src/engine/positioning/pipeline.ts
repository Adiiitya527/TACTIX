import { CONFIG } from '../config'
import { getFormation } from '../formation/presets'
import { slotPosition } from '../formation/tactic'
import { teamToWorld, worldToTeam, type TeamSide } from '../geometry/frames'
import { add, sub, type Vec2 } from '../geometry/vec2'
import type { Contribution, Phase, PlayerTarget, TeamTactic } from '../model/types'
import { applyBlock, blockShape } from './block'
import { applyPlayerConstraints, applySpacing, keepOnPitch } from './constraints'
import { opponentView, type TeamContext } from './context'
import { teamPhase } from './phase'
import { ROLE_MODIFIERS } from './roles'

export interface ContextOptions {
  /** Phase forced by behaviour (triggered press, transition windows, M5); otherwise phase comes from the ball. */
  readonly phaseOverride?: Phase | null
  /** While pressing, the defensive line steps up by this much (m, team frame). */
  readonly lineStepUp?: number
}

/**
 * Builds one team's context for this tick.
 * @param opponentWorld opponents' world positions from the PREVIOUS tick, goalkeeper first
 */
export function buildTeamContext(
  side: TeamSide,
  tactic: TeamTactic,
  inPossession: boolean,
  ballWorld: Vec2,
  prevPhase: Phase | undefined,
  opponentWorld: readonly Vec2[],
  options: ContextOptions = {},
): TeamContext {
  const formation = getFormation(tactic.formationId)
  const ball = worldToTeam(ballWorld, side)
  const base = blockShape(formation, tactic.params, inPossession, ball)
  const up = !inPossession ? (options.lineStepUp ?? 0) : 0
  const block = up > 0 ? { ...base, lineX: Math.min(CONFIG.block.outOfPossession.maxLineX, base.lineX + up), midfieldLineX: base.midfieldLineX + up } : base
  return {
    side,
    tactic,
    formation,
    inPossession,
    phase: options.phaseOverride ?? teamPhase(prevPhase, inPossession, ball.x, tactic.params),
    ball,
    block,
    opponents: opponentView(opponentWorld, side, ball),
    lineStepUp: up,
  }
}

/**
 * The target pipeline for a whole team (SIMULATION_ENGINE.md §2), TEAM frame:
 *   slot → block shift → role modifier → per-player constraints → spacing → bounds.
 * Behaviour overrides (pressing, receiving) arrive in M4/M5.
 * Every step is recorded as a labelled contribution whose deltas sum to the target.
 */
export function computeTeamTargets(ctx: TeamContext): PlayerTarget[] {
  const isGk = ctx.tactic.players.map((p) => p.role === 'goalkeeper')

  const stage = ctx.formation.slots.map((slotDef, i) => {
    const player = ctx.tactic.players[i]
    const role = player?.role ?? slotDef.role
    const slot = slotPosition(ctx.tactic, i)
    const contributions: Contribution[] = [
      {
        source: 'slot',
        label: `${slotDef.label} base slot${ctx.tactic.slotOverrides[i] ? ' (moved in editor)' : ''}`,
        delta: slot,
      },
    ]

    // The goalkeeper is positioned by his role alone, not by the outfield block.
    let pos = slot
    if (!isGk[i]) {
      const shaped = applyBlock(ctx.block, slot, ctx.ball)
      contributions.push({ source: 'block', label: blockLabel(ctx), delta: sub(shaped, slot) })
      pos = shaped
    }

    const effect = ROLE_MODIFIERS[role]({ ctx, slotIndex: i, slot, shaped: pos })
    if (effect) {
      contributions.push({ source: 'role', label: effect.label, delta: sub(effect.to, pos) })
      pos = effect.to
    }

    const constrained = applyPlayerConstraints(ctx, pos, isGk[i] ?? false)
    contributions.push(...constrained.corrections)
    return { pos: constrained.pos, contributions }
  })

  const spaced = applySpacing(
    stage.map((s) => s.pos),
    isGk,
  )

  return stage.map((s, i) => {
    const contributions = [...s.contributions]
    const sp = spaced[i] as Vec2
    const spacingDelta = sub(sp, s.pos)
    if (Math.hypot(spacingDelta.x, spacingDelta.y) > 1e-9) {
      contributions.push({ source: 'constraint', label: 'Keeps distance from teammates', delta: spacingDelta })
    }
    const final = keepOnPitch(sp, isGk[i] ?? false)
    contributions.push(...final.corrections)
    return { target: final.pos, contributions }
  })
}

function blockLabel(ctx: TeamContext): string {
  const phase: Record<Phase, string> = {
    buildUp: 'build-up',
    progression: 'progression',
    finalThird: 'final third',
    press: 'press',
    midBlock: 'mid-block',
    lowBlock: 'low block',
    transitionDefence: 'defensive transition',
    transitionAttack: 'attacking transition',
  }
  const press = ctx.lineStepUp > 0 ? `; line steps up ${ctx.lineStepUp.toFixed(1)} m to support the press` : ''
  return `Team shape (${phase[ctx.phase]}): line height, compactness and shift to the ball${press}`
}

/** Rotates a team-frame target and its contributions into the world frame. */
export function targetToWorld(t: PlayerTarget, side: TeamSide): PlayerTarget {
  return {
    target: teamToWorld(t.target, side),
    contributions: t.contributions.map((c) => ({ ...c, delta: teamToWorld(c.delta, side) })),
  }
}

/** Sum of contribution deltas; equals the target (used by tests and the "why" view). */
export function sumContributions(contributions: readonly Contribution[]): Vec2 {
  return contributions.reduce<Vec2>((acc, c) => add(acc, c.delta), { x: 0, y: 0 })
}
