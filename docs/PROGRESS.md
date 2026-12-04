# TACTIX — Progress

_Last updated: 2026-12-04 (M2)_

## Current status
**Milestone 2 complete** (pending Aditya's visual sign-off; commits are made by Aditya). Players can be selected, dragged to new base slots in the edit view and edited in the inspector; setups save to localStorage and export/import as validated JSON.

**Next: Milestone 3 — Positioning engine + shape scrubber** (see ROADMAP.md). Not started; awaiting approval.

## Milestone log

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
- None blocking M2.

## Known issues / follow-ups
- Not automated: clicking a token in the tactical view (perspective picking); check by hand.
- Edit camera still has no pan/zoom, so precise drags on small laptop screens are coarse.
- Pace, passing and roles are stored but have no engine effect until M3/M4 (stated in the inspector).
- Loading a save replaces the current setup without an undo.
- Production bundle is ~1.18 MB minified (three + drei); consider code-splitting the 3D view in M6.
- `THREE.Clock` deprecation warning in the console comes from R3F 9 internals, not our code.
- On narrow viewports the tactical camera clips the near touchline corners by ~1 m; zoom out with the wheel.
- Numbers lie flat on tokens, so they foreshorten in the tactical view (readable on the near side). Billboarded numbers could come with M6 polish.
- Run tests with `npm run test`, not bare `npx vitest` (D-018).
