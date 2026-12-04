/**
 * Every tunable simulation constant lives here (SIMULATION_ENGINE.md header).
 *
 * ALL values are ASSUMPTIONS chosen by eye so the default shapes look
 * credible. None comes from tracking data. Units: metres, seconds, m/s, m/s²,
 * radians. Positions are in a team's frame (attacking +x, left = +y).
 * The in-app Assumptions panel (M6) will list these.
 */
export const CONFIG = {
  /** Fixed simulation rate (D-005). */
  tickHz: 20,

  phase: {
    /** Pitch thirds: build-up below −17.5, final third above +17.5 (105 m / 3 = 35 m). */
    thirdBoundaryX: 17.5,
    /** Out of possession: ball deeper than this (team frame) → low block. */
    lowBlockBallX: -17.5,
    /** Out of possession: ball beyond lerp(low, high, blockHeight) → press shape. */
    pressBallXLowBlock: 35,
    pressBallXHighBlock: 5,
    /** Ball must cross a boundary by this much before the phase flips (stops flicker). */
    hysteresis: 1.5,
  },

  block: {
    outOfPossession: {
      /** Back-line x at blockHeight 0 / 1, before ball pull. */
      lowLineX: -36,
      highLineX: -12,
      /** Back line follows the ball's x by this factor. */
      ballPullX: 0.3,
      minLineX: -46,
      maxLineX: -2,
      /** Vertical scale of the shape: compactness 0 → loose, 1 → tight. */
      depthLoose: 1.0,
      depthTight: 0.7,
      widthLoose: 1.0,
      widthTight: 0.7,
      /** Team slides toward the ball's y by this factor. */
      lateralShift: 0.35,
      /** Max distance from back line to the most advanced outfield player: lerp(loose, tight, compactness). */
      maxDepthLoose: 42,
      maxDepthTight: 30,
    },
    inPossession: {
      /** Back-line x = baseLineX + ballPullX · ball.x, clamped. */
      baseLineX: -28,
      ballPullX: 0.55,
      minLineX: -40,
      maxLineX: 5,
      /** Teams stretch vertically with the ball. */
      depthScale: 1.3,
      /** widthInPossession 0 → widthMin, 1 → widthMax. */
      widthMin: 0.95,
      widthMax: 1.35,
      lateralShift: 0.12,
    },
    /** Midfield line sits this far ahead of the back line (before depth scaling). */
    midfieldLineDepth: 15,
  },

  roles: {
    goalkeeper: {
      /** GK stays this far behind his back line, within [minX, maxX]. */
      behindLine: 18,
      minX: -50,
      maxX: -35,
      /** Fraction of the ball's y the GK mirrors, capped. */
      ballYFollow: 0.12,
      maxY: 4,
    },
    centreBack: { buildUpSplitY: 6, buildUpDropX: 2 },
    fullBack: { buildUpWidth: 28, highWidth: 30, progressionPush: 20, finalThirdPush: 30 },
    invertedFullBack: { y: 11, aheadOfLine: 9, finalThirdExtra: 5 },
    pivot: { aheadOfLineIP: 8, aheadOfLineOOP: 6, ballYFollowIP: 0.2, ballYFollowOOP: 0.3, maxY: 8 },
    boxToBox: { boxX: 36, boxY: 6 },
    advancedPlaymaker: { halfSpaceY: 14.5, oopStepUp: 3, oopBallYFollow: 0.2 },
    winger: { touchlineY: 31, behindLastLine: 3, halfSpaceY: 14, oopNarrow: 5, tradOopAhead: 2 },
    forward: { offsideMargin: 1, oopBallYFollow: 0.3 },
  },

  constraints: {
    /** Outfield targets stay this far inside the touchlines and goal lines. */
    pitchMargin: 1,
    /** Teammates' targets are pushed apart below this distance. */
    minSpacing: 4,
    /** Stay this far onside of the offside line. */
    offsideMargin: 0.5,
  },

  /** Lines are split where consecutive players (sorted by depth) are more than this apart. */
  lineGap: 5,

  steering: {
    /** Pace 0 → slow, 1 → fast (top repositioning speed, not a sprint at full effort). */
    maxSpeedSlow: 6,
    maxSpeedFast: 8.5,
    maxAccelSlow: 3,
    maxAccelFast: 5,
    /** Re-target every N ticks and only if the target moved more than the deadzone. */
    retargetTicks: 4,
    targetDeadzone: 0.5,
    /** Below this speed players face the ball instead of their movement. */
    faceBallBelowSpeed: 0.6,
    turnRate: 6,
    /** Within this distance and speed, snap to the target (stops micro-jitter). */
    snapDistance: 0.05,
    snapSpeed: 0.2,
  },

  runner: {
    /** Cap on sim steps per rendered frame, so a long pause can't freeze the tab. */
    maxStepsPerFrame: 5,
  },
} as const

export type Config = typeof CONFIG
