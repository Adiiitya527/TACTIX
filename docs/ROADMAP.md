# TACTIX — Roadmap

Rough pace: 10–15 h/week. Each milestone ends with a working, demonstrable state, and is approved before the next one starts.

## M0 — Research & architecture ✅
Product direction, stack evaluation, architecture, engine design, docs.

## M1 — Foundation: project, pitch, teams (~1–1.5 weeks)
- Scaffold Vite + React + TS (strict) + R3F + Drei + Zustand + Tailwind + Vitest. Scripts: dev, build, test, lint, typecheck.
- Engine foundations: `vec2`, `pitch`, `frames` (team ↔ world), `model/types`, `formation/presets` (6 presets), `sim/rng`.
- Tests: vec2 maths, frame rotation (away right-back ends up on the correct world side), preset validity (11 slots, 1 GK, all inside the pitch, in the team's own half for kickoff shape).
- Render: `coords.ts` + test; pitch with accurate geometry markings and stripes; both teams rendered as tokens in chosen presets; edit (ortho) and tactical (perspective) cameras with animated switch.
- UI shell: dark layout (left panel, centre pitch, right inspector placeholder, bottom bar), formation picker per team.
- **Done when:** both teams show correctly oriented formations, cameras switch smoothly, `npm run build` and `npm run test` pass, and docs are updated.

## M2 — Tactical editor (~1.5 weeks)
Selection; drag on the ground plane in edit camera (orbit disabled while dragging); slot overrides; player inspector (name, number, role, pace, passing); save/load localStorage; JSON import/export with zod.

## M3 — Positioning engine + shape scrubber (~2 weeks) ⭐ first demo
Positioning pipeline with contributions; block shift; phase selection by ball position; role modifiers for the MVP role set; constraints; arrive steering; fixed-timestep runner + interpolation; draggable ball in scrub mode; overlays: lines, hull. Reference situations 1–4 pass as tests.

## M4 — Ball, passing, interceptions (~2 weeks)
Ball states and kinematics; interception race; pass scoring with xT; carrier decision timing; possession changes; play/pause/step/speed/seed controls; passing-lanes overlay.

## M5 — Pressing & transitions (~1.5 weeks)
Press triggers; Hungarian assignment; presser targets with cover shadow; counter-press and counter-attack windows; pressing-arrows overlay. Reference situation 5 passes.

## M6 — Explainability, analysis, polish, deploy (~1.5 weeks)
"Why" inspector arrows; Voronoi overlay; Assumptions panel; team-parameter presets; visual polish; performance pass; Vercel deploy.

## Post-MVP
Tactical linter → A/B comparison → scenario lab → metrics strip → URL sharing → real-data validation → simplified match sim → grounded LLM commentary → low-poly animated players.
