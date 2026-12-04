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

**D-011 · 2026-12-04 · README.md is UTF-8/LF and is a real project README.** It was UTF-16LE/CRLF (git treated it as binary) and duplicated MASTER_PROMPT.md. *Accepted.*

**D-012 · 2026-12-04 · Formation presets are a neutral reference shape (roughly mid-block spacing), not a kickoff shape.** The positioning pipeline rescales slots relative to the back line, so presets must keep realistic line spacing. They still sit in the team's own half (x ≤ 0 in team frame, boundary inclusive) and the GK is the only slot near the goal. *Accepted.*

**D-013 · 2026-12-04 · Default roles for preset slots without an exact MVP role.** Wing-backs (3-5-2, 3-4-3) → Full-back (attacking). 4-2-3-1 double pivot → Pivot + Box-to-box. 4-4-2 wide midfielders → Traditional winger; front two → Advanced forward ×2. Central-midfield pairs in 4-3-3 / 4-1-4-1 → Box-to-box + Advanced playmaker. 3-5-2 front two → Advanced forward ×2. *Accepted.*

**D-014 · 2026-12-04 · Shirt numbers are drawn from a single canvas-generated texture atlas on an instanced quad, not drei `<Text>`.** `<Text>` fetches a font from a CDN by default and costs one draw call per label. *Accepted.*

**D-015 · 2026-12-04 · Determinism is guaranteed per JS runtime only.** `Math.sin/cos/exp` are not specified bit-exact across engines, so snapshot hashes are compared within one runtime (Node in tests). Cross-runtime reproducibility (A/B, URL sharing) must not depend on bit-identical floats. *Accepted (flagged for M4+).*

**D-016 · 2026-12-04 · leva is installed but unused until it is needed (M3), and will only be loaded behind `import.meta.env.DEV`.** *Accepted.*

**D-017 · 2026-12-04 · Extension of D-013: default roles for wide forwards and remaining midfield pairs.** 4-3-3, 4-2-3-1 and 3-4-3 wide forwards → Inverted winger. 4-1-4-1 wide midfielders → Traditional winger. 4-4-2 and 3-4-3 central pairs → Pivot + Box-to-box. Single strikers → Advanced forward (False nine is opt-in). *Accepted (chosen during M1; change freely, it is only a default).*

**D-018 · 2026-12-04 · Tests run through `scripts/vitest.mjs`, not bare `vitest`.** On Windows a lowercase drive letter in the cwd (common in VS Code terminals) makes Node load Vitest twice, and every suite fails with "Cannot read properties of undefined (reading 'config')". The wrapper re-launches Vitest from the canonical uppercase path. Neither `root` nor `--root` fixes it, because the CLI module itself is resolved through the lowercase path. *Accepted.*

**D-019 · 2026-12-04 · oxlint `react/immutability` is off for `src/render/**`.** R3F code mutates three.js objects (cameras, instance matrices) inside `useFrame`; invariant 4 requires exactly that. The rule stays on elsewhere. *Accepted.*

**D-020 · 2026-12-04 · Engine purity is enforced by lint.** An oxlint `no-restricted-imports` override on `src/engine/**` rejects react, three, @react-three/*, zustand and leva imports (verified with a probe file). *Accepted.*

**D-021 · 2026-12-04 · Camera transition is a dolly zoom on one perspective camera.** Edit → tactical: swap to the perspective camera at a near-orthographic pose (FOV 6°, matched framing), then animate tilt, FOV and distance. Tactical → edit: animate back, and swap to the orthographic camera at the end. Near/far planes scale with distance to avoid z-fighting at ~700 m. Tactical framing widens on narrow viewports. *Accepted.*

**D-022 · 2026-12-04 · Player i always occupies slot i; identity vs role.** Name, shirt number and attributes belong to the player and survive formation changes. The role belongs to the slot: changing formation resets every role to the new slot's default and clears position overrides (they were relative to the old shape). Slot 0 is always the goalkeeper and no outfield slot may be (enforced in the inspector and the save-file schema). *Accepted (M2).*

**D-023 · 2026-12-04 · Dragging only in the edit camera; the store is written once per drag.** The live drag preview lives in a render-local `LiveTokens` object (invariant 4) and is committed to `tacticStore` on pointer-up. A press becomes a drag only after 0.25 m of travel, so clicks never nudge slots. Escape aborts a drag. In the tactical camera, clicks select and drags orbit. *Accepted (M2).*

**D-024 · 2026-12-04 · Slot overrides are stored in the team frame and clamped to the pitch, not to the own half.** D-012's own-half rule applies to presets only; users may push a slot higher (e.g. a striker on the last line). *Accepted (M2).*

**D-025 · 2026-12-04 · Save format v1 and storage.** One `SavedTactic` (`app: 'tactix'`, `schemaVersion: 1`, `savedAt`) holds both teams: tactic, team parameters (defaults until M6, included now to avoid a v2 in M3), players, overrides and kits. Named saves live in one localStorage key, `tactix:saves`; saving with an existing name (case-insensitive) replaces it. Unreadable entries are kept and counted rather than deleted, and the app refuses to write over storage it cannot parse. No autosave. *Accepted (M2).*

**D-026 · 2026-12-04 · Default attributes are 0.6 pace / 0.6 passing for every player.** An assumption with no data behind it; leaves room to edit both ways. The inspector states that the engine reads them from M3 (pace) and M4 (passing). *Accepted (M2).*

**D-027 · 2026-12-04 · Duplicate shirt numbers within a team are warned about, not blocked.** Blocking would make swapping two numbers impossible without a temporary third number. Numbers must be integers 1–99. *Accepted (M2).*
