import { CONFIG } from './config'

export type AssumptionGroup = 'Team shape' | 'Roles' | 'Movement' | 'Ball and passing' | 'Pressing' | 'Transitions' | 'Analysis'

export interface Assumption {
  readonly id: string
  readonly group: AssumptionGroup
  readonly title: string
  /** Plain-language statement of what the engine assumes and why it is not a fact. */
  readonly text: string
  /** Dotted CONFIG paths whose current values the panel shows next to the text. */
  readonly config: readonly string[]
  /** Decision records (docs/DECISIONS.md) with the reasoning. */
  readonly decisions: readonly string[]
}

/**
 * The model's main assumptions, for the in-app Assumptions panel (PRD §2.6):
 * so that nobody reads a tuned number as a football fact. Every number in
 * config.ts is an assumption; this list explains the ones that shape what
 * you see. Values are read live from CONFIG, never copied.
 */
export const ASSUMPTIONS: readonly Assumption[] = [
  {
    id: 'blockHeight',
    group: 'Team shape',
    title: 'Where the back line stands',
    text: 'Out of possession the back line sits between a low and a high depth set by block height, then follows the ball part of the way. The depths were chosen by eye so default shapes look credible; they are not measured from matches.',
    config: ['block.outOfPossession.lowLineX', 'block.outOfPossession.highLineX', 'block.outOfPossession.ballPullX'],
    decisions: [],
  },
  {
    id: 'compactness',
    group: 'Team shape',
    title: 'Compactness and the shift to the ball',
    text: 'Without the ball the shape shrinks to 70 % of its length and width at full compactness and slides toward the ball by a fixed fraction of its sideways position. Both factors are visual tuning.',
    config: ['block.outOfPossession.depthTight', 'block.outOfPossession.widthTight', 'block.outOfPossession.lateralShift'],
    decisions: [],
  },
  {
    id: 'widthInPossession',
    group: 'Team shape',
    title: 'Width and length with the ball',
    text: 'With the ball the team stretches lengthwise by a fixed factor and widens with the width parameter. Compactness applies only out of possession, so build-up shapes can look long.',
    config: ['block.inPossession.depthScale', 'block.inPossession.widthMin', 'block.inPossession.widthMax'],
    decisions: [],
  },
  {
    id: 'phases',
    group: 'Team shape',
    title: 'Phases come from where the ball is',
    text: 'A team’s phase (build-up, progression, final third; press, mid-block, low block) is read from the ball’s position in thirds, with a small buffer so it does not flicker. Real teams also react to the opponent’s shape and the game state.',
    config: ['phase.thirdBoundaryX', 'phase.lowBlockBallX', 'phase.hysteresis'],
    decisions: [],
  },
  {
    id: 'roles',
    group: 'Roles',
    title: 'Role movements are fixed offsets',
    text: 'Each role moves its player to a characteristic zone (an inverted full-back into the half-space, a winger to the touchline, a false nine between the lines) using distances chosen by eye. Roles describe tendencies, not a coach’s instructions.',
    config: ['roles.invertedFullBack.y', 'roles.pivot.aheadOfLineIP', 'roles.winger.touchlineY', 'roles.advancedPlaymaker.halfSpaceY'],
    decisions: ['D-028'],
  },
  {
    id: 'speed',
    group: 'Movement',
    title: 'Player speed',
    text: 'Pace maps to a top repositioning speed and acceleration. These are below sprint speeds on purpose: players move into shape, they do not sprint everywhere. Turning is not modelled.',
    config: ['steering.maxSpeedSlow', 'steering.maxSpeedFast', 'steering.maxAccelSlow', 'steering.maxAccelFast'],
    decisions: ['D-034', 'D-042'],
  },
  {
    id: 'ball',
    group: 'Ball and passing',
    title: 'Ground passes only',
    text: 'The ball rolls with constant deceleration and every pass is on the ground. Better passers play firmer balls. Real deceleration depends on the grass; there are no lofted passes, crosses or shots.',
    config: ['ball.rollingDecel', 'ball.arrivalSpeedSlow', 'ball.arrivalSpeedFast', 'passing.maxPassLength'],
    decisions: ['D-038', 'D-042'],
  },
  {
    id: 'passP',
    group: 'Ball and passing',
    title: 'Pass success p is an estimate',
    text: 'p compares when the ball reaches each point of its path with when the fastest opponent could, after a reaction delay that shrinks for defenders already close to the path. The outcome itself is played out physically, so a p = 0.9 pass can still be cut out.',
    config: ['interception.reactionDelay', 'interception.duelDistance', 'interception.marginScale'],
    decisions: ['D-036', 'D-049'],
  },
  {
    id: 'xT',
    group: 'Ball and passing',
    title: 'Expected threat is hand-made',
    text: 'Pass value uses an expected-threat (xT) surface. The concept comes from public football analytics, but our 12 × 8 values come from a smooth formula, not a fitted dataset.',
    config: [],
    decisions: ['D-037'],
  },
  {
    id: 'passChoice',
    group: 'Ball and passing',
    title: 'How the carrier chooses',
    text: 'Each option scores p × value − risk, where losing the ball costs more the more dangerous the area. The carrier waits for a safer option for up to a few seconds, decides faster under pressure, and picks with a seeded random choice that favours better options more for better passers.',
    config: ['passing.patienceP', 'passing.maxHold', 'passing.pressureRadius', 'passing.riskPatient', 'passing.riskDirect'],
    decisions: ['D-041', 'D-048'],
  },
  {
    id: 'pressTriggers',
    group: 'Pressing',
    title: 'Press triggers',
    text: 'A back pass, a pass to a full-back, a carrier facing his own goal and a ball near the touchline trigger a press for a few seconds. These are common coaching cues, not proven rules, and teams in a low block ignore them.',
    config: ['pressing.backPassMin', 'pressing.touchlineBand', 'pressing.window', 'pressing.minIntensityForTriggers'],
    decisions: ['D-045'],
  },
  {
    id: 'pressers',
    group: 'Pressing',
    title: 'How many press, and how close',
    text: 'Pressing intensity sets how many players press on a trigger or after losing the ball, how close the ball presser goes, and how far the line steps up behind them.',
    config: ['pressing.triggeredMax', 'pressing.counterMax', 'pressing.approachFar', 'pressing.approachClose', 'pressing.lineStepUp'],
    decisions: ['D-044'],
  },
  {
    id: 'assignment',
    group: 'Pressing',
    title: 'Who presses whom',
    text: 'Pressers are matched to the ball and the best passing lanes by an optimal assignment on time to reach, with a bonus for keeping the same job and a penalty for pulling centre-backs out. Real players communicate; this is a stand-in for that.',
    config: ['pressing.stabilityBonus', 'pressing.centreBackPenalty', 'pressing.laneCoverDistance'],
    decisions: ['D-047'],
  },
  {
    id: 'tackles',
    group: 'Pressing',
    title: 'Challenges are a coin flip',
    text: 'A defender who stays in contact for half a second makes one challenge with a fixed chance of success, nudged by pace. There are no fouls, dribbles or 50/50 balls.',
    config: ['tackle.radius', 'tackle.contactTime', 'tackle.success', 'tackle.paceEdge', 'tackle.beatenTime'],
    decisions: ['D-043'],
  },
  {
    id: 'transitions',
    group: 'Transitions',
    title: 'The five-second windows',
    text: 'After winning the ball a team plays directly and its forwards run behind; after losing it, it counter-presses. Both last about five seconds, a widely cited coaching heuristic rather than a law of the game.',
    config: ['transition.counterPressWindow', 'transition.counterAttackWindow', 'transition.counterDirectness', 'transition.runBeyond'],
    decisions: ['D-046'],
  },
  {
    id: 'voronoi',
    group: 'Analysis',
    title: 'Space control is distance only',
    text: 'The space-control overlay gives each point of the pitch to the nearest player. Real pitch-control models weigh time to reach (speed, direction, reaction), so a fast player facing the right way controls more than this shows.',
    config: [],
    decisions: [],
  },
]

/** Reads a dotted path such as "pressing.window" from CONFIG; undefined if it is not a number. */
export function configValue(path: string): number | undefined {
  let node: unknown = CONFIG
  for (const key of path.split('.')) {
    if (typeof node !== 'object' || node === null || !(key in node)) return undefined
    node = (node as Record<string, unknown>)[key]
  }
  return typeof node === 'number' ? node : undefined
}

/** Every number in CONFIG as [dotted path, value], in declaration order (for the "all constants" list). */
export function flattenConfig(node: unknown = CONFIG, prefix = ''): [string, number][] {
  if (typeof node === 'number') return [[prefix, node]]
  if (typeof node !== 'object' || node === null) return []
  return Object.entries(node).flatMap(([k, v]) => flattenConfig(v, prefix ? `${prefix}.${k}` : k))
}
