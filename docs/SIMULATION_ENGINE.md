# TACTIX — Simulation Engine Design

> Status: design. Every numeric constant below is a **simulation assumption** to be tuned, not a football fact. Constants live in a single `engine/config.ts` and are listed in the in-app Assumptions panel.

## 1. Principles
- Deterministic, rule-based and explainable. No ML.
- Positions are **computed** each tick from the tactic and the situation.
- Every player's target comes with its **contributions**, so the UI can explain it.

## 2. Target-position pipeline

```ts
interface Contribution { label: string; source: 'slot'|'block'|'role'|'behaviour'|'constraint'; delta: Vec2 }

computeTarget(player, ctx): { target: Vec2; contributions: Contribution[] }

target  = slot(formation, phaseShape)            // base, team frame (m)
target += blockShift(ball, teamParams, phase)    // line height + lateral shift + compactness
target += roleModifier(role, phase, ball, ctx)   // e.g. inverted FB → half-space
target  = behaviourOverride(player, ctx)         // pressing duty, receiving, ball chase
target  = constraints(target, ctx)               // bounds, offside line, min spacing, max line gap
```

### 2.1 Block shift (simple rules)
```
lineX(team) = lerp(LOW_LINE_X, HIGH_LINE_X, blockHeight) + BALL_PULL_X * (ball.x - lineRefX)
depthScale  = lerp(DEPTH_LOOSE, DEPTH_TIGHT, compactness)          // out of possession
widthScale  = inPossession ? lerp(W_MIN, W_MAX, widthInPossession)
                           : lerp(W_OOP_LOOSE, W_OOP_TIGHT, compactness)
slot.x' = lineX + (slot.x - formationBackLineX) * depthScale
slot.y' = slot.y * widthScale + LATERAL_SHIFT * ball.y
```

### 2.2 Phases (state machine, per team)
```
IN_POSSESSION:       BUILD_UP | PROGRESSION | FINAL_THIRD   by ball x in team frame
OUT_OF_POSSESSION:   PRESS | MID_BLOCK | LOW_BLOCK          by ball x vs block thresholds
TRANSITION_DEF:      counter-press window (timer) → OUT_OF_POSSESSION
TRANSITION_ATT:      counter-attack window (timer) → IN_POSSESSION
```
ASSUMPTION: the counter-press window defaults to ~5 s. This is based on the widely cited coaching heuristic, and it is configurable.

### 2.3 Role modifiers (MVP)
| Role | In possession | Out of possession |
|---|---|---|
| Goalkeeper | stays near goal, steps up with block height | stays near goal |
| Centre-back | splits wider in build-up | holds line, covers |
| Full-back (attacking) | pushes high and wide in progression/final third | back line |
| Inverted full-back | moves into half-space next to pivot in build-up/progression | back line |
| Pivot | stays central ahead of CBs, ball-side shift | screens in front of CBs |
| Box-to-box | arrives into the box in the final third | holds midfield line |
| Advanced playmaker | between opposition lines, central/half-space | first midfield presser |
| Traditional winger | holds touchline width | tracks the full-back |
| Inverted winger | width until final third, then half-space | narrows to midfield line |
| Advanced forward | on last defender's shoulder (offside-aware) | first presser |
| False nine | drops between opposition midfield and defence | first presser |

**As implemented in M3** (numbers in `engine/config.ts`; each role is one file in `positioning/roles/`). Out-of-possession "first presser" duties are only a step toward the ball for now: real pressing (triggers, assignment) is M5. The traditional winger holds the midfield line out of possession rather than man-tracking the full-back. The only line-gap constraint is a maximum team depth out of possession (`maxDepth`, from compactness).

### 2.4 Positional-play heuristics (soft constraints, labelled as heuristics)
**Not implemented in M3** (D-032): reference situation 1 already reaches five lanes through role modifiers alone, so these soft pushes are deferred until a scenario needs them.

- 5 vertical lanes: wing, half-space, centre, half-space, wing.
- Discourage more than 2 players in one lane at the same depth band.
- In the final third, try to occupy all 5 lanes.
Each heuristic applies a small corrective push with weight `w` from config, and shows up in contributions.

## 3. Movement (kinematics)
- **Arrive steering**: desired velocity points toward the target. Speed is capped by `maxSpeed(pace)` and slows inside an arrival radius. Acceleration is capped by `maxAccel(pace)`.
- **Anti-jitter**: re-target every `RETARGET_TICKS` ticks; ignore target changes below `TARGET_DEADZONE` m.
- Facing turns toward the velocity direction (or toward the ball when slow), with damping.

## 4. Ball
```
CONTROLLED: pos = carrier.pos + carrier.facing * 0.5
IN_FLIGHT (ground pass): s(t) = v0 t − ½ a t²   (a = rolling deceleration)
           v0 chosen so the ball reaches the receiver's predicted point at ≥ MIN_ARRIVAL_SPEED
LOOSE:     decelerates; nearest player from each team races for it
```
Aerial passes are out of MVP scope.

**As implemented in M4** (`kinematics/ball.ts`, `behaviour/possession.ts`): the controlled ball sits 0.6 m in front of the carrier. Constant rolling deceleration 1.8 m/s²; passes arrive at 7–11 m/s depending on the passer (D-042), capped at 24 m/s. A pass nobody reaches goes LOOSE 3 m past its target; the nearest player of each team (by time to reach) chases it. A ball crossing a line becomes OUT OF PLAY and the other team restarts (D-038). Control: whoever gets within 1 m of the ball's path first in a tick takes it; the intended receiver wins a same-tick tie (D-036).

## 5. Interception race (analytic)
For a pass from P to R, sample points `p_k` along the path, with ball arrival times `tb_k`. For each opponent `o`:
```
to_k = REACTION_DELAY + timeToReach(o, p_k)      // simple: dist / maxSpeed(o), plus turn penalty later
```
The pass is intercepted at the first `k` where `min_o(to_k) < tb_k − MARGIN`. Success probability is a logistic of the best (smallest) margin: `p = σ((min_k(to_k − tb_k)) / SCALE)`.

**As implemented in M4** (`kinematics/interception.ts`): `timeToReach` accelerates from rest to top speed (pace-derived) and stops 1 m short (control reach); reaction delay 0.25 s; SCALE 0.25 s. The receiver also races (no reaction delay): sampling stops at the first point he reaches before the ball (the meet point), so opponents can only intercept before it. The race is an estimate for decisions and the overlay; the outcome is decided by the simulated ball (D-036).

**Changed in M5 (D-049):**
- An opponent's reaction delay scales with his distance from the path: 0 if his body is already within reach (a cover shadow blocks without reacting), the full 0.25 s from 2 m beyond reach.
- In passing.ts opponents start from pos + vel · reactionDelay: they keep their momentum while they react.

## 6. Pass decision
```
for r in teammates (excluding carrier):
    p   = interceptionProbability(carrier, r)
    v   = xT[zone(r.predictedPos)] + PROGRESSION_W * forwardGain + LINE_BREAK_W * linesBroken
    risk= (1 − p) * turnoverCost(zone(carrier))
    score_r = p * v − risk  (+ directness adjusts PROGRESSION_W / risk tolerance)
choose argmax(score)  (ties: lowest player id)
optional: softmax(score / temperature) sampled with seeded RNG
```
Decision timing: the carrier holds the ball for `HOLD_TICKS` scaled by space around him, then passes.

**As implemented in M4** (`behaviour/passing.ts`): risk is `(1 − p) · weight · (xT(here) + opponent xT(here))`, which extends the formula above (D-041). Offside receivers and passes under 5 m or over 45 m are excluded (D-040). The choice is a softmax over scores with temperature from the passer's passing attribute, sampled with the seeded RNG. Hold time is 0.6–2.2 s by distance to the nearest opponent (shorter for direct teams); if the best option has p < 0.6 the carrier waits and re-looks, up to 4 s. While holding he carries the ball forward if nobody is within 10 m, otherwise he shields it.
xT: coarse 12×8 grid of values (expected-threat concept from public football analytics). Document where the values come from when added.

## 7. Pressing
- **Triggers** (configurable): ball played to a full-back; back pass; carrier facing his own goal; ball near the touchline; poor first touch (later).
- **Assignment**: build a cost matrix of time-to-reach from candidate pressers to targets (carrier and his top-k passing options). Solve with the Hungarian algorithm, which gives stable, non-flickering assignments. The number of pressers scales with `pressingIntensity`.
- **Presser target**: a point on the carrier→goal line, biased to cut the carrier's best pass (cover shadow).

**As implemented in M5** (`behaviour/pressing.ts`, `behaviour/hungarian.ts`):
- **Triggers (D-045).** On reception: a back pass of more than 5 m, or a pass to a (inverted) full-back. Every tick: the carrier facing his own goal, or the ball within 6 m of a touchline. They are ignored when the ball is in the defenders' low block or their intensity is below 0.15. A trigger opens a 3.5 s window, refreshed by new triggers.
- **Pressers (D-044).** Without a trigger one player contains the ball. With one, round(lerp(1, 4, pressingIntensity)) press: the ball presser plus lane blockers for the carrier's best options.
- **Assignment (D-047).** Cost = time to reach − 0.4 s for keeping last tick's job + 1.5 s for centre-backs; GK and beaten players are excluded. Solved with the Hungarian algorithm every tick.
- **Target points.** The ball presser goes lerp(4, 1, intensity) m goal-side of the carrier, bent 40 % toward his best pass. Lane blockers stand on the carrier → receiver line, 3 m from the receiver.
- **Team shape.** While pressing, the team is in phase `press` and its defensive and midfield lines step up 6 · intensity m. This shows as a labelled block contribution.
- **Pressure and challenges (D-048, D-043).** An opponent within 3 m makes the carrier decide within 0.3 s. A presser in contact (≤ 1.3 m) for 0.5 s makes one seeded challenge, success ≈ 45 % ± pace. The loser of a challenge is "beaten" for 1.2 s.
- **Explanations.** Labels read, e.g., "Presses #4 (trigger: back pass): goal-side, screening the pass to #6" and "Blocks the passing lane to #6 (…) (cover shadow)".

## 8. Transitions
On a possession change: switch phase to TRANSITION_*, start the timer. When defending, the nearest `n(pressingIntensity)` players counter-press and the rest recover to block slots. When attacking, players with space behind the opposition line make forward runs.

**As implemented in M5** (`behaviour/transitions.ts`, D-046):
- **Turnovers.** Interceptions, tackles and loose-ball recoveries that change possession, not restarts.
- **Losers:** `transitionDefence` for 5 s. They counter-press with round(lerp(1, 5, intensity)) players; the rest take their positional targets.
- **Winners:** `transitionAttack` for 5 s, at directness ≥ 0.85. Attack-line players sprint to 15 m beyond the offside line while onside, else hold just onside. Pass leading then makes through balls into that space an option.
- **Assumptions.** The 5 s windows are a widely cited heuristic. Who makes the runs is a simplification (no midfield runners).

## 9. Easy vs hard

| Simple rules | Moderate algorithms | Postpone |
|---|---|---|
| Slots, block shift, compactness, width | Interception race, Hungarian pressing | Off-ball runs that *find* space |
| Role modifiers, phase FSM | Pass scoring with xT | Third-man runs, rotations |
| Arrive steering, ball kinematics | Voronoi → pitch control | Dribbling, 1v1, shooting, keeper |

Status (M6): distance-only Voronoi is implemented in `analysis/spaceControl.ts` and drawn as the "Space" overlay (D-052). It ignores speed, facing and the ball, so it shows who is *nearest*, not who would *arrive first*. Time-to-reach pitch control is still postponed. Every assumption in this document is listed in the in-app Assumptions dialog with its live config value (`engine/assumptions.ts`, D-053).

## 10. Reference situations (credibility tests)
Each becomes a scenario test plus a visual check:
1. 4-3-3, both full-backs inverted, both 8s advanced playmakers, build-up phase → two CBs in the first line, both inverted full-backs beside the pivot in the second line, 5 in the front line across all lanes ("2-3-5", matching the §2.3 role table; D-028).
2. Same team out of possession, mid-block → flat back four, compact 4-5-1 / 4-1-4-1.
3. Ball on the right touchline at halfway → defending team shifts toward the ball; the far-side winger is narrow.
4. False nine in possession → the striker's x is behind the opponents' defensive line, between their lines.
5. High press triggered by a back pass → ≥ 3 pressers assigned, defensive line steps up. (M5 scenario: pivot → right centre-back in midfield, away 4-4-2 at intensity 0.5 vs a 0.1 control.)

## 11. Determinism contract
`runSim(tactic, seed, N)` gives a byte-identical snapshot across runs. Tested in CI with a snapshot hash.
