# TACTIX — Progress

_Last updated: 2026-12-04_

## Current status
**Milestone 1 complete** (pending Aditya's visual sign-off). Both teams render in any of the 6 presets on an accurate pitch; edit (ortho) and tactical (perspective) cameras switch with an animated transition.

**Next: Milestone 2 — Tactical editor** (see ROADMAP.md). Not started; awaiting approval.

## Milestone log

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
- Production bundle is ~1.18 MB minified (three + drei); consider code-splitting the 3D view in M6.
- `THREE.Clock` deprecation warning in the console comes from R3F 9 internals, not our code.
- On narrow viewports the tactical camera clips the near touchline corners by ~1 m; zoom out with the wheel.
- Numbers lie flat on tokens, so they foreshorten in the tactical view (readable on the near side). Billboarded numbers could come with M6 polish.
- Ortho edit camera has no pan/zoom yet (M2 adds drag; zoom may follow).
- Run tests with `npm run test`, not bare `npx vitest` (D-018).
