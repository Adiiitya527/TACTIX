# Claude Code prompts for TACTIX

## 1. Master prompt (paste at the start of the first Claude Code session)

```
You are joining TACTIX, an explainable 3D football tactics simulator, as my technical collaborator.

Before doing anything else:
1. Read CLAUDE.md in full. Its architecture invariants and working rules are binding.
2. Read every file in docs/: PRD.md, ARCHITECTURE.md, SIMULATION_ENGINE.md, ROADMAP.md, DECISIONS.md, PROGRESS.md.
3. Reply with a short summary (max ~15 lines) of: what TACTIX is, the architecture invariants, and the exact scope of Milestone 1. Then list anything in the docs you think is wrong, risky or ambiguous. Do not write code yet. Wait for my confirmation.

After I confirm, implement Milestone 1 only, as defined in docs/ROADMAP.md:

A. Scaffold
- The repo already contains CLAUDE.md, README.md, docs/ and git config files. Scaffold the Vite react-ts app WITHOUT overwriting them: run `npm create vite@latest` into a temporary folder, move the generated files into the repo root, merge .gitignore, then delete the temp folder. Remove the template's demo content (counter, logos, hero image, demo CSS).
- Install exactly the stack in CLAUDE.md: three, @react-three/fiber, @react-three/drei, zustand, zod, d3-delaunay; dev: @types/three, @types/d3-delaunay, vitest, tailwindcss, @tailwindcss/vite, leva. No other dependencies without asking me.
- tsconfig: add "strict": true and "noUncheckedIndexedAccess": true explicitly.
- package.json scripts: dev, build, test (vitest run), test:watch, lint, typecheck. All must work in Windows PowerShell.
- Configure Tailwind 4 via the Vite plugin. Set a dark base theme.

B. Engine foundations (src/engine, pure TS, with tests next to each file)
- geometry/vec2.ts, geometry/pitch.ts (105×68 m, origin at centre, the 5 vertical lanes), geometry/frames.ts (team↔world; away team = 180° rotation).
- model/types.ts (types from ARCHITECTURE.md; you may leave behaviour-related fields minimal for now).
- formation/presets.ts: 4-3-3, 4-2-3-1, 4-4-2, 3-4-3, 3-5-2, 4-1-4-1 as 11 slots each, in team frame metres, each slot with a default role from the MVP role list.
- sim/rng.ts: mulberry32 seeded PRNG.
- Tests: vec2 maths; frames (an away right-back appears on the correct world side, round-trip team→world→team is identity); every preset has 11 slots, exactly 1 GK, all slots inside the pitch and in their own half; rng is reproducible for a given seed.

C. Rendering (src/render)
- coords.ts with toScene() exactly as in ARCHITECTURE.md §3, plus a unit test.
- Pitch: accurate markings built from geometry (touchlines, halfway line, centre circle, penalty areas, goal areas, penalty spots and arcs, corner arcs), subtle mowing stripes, goals as simple frames. Use FIFA-standard dimensions.
- Both teams as tokens (puck + number + facing wedge), clearly distinct colours, home attacking +x. Use instancing where sensible.
- Cameras: orthographic top-down edit camera, and a perspective tactical camera (tilted, orbit/zoom), with a smooth animated transition when switching. Keyboard shortcut to toggle.
- No post-processing. Keep it fast on an integrated GPU.

D. UI shell (src/app, src/ui, src/state)
- Dark, premium layout: left panel (team + formation picker for each team), centre pitch, right inspector placeholder, bottom bar placeholder for playback.
- Zustand stores per ARCHITECTURE.md §5 (only what M1 needs).

Working rules for this milestone:
- Make a task list first and keep it updated.
- Commit in small logical commits (conventional commit messages).
- After each step, run `npm run typecheck`, `npm run test` and `npm run lint`, and fix failures before moving on.
- Never claim something renders correctly unless you verified it. If you cannot see the browser, tell me exactly what to check visually (orientation of each team, right-backs on the correct side, camera transitions).
- If you hit a decision not covered by the docs, ask me. Do not choose silently. Record agreed decisions in docs/DECISIONS.md.

When Milestone 1 is complete, stop. Update docs/PROGRESS.md, and give me the end-of-milestone report defined in CLAUDE.md. Do not start Milestone 2.
```

## 2. Prompt template for later milestones

```
Read CLAUDE.md and docs/PROGRESS.md, then the ROADMAP.md entry for Milestone <N> and the relevant sections of SIMULATION_ENGINE.md / ARCHITECTURE.md.

1. Restate Milestone <N>'s scope, list files you expect to create/modify, and raise any concerns or open questions. Wait for my go-ahead.
2. Then implement it with a task list, small commits, and typecheck/test/lint after each step.
3. Add or extend tests for every engine change, including the reference situations in SIMULATION_ENGINE.md §10 that apply to this milestone.
4. Stop at the end of the milestone, update docs (PROGRESS.md always; DECISIONS.md for any agreed change), and give the end-of-milestone report.
```

## 3. Useful one-liners during development

- Review: `Review the changes since the last milestone commit against CLAUDE.md's invariants. List violations only.`
- Engine check: `Show me that src/engine has no imports from react, three, @react-three, zustand or DOM APIs.`
- Determinism check: `Write/extend a test proving runSim(tactic, seed, 600) gives an identical snapshot across two runs.`
