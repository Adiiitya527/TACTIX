# TACTIX — Progress

_Last updated: 2026-12-05 (M6)_

## Current status
**Milestone 6 complete: the MVP is complete** (pending Aditya's visual sign-off and the Vercel deploy; commits are made by Aditya). The simulator now explains itself:
- Select a player in Scrub or Simulate to see "Why here?". Coloured arrows on the pitch and a list in the inspector break his target into base slot, team shape, role, constraints and behaviour.
- A "Space" overlay shows distance-only Voronoi cells, and the status pill shows each team's share.
- A "Model assumptions" dialog lists every modelling assumption with its live config values and decisions.
- Each team card has a Style section with 4 presets and 5 parameter sliders.

**Next:** post-MVP. Nothing is planned in ROADMAP.md yet; awaiting Aditya's direction.

## Milestone log

### M6 — Explainability, presets, polish, deploy ✅ (2026-12-05)
- Engine:
  - `formation/teamPresets.ts`: 4 presets, `matchingPreset` (D-050). `tactic.withParams` clamps the values to [0, 1].
  - `analysis/spaceControl.ts`: Voronoi cells clipped to the pitch, plus area share (D-052).
  - `analysis/why.ts`: `whyChain` turns the contributions into display steps (D-051).
  - `assumptions.ts`: a catalogue of 16 assumptions with config paths and decision ids (D-053).
  - Every role now has a one-line `description`.
- State: `tacticStore.setParams` and `applyTeamPreset`. `uiStore` adds the `voronoi` overlay and `assumptionsOpen`.
- Render:
  - `WhyArrows`: chained arrows coloured by source, a base-slot marker, and a faint line from the player to his target.
  - `VoronoiOverlay`.
  - Shared `arrows.ts`, which PressArrows now uses too.
  - `simHost` publishes the selected player's "why" (throttled) and the space share.
  - The Scene is lazy-loaded. `?perf` shows an FPS panel (D-054).
- UI:
  - `TeamParamsPanel`: preset buttons, a summary or "Custom mix" note, 5 stacked sliders.
  - The shared `Slider` component.
  - `WhyBreakdown` in the inspector.
  - `AssumptionsDialog`: modal, Escape closes it, and the hotkeys are blocked while it is open.
  - A "Space" overlay toggle with tooltips.
  - Polish: clearer active state on the overlay buttons; page title and meta description; "Loading pitch…" fallback.
- Deploy prepared, not run (D-055): `vercel.json`, `engines.node`, a README section. The README was converted to UTF-8.
- Tests: 357 passing (22 new):
  - Presets, including the scenario "a gegenpress back line is > 10 m higher than a low block's, and the low block is more compact".
  - `withParams`.
  - Voronoi: the cells tile the pitch, cells are nearest to their owner, a symmetric start gives 50/50, and pushing up raises the share.
  - `whyChain`.
  - The assumptions catalogue: paths resolve and decision ids exist.
  - The store preset actions.
  - The simulate suite got a 30 s timeout, because it hit 5 s under parallel load.
- Verified in headless Chrome over CDP (dev and production preview):
  - Gegenpress highlights and sets the sliders to 85/95/60/80/70.
  - Space overlay in edit mode.
  - Scrub "Why here?" for Home #2 (Base slot → Team shape 5.6 m → Role 17.6 m), with arrows on the pitch.
  - The pill shows "Space control Home x % · Away y %".
  - The Assumptions dialog shows groups, live values and D-ids. Escape closes it and keeps the selection.
  - Simulate with every overlay on keeps 19.9 ticks/s.
  - The production build mounts the lazy Scene chunk.
  - Screenshots reviewed.
  - The only console message is R3F's THREE.Clock deprecation warning.

### M5 — Pressing & transitions ✅ (2026-12-04)
- Engine:
  - `behaviour/hungarian.ts`: Hungarian assignment with potentials and deterministic ties.
  - `behaviour/pressing.ts`: triggers (D-045), press window, presser count from pressing intensity (D-044), Hungarian assignment of the ball presser + lane blockers with stability and centre-back costs (D-047), cover-shadow target points, contact and seeded challenges with beaten players (D-043).
  - `behaviour/transitions.ts`: turnover windows, counter-attack directness and runs beyond the line (D-046).
  - `positioning/pipeline.ts`: phase override (press / transition) and a labelled line step-up while pressing.
  - `sim/step.ts`: wires it all in. The snapshot gains `press`, `pressAssignments`, `contact`, `beaten` and `turnover`. New events: `tackled` and `evaded`.
  - Pressure: the carrier decides sooner but keeps his patience (D-048).
  - Interception race: body block / duel distance and momentum (D-049).
- Render/UI:
  - "Pressing" overlay: red arrow for the ball presser, amber for lane blockers, from each presser to his assigned point.
  - The status pill shows the running press (e.g. "Away pressing: back pass · 3 pressers") and challenge events.
- Tuning, 5 seeds × 2 min, 4-3-3 vs 4-4-2, defaults:
  - ≈ 69 % of passes completed (168 / 242), mean chosen p ≈ 0.79.
  - 55 interceptions in 10 simulated minutes (≈ 2.75 per team per minute).
  - 18 challenges: 7 tackles won, 11 evaded.
  - Home possession 38–63 % by seed (M4 had one seed at 99 %).
  - A press (triggered or counter) is running on ≈ 74 % of ticks.
- Tests: 335 passing (62 new):
  - Hungarian (incl. brute force on 60 random matrices).
  - Triggers, press state, presser count, target points, assignment (optimality, CB penalty, beaten, stability), challenges (deterministic, ≈ 45 % success).
  - Transitions.
  - Race body-block and momentum.
  - Reference situation 5 scenario.
  - Simulate guards: tackles and evasions occur, situational triggers fire, possession shared, turnover windows, assignments only for the defending team.
  - Event and press text.
- Verified in headless Chrome over CDP:
  - The Pressing toggle exists. A triggered press with 3 pressers appears at 0:03 on seed 1. The status pill reads "Away pressing: carrier facing his own goal · 3 pressers". The presser labels explain the trigger and cover shadow.
  - A tackle happens by 0:15, followed by "Away counter-pressing · 3 pressers" and Home in attacking transition.
  - Screenshots reviewed in the edit and tactical cameras.

### M4 — Ball, passing, interceptions ✅ (2026-12-04)
- Engine:
  - `kinematics/ball.ts`: constant-deceleration ground ball (launch speed for a target arrival speed, rolling, time to roll).
  - `kinematics/interception.ts`: time to reach (accelerate then cruise) and the analytic race along a pass, including the receiver meeting the ball (D-036).
  - `analysis/xt.ts`: hand-made 12 × 8 xT-style surface, labelled as such (D-037).
  - `behaviour/passing.ts`: option scoring (p, xT, progression, lines broken, risk), offside exclusion, seeded softmax choice, hold time (D-040–D-042).
  - `behaviour/possession.ts`: the ball state machine (controlled → in flight → received / intercepted / loose; out of play → restart) and ball behaviours (receiver meets the pass, threatened defender attacks the lane, loose-ball chasers, restart taker, carrier carries or shields), recorded as `behaviour` contributions.
  - `sim/step.ts` takes a scrub or simulate control; the snapshot now carries possession, pass, decision tick, pass options, last event and the RNG state. `FixedStepRunner.stepOnce`.
- Render/UI: Edit | Scrub | Simulate modes; Play/Pause (Space), Step, speed 0.25–4×, seed field, Reset; passing-lanes overlay coloured by p (also in scrub, from the player nearest the ball); canvas status pill with clock, possession, phases and the last ball event in words.
- Tuning (all in `config.ts`): over 5 seeds × 2 min, chosen passes average p ≈ 0.87 and 70–90 % are completed; no stuck states over 10 simulated minutes on 5 seeds × 3 formation pairings.
- Tests: 273 passing (57 new: ball kinematics, race, xT, pass scoring and choice, ball state machine, behaviours, simulate scenarios incl. same-seed determinism after 1 minute, event text).
- Verified in headless Chrome over CDP, 13 scripted checks: simulate runs at 20 Hz, status pill text, pass options present, pause freezes, Step = exactly one tick, Space toggles, 4× ≈ 79 ticks/s, same seed → identical match after 600 ticks in the browser, different seed differs, scrub still works, edit hides status. Screenshots reviewed (lanes colouring, pass in flight).


### M3 — Positioning engine + shape scrubber ✅ (2026-12-04)
- Engine:
  - `config.ts`: all tunable numbers, labelled as assumptions.
  - `positioning/`: phase from ball position with hysteresis, block shape (line height, compactness, lateral shift), opponent view (lines and offside limit from the previous tick, D-030), 11 role modifiers, constraints (max depth, offside, bounds, spacing), and `computeTeamTargets` returning labelled contributions that sum to the target (D-033).
  - `kinematics/steering.ts`: arrive steering with pace-derived speed and acceleration, discrete-time braking with no overshoot (D-034), rate-limited facing.
  - `sim/step.ts` and `sim/runner.ts`: a pure tick with anti-jitter retargeting, `FixedStepRunner` (accumulator, prev/current, alpha, step cap) and `runSim`. `Snapshot.targets` carries every player's target with its contributions.
  - `analysis/metrics.ts`: depth grouping into lines, convex hull, area.
- Render:
  - `render/sim/simHost` (module singleton) and `SimDriver` (advances the runner and interpolates positions and facings in `useFrame`).
  - Draggable ball in scrub mode. Orbit controls pause during a ball drag (`makeDefault`).
  - Lines and hull overlays in kit colours, rebuilt from live positions into fixed-capacity buffers, working in both modes.
- UI: the bottom bar has Mode [Edit | Scrub], Ball possession [Home | Away], Reset, a live phase label per team, Lines/Hull toggles and the camera switch. The canvas hint text follows the mode.
- Reference situations 1–4 pass as scenario tests (`positioning/referenceSituations.test.ts`). Situation 1 is a 2-3-5 (D-028). Situation 5 needs pressing (M5).
- Tests: 216 passing (67 new: metrics, phase, block, context, pipeline, steering, step/runner/determinism, reference situations, overlay geometry).
- Verified in headless Chrome over CDP, 15 scripted checks:
  - No runner runs in edit mode; scrub starts it.
  - Phase labels for 4 ball/possession setups.
  - The ball drags in both cameras, the tactical camera does not orbit during a ball drag, and an empty-pitch drag still orbits.
  - The defending team shifts toward a touchline ball.
  - Leaving scrub stops the runner.
  - Screenshots reviewed.

### M2 — Tactical editor ✅ (2026-12-04)
- Engine: `TeamTactic` / `PlayerSetup` model, `formation/tactic.ts` (create, change formation, overrides, player edits, duplicate numbers), overrides applied in `worldSlots` / `createInitialSnapshot`, `playerId` ↔ `playerRef` (D-022, D-024).
- Selection: click a token (either camera), click empty pitch or press Escape to clear; accent ring follows the selected token.
- Drag: edit camera only, ground-plane raycast, 0.25 m threshold, Escape aborts, store written once on release (D-023). Instance matrices are now written in `useFrame` from render-local `LiveTokens` when dirty.
- Inspector: name, number (1–99, duplicate warning), role (GK slot locked), pace, passing, base position with reset; per-team "Reset positions".
- Persistence: zod `SavedTactic` v1 (both teams, params, players, overrides, kits), named saves in `tactix:saves`, JSON export/import with readable errors (D-025).
- Tests: 149 passing (32 new: tactic updates, overrides in snapshot, drag maths, fromScene, stores, schema, storage).
- Verified end-to-end in headless Chrome over CDP: 16 scripted checks (select, home/away drags incl. frame rotation, click-not-drag, inspector edits and validation, GK lock, save → formation change → load, invalid and valid import, Escape).

### M1 — Foundation ✅ (2026-12-04)
- Scaffold: Vite 8 + React 19.3 + TypeScript 7 (strict, noUncheckedIndexedAccess) + R3F 9 / drei 10 / three r187 + Zustand 5 + Tailwind 4 + Vitest 5 + oxlint.
- Engine: `vec2`, `pitch` (FIFA dimensions, 5 lanes), `frames` (away = 180° rotation), `model/types`, `model/roles`, `formation/presets` (6 presets, D-012/D-013/D-017), `formation/slots`, `sim/rng` (mulberry32), `sim/initial`.
- Render: `coords.ts` (`toScene`, heading → yaw), pitch markings as one ribbon mesh, mowing stripes, goal frames, 22 instanced tokens (4 draw calls), camera rig with dolly-zoom transition (D-021).
- UI: dark three-column shell, formation picker per team, inspector placeholder, playback-bar placeholder, Edit/Tactical switch, `C` hotkey.
- Tests: 117 passing (engine maths, frames, presets, rng, coords, markings geometry, camera pose, stores).
- Visually verified in headless Chrome (software WebGL): orientation, right-backs, formation switching, both cameras, mid-transition frame.

### M0 — Research & architecture ✅ (2026-12-03)
- Product evaluation and direction (PRD.md)
- Architecture and directory structure (ARCHITECTURE.md)
- Engine design (SIMULATION_ENGINE.md)
- Decision log (DECISIONS.md)
- Stack verified to install/build/test together (D-010)

## Open questions
- Chosen by Claude without a confirmed answer: D-028 (2-3-5 ref situation), D-029 (scrub mode + possession toggle), D-035 (simulate starts with the home GK), D-036 (physical pass outcomes with receiver meet point), D-041 (turnover cost and patience), and all of M5: D-043 to D-049 (tackle model, what pressing intensity drives, triggers, transition windows, assignment costs, pressure, race corrections). All of M6: D-050 to D-055 (preset values, how "why" is shown, distance-only Voronoi, read-only assumptions dialog, lazy scene, deploy left to Aditya). Please confirm or redirect.

## Known issues / follow-ups
- No shots or goals (PRD scope), no fouls, no dribbling past a man: a challenge is a single seeded roll (D-043).
- Turnovers are probably too frequent compared with real football (≈ 2.75 interceptions per team per minute), so a press runs on ≈ 74 % of ticks, mostly as counter-presses. Not retuned in M6.
- Lane blockers can be sent on long runs (up to ~30 m) when they are the cheapest option; there is no cap on run length and no cost for leaving the shape yet.
- Phases and press arrows switch one tick (50 ms) after a turnover, because phases are decided from the previous snapshot. Invisible in practice.
- The race still assumes straight-line runs without turning. Estimate and outcome now agree in aggregate (D-049), but single passes can still surprise.
- Restarts are generic (D-038): no throw-in/corner/goal-kick shapes.
- Players may overrun a touchline by ~2–2.5 m when they sprint after a ball going out and fetch it for the restart (allowed; tested ≤ 3 m).
- Changing the seed while paused restarts the match and resumes nothing; press Play.
- Shape tuning:
  - In build-up the team is very long in possession: about 40 m between the second line and the front five in reference situation 1, because compactness applies only out of possession.
  - A default box-to-box 8 can end up alone between the lines.
  - Not tuned in M6. Use the presets (higher compactness), or add an in-possession max depth later.
- The traditional winger does not track the full-back (no man-marking).
- No collision avoidance between opponents: tokens of different teams can overlap (e.g. a striker on a centre-back's spot).
- §2.4 lane heuristics deferred (D-032). "Max line gap" exists only as an out-of-possession max depth.
- **Vercel deploy not done yet**: run `npx vercel` (preview) then `npx vercel --prod` (D-055).
- **60 fps on a real GPU is unverified.** Headless Chrome with software GL keeps 20 ticks/s with every overlay on. There, script time is ~36 % of wall time in the dev build, so frame rate under software GL is not representative. Open `/?perf` with all overlays on and check the FPS panel.
- "Why here?" is empty in edit mode, because no runner exists. The inspector says so.
- The Voronoi share ignores speed and the ball (D-052). It is not pitch control.
- leva is still unused (D-016). The assumptions dialog is read-only.
- Not automated: clicking a token in the tactical view (perspective picking); check by hand.
- Edit camera still has no pan/zoom, so precise drags on small laptop screens are coarse.
- Loading a save replaces the current setup without an undo.
- Bundle: app chunk 412 kB + lazy Scene chunk 965 kB (257 kB gzip), mostly three + drei.
- `THREE.Clock` deprecation warning in the console comes from R3F 9 internals, not our code.
- On narrow viewports the tactical camera clips the near touchline corners by ~1 m; zoom out with the wheel.
- Numbers lie flat on tokens, so they foreshorten in the tactical view. Billboarded numbers are a possible polish item.
- Run tests with `npm run test`, not bare `npx vitest` (D-018).
