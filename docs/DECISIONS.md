# TACTIX — Decision Log

Format: ID · date · decision · why · status. New decisions are appended; superseded ones are marked, not deleted.

**D-001 · 2026-12-03 · Product is an explainable tactics simulator, not a drawing board or a game.** Drawing boards are a crowded market; computed, explainable behaviour is the differentiator. *Accepted.*

**D-002 · 2026-12-03 · React + R3F over raw three.js or Babylon.js.** TACTIX is a UI-heavy app with a 3D view. R3F integrates natively with React panels; Babylon's strengths (built-in physics, character tooling) aren't needed. *Accepted.*

**D-003 · 2026-12-03 · No physics engine.** Ground passes and interceptions are kinematic and analytic, which makes them more explainable and easier to tune. Revisit for aerial balls/deflections in match sim. *Accepted.*

**D-004 · 2026-12-03 · No ECS library.** 22 agents + 1 ball; plain typed arrays and pure functions suffice. *Accepted.*

**D-005 · 2026-12-03 · Engine is pure TS, deterministic, fixed timestep (20 Hz) with render interpolation.** Enables Node testing, reproducible replays and A/B comparison. *Accepted.*

**D-006 · 2026-12-03 · Five orthogonal team parameters replace the original 11 team instructions.** The original list overlapped and could contradict itself (e.g. high press + low block). Named presets are combinations of `blockHeight`, `pressingIntensity`, `widthInPossession`, `compactness`, `directness`. *Assumed accepted — revisit if needed.*

**D-007 · 2026-12-03 · Hybrid view in one renderer: orthographic top-down for editing, perspective tactical cam for playback.** Dragging in a perspective orbit view is imprecise; a second (2D) renderer would double the work. *Accepted.*

**D-008 · 2026-12-03 · Audience: personal/portfolio and tactics fans; desktop-first.** Coaches' needs (annotations, sharing, print) are deprioritised. *Assumed — revisit if needed.*

**D-009 · 2026-12-03 · Only pace and passing attributes in MVP.** Attributes the engine doesn't read would be decorative. *Accepted.*

**D-010 · 2026-12-03 · Tooling versions follow the current create-vite react-ts template (React 19.3, Vite 8, TypeScript 7, oxlint) + R3F 9 / Drei 10 / three r187.** Verified on 2026-12-03 that this combination installs, type-checks, runs Vitest 5 and builds. If any tool misbehaves under TypeScript 7, pin TypeScript 6 and record it here. *Accepted.*
