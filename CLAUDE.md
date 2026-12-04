# CLAUDE.md — TACTIX

Project instructions for Claude Code. Read this file fully at the start of every session, then read `docs/PROGRESS.md` to see where we are.

## What TACTIX is

An **explainable football tactics simulator** in the browser. The user designs a tactic (formation, player roles, a few team parameters). A deterministic, rule-based engine then computes how all 22 players position themselves and move: in response to the ball, the phase of play, pressing and passing.

- It is **not** a drawing board: positions are computed from rules, not drawn by the user.
- It is **not** a game: no score chasing, no real-time player control.
- Every behaviour must be **explainable**: for any player we can show why he is where he is.

Full product scope: `docs/PRD.md`. Engine design: `docs/SIMULATION_ENGINE.md`.

## Owner

Aditya is an engineering student (E&TC + CS minor). He is fluent in TypeScript/React/Python/Java/C++, interested in FC Barcelona and positional play. He develops on **Windows** in **VS Code** with Claude Code. Treat him as a technical collaborator: explain important decisions and challenge weak ones. Do not over-explain basics.

## Stack (pinned in package.json — do not add dependencies without asking)

- React 19 + TypeScript (strict) + Vite
- three.js + @react-three/fiber 9 + @react-three/drei 10
- Zustand 5 (config/UI state only)
- Tailwind CSS 4 (via `@tailwindcss/vite`)
- Vitest for unit tests
- zod (save-file validation), d3-delaunay (Voronoi), leva (dev-only tuning panel)
- **No backend. No physics engine. No ECS library.** See `docs/DECISIONS.md`.

## Architecture invariants (non-negotiable)

1. **`src/engine/` is pure TypeScript.** It must never import React, three, @react-three/*, zustand or any DOM API. It must be runnable and testable in Node.
2. **Determinism.** The engine never calls `Math.random()`, `Date.now()` or `performance.now()`. Randomness comes only from the seeded PRNG in `src/engine/sim/rng.ts`. The same tactic, seed and steps always give the same state.
3. **Fixed timestep.** The simulation advances in fixed ticks (default 20 Hz). The renderer interpolates between the previous and current snapshots.
4. **No per-frame data in React state or Zustand.** Per-frame positions are read from the engine snapshot inside `useFrame`, and mesh refs are mutated directly. React re-renders only on configuration and UI changes.
5. **Units and coordinates.** The engine works in **metres** on a **105 × 68 m** pitch with origin at the centre spot. World axes: +x is toward the away goal, +y is toward the top touchline in the top-down view. Each team's tactics are authored in a **team frame** in which that team always attacks +x. Home team: team frame = world frame. Away team: world = team frame **rotated 180°** (x → −x, y → −y). This is a rotation, not a reflection, so a right-back stays on his team's right. The only engine→scene mapping is `toScene()` in `src/render/coords.ts`.
6. **Explainability.** Target-position calculation returns its labelled contributions (base slot, block shift, role modifier, behaviour, constraint corrections), not just a final vector.
7. **Honesty about tactics.** Football heuristics (e.g. positional-play lane rules, counter-press windows) are modelled as configurable assumptions and labelled as such in code comments and the UI. Never present an invented rule as an established football principle.

## Directory layout

```
src/
  engine/        pure TS simulation (see docs/ARCHITECTURE.md)
  state/         zustand stores (config + UI only)
  render/        R3F scene, cameras, tokens, overlays, coords.ts
  ui/            panels, inspector, timeline, controls
  persistence/   zod schemas, localStorage, JSON import/export
  app/           App shell, layout
docs/            PRD, ARCHITECTURE, ROADMAP, SIMULATION_ENGINE, PROGRESS, DECISIONS
```

## Commands

```
npm run dev        # Vite dev server
npm run build      # type-check (tsc -b) + production build
npm run test       # vitest run
npm run test:watch # vitest
npm run lint       # oxlint
npm run typecheck  # tsc -b --noEmit (or equivalent)
```

The shell is Windows (PowerShell). Prefer npm scripts and cross-platform commands. Do not use bash-only syntax in scripts.

## Code standards

- `strict: true` plus `noUncheckedIndexedAccess` in tsconfig. No `any`. Avoid non-null `!` except for R3F refs.
- Engine functions: small, pure where practical, typed inputs/outputs, no hidden global state.
- Name tactical concepts as football people do (`blockHeight`, `halfSpace`, `pivot`), not abstractly.
- Errors: validate all external input (save files, URL data) with zod; fail loudly in dev, gracefully in the UI.
- Comments explain *why*, especially for simulation assumptions. Cite the assumption, e.g. `// ASSUMPTION: lateral shift factor 0.35 — tuned visually, not from data`.

## Testing

- Every engine module gets Vitest tests. Priorities: coordinate and mirroring maths, formation slots, target-position pipeline, ball kinematics, interception race, pass scoring, determinism (same seed → identical snapshot after N steps).
- Use **scenario tests**: a fixed start state plus assertions on tactical outcomes (e.g. "with an inverted full-back in build-up, the in-possession shape has 3 players in the first line").
- Rendering is verified by running the app and checking visually. Never claim a visual result works without having run it. If you cannot see it, say so and tell Aditya exactly what to check.

## How we work

- Work **one milestone at a time**, following `docs/ROADMAP.md`. Don't start the next milestone without Aditya's approval.
- Before coding a milestone: restate its scope, list the files you expect to create or change, and flag open questions.
- Commit in small, logical commits with clear messages (conventional style: `feat(engine): …`, `fix(render): …`, `docs: …`, `test: …`).
- Do not silently change scope. If something in the docs looks wrong, raise it, propose the change, and update `docs/DECISIONS.md` once agreed.
- Prefer the simplest thing that works and can be extended.

### End-of-milestone report (required)

1. What was implemented.
2. Files created or modified.
3. How to run and test it (exact commands, and what to look at in the browser).
4. Verification actually performed (commands run and their results).
5. Known issues and follow-ups.
6. Docs updated (`PROGRESS.md` always; others as needed).
