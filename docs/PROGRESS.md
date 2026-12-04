# TACTIX — Progress

_Last updated: 2026-12-04 (M4)_

## Current status
**Milestone 4 complete** (pending Aditya's visual sign-off; commits are made by Aditya). Simulate mode plays on its own: the carrier scores his passing options (interception race → p, xT, lines broken, risk), picks one with the seeded RNG, and the ball really travels; it can be received, intercepted, run loose or go out of play. Play/pause/step/speed/seed controls and a passing-lanes overlay are in.

**Next: Milestone 5 — Pressing & transitions** (see ROADMAP.md). Not started; awaiting approval.

## Milestone log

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
- Chosen by Claude without a confirmed answer: D-028 (2-3-5 ref situation), D-029 (scrub mode + possession toggle), D-035 (simulate starts with the home GK), D-036 (physical pass outcomes with receiver meet point), D-041 (turnover cost and patience). Please confirm or redirect.

## Known issues / follow-ups
- No tackles, shots or goals (D-039, PRD scope): a team can keep the ball for long spells (one seed had home at 99 % possession over 2 min). M5 pressing should fix the balance.
- The race assumes players start from rest; estimate vs outcome still differ (some p ≈ 0.9 passes get cut out). Good enough for decisions; revisit with velocity-aware time-to-reach if it matters.
- Restarts are generic (D-038): no throw-in/corner/goal-kick shapes.
- Players may overrun a touchline by up to ~1 m while braking after a ball on the line (allowed, tested ≤ 2 m).
- Changing the seed while paused restarts the match and resumes nothing; press Play.
- Shape tuning:
  - In build-up the team is very long in possession: about 40 m between the second line and the front five in reference situation 1, because compactness applies only out of possession.
  - A default box-to-box 8 can end up alone between the lines.
  - Tune in M6, or add an in-possession max depth.
- Out-of-possession "first presser" roles only lean toward the ball; real pressing is M5. The traditional winger does not track the full-back.
- No collision avoidance between opponents: tokens of different teams can overlap (e.g. a striker on a centre-back's spot).
- §2.4 lane heuristics deferred (D-032). "Max line gap" exists only as an out-of-possession max depth.
- Team parameters (block height, compactness, width) are read by the engine but there is no UI to edit them yet (team-parameter panel and presets are M6 per ROADMAP).
- The contributions ("why") are in every snapshot but not shown in the UI until the M6 inspector.
- leva is still unused (D-016); the config is tuned in code for now.
- Not automated: clicking a token in the tactical view (perspective picking); check by hand.
- Edit camera still has no pan/zoom, so precise drags on small laptop screens are coarse.
- Loading a save replaces the current setup without an undo.
- Production bundle is ~1.32 MB minified (three + drei); consider code-splitting the 3D view in M6.
- `THREE.Clock` deprecation warning in the console comes from R3F 9 internals, not our code.
- On narrow viewports the tactical camera clips the near touchline corners by ~1 m; zoom out with the wheel.
- Numbers lie flat on tokens, so they foreshorten in the tactical view. Billboarded numbers could come with M6 polish.
- Run tests with `npm run test`, not bare `npx vitest` (D-018).
