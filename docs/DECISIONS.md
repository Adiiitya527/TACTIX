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

**D-028 · 2026-12-04 · Reference situation 1 is a "2-3-5", not a "3-2-5".** The old wording (first line of 3 = two CBs + pivot/IFB) contradicted the role table, where inverted full-backs move into the half-space *beside the pivot*. With both full-backs inverted the build-up shape is two CBs, then IFB-pivot-IFB, then five forwards. The scenario sets both 8s to Advanced playmaker so the two half-spaces in the front line are filled. SIMULATION_ENGINE.md §10 updated. *Chosen by Claude during M3 (the question dialog was skipped); revisit if you prefer 3-2-5.*

**D-029 · 2026-12-04 · Scrub mode is a separate mode with a manual possession toggle.** The bottom bar has Mode [Edit | Scrub]. In Edit, players stand on their base slots and slots can be dragged. In Scrub the engine runs, the ball can be dragged (in either camera) and Possession [Home | Away] decides which team is in possession, because there is no ball logic until M4. Slot dragging is disabled while scrubbing, so a drag never has two meanings. *Chosen by Claude during M3; revisit if needed.*

**D-030 · 2026-12-04 · Opponent-aware rules read the opponents' positions from the previous tick.** Offside limit, opponent defensive and midfield lines are computed from the snapshot being stepped, so both teams see the same state and the result does not depend on which team updates first. It costs one tick (50 ms) of lag, which is invisible. *Accepted (M3).*

**D-031 · 2026-12-04 · Scrubbing starts from the base slots and tactic edits apply live.** Entering scrub mode builds a fresh runner from the initial snapshot; Reset does the same and puts the ball on the centre spot. Changing a formation, role or parameter while scrubbing does not reset: the next tick reads the new tactic and players walk to their new targets. Leaving scrub mode drops the runner. *Accepted (M3).*

**D-032 · 2026-12-04 · Positional-play lane heuristics (§2.4) are deferred.** Role modifiers alone already produce five lanes in reference situation 1, and soft pushes would add tuning parameters without a failing scenario to justify them. Revisit when a scenario needs them (likely with rotations post-MVP). *Accepted (M3).*

**D-033 · 2026-12-04 · Contributions: the first is the absolute base slot, the rest are displacements.** Their sum is the target (tested for every formation and phase). The goalkeeper skips the outfield block shift; his role modifier places him directly. Per-player constraints (max depth out of possession, offside in possession, pitch bounds) come before team spacing, and spacing is followed by a final bounds clamp, each as its own labelled contribution. *Accepted (M3).*

**D-034 · 2026-12-04 · Arrive steering uses the discrete-time stopping speed and never passes its target.** The braking speed solves v² + a·dt·v − 2·a·d = 0, so players stop on the target within the acceleration cap. If a step would still carry him past (millimetres, on the last braking tick), the position is clamped to the target and the next tick's snap stops him. Targets are re-adopted every 4 ticks and only when they moved more than 0.5 m (anti-jitter, §3). *Accepted (M3).*

**D-035 · 2026-12-04 · Simulate is a third mode and starts with the home goalkeeper on the ball.** Modes are Edit | Scrub | Simulate. A simulation opens with every player on his base slot and the home GK in possession (build-up from the back). Default seed 1; changing the seed (Enter or blur) or pressing Reset restarts the match from that state. Space plays/pauses. Speeds 0.25×–4× (4× is near the 5-steps-per-frame cap at 60 fps). *Chosen by Claude during M4; revisit if needed.*

**D-036 · 2026-12-04 · Pass outcomes are physical; the interception race is the estimate.** The ball really rolls (constant deceleration), and each tick the first player of either team within control range of the ball's path takes it. The analytic race (§5) estimates p, which drives the decision and the passing-lanes overlay. To keep estimate and outcome consistent: the receiver takes part in the race and comes to meet the ball at the first point he can reach before it (opponents can only intercept before that point); he also wins a same-tick tie; and the opponent the race names as the threat only starts for the lane after the same reaction delay the race assumes. *Chosen by Claude during M4 (first version without these rules gave ~50 % completion with p ≈ 0.75 estimated).*

**D-037 · 2026-12-04 · xT values are a hand-made smooth surface, not a published grid.** The concept (expected threat, public football analytics) is used; the 12 × 8 values come from a formula that grows toward the opponent goal and its centre with roughly the published scale. We did not reproduce published fitted numbers from memory. Replace with a sourced grid if one is added, and cite it. *Accepted (M4).*

**D-038 · 2026-12-04 · Simplified restarts.** A ball crossing any line goes out of play at the crossing point and the other team restarts: their nearest player fetches it and plays on. No distinction between throw-ins, corners and goal kicks, no 9.15 m retreat, no goals (shooting is out of MVP scope). *Accepted (M4).*

**D-039 · 2026-12-04 · No tackles in M4.** Possession changes only through the ball: interceptions, loose balls and restarts. A carrier cannot be dispossessed while holding; pressure only shortens his decision time. Pressing and ball-winning arrive in M5. *Accepted (M4); superseded by D-043 in M5.*

**D-040 · 2026-12-04 · Receivers in an offside position are not pass options.** Judged when the pass is chosen, from the receiver's position against the offside limit (second-last opponent / ball / halfway, from the previous tick). *Accepted (M4).*

**D-041 · 2026-12-04 · Pass scoring: turnover cost includes our own threat; carriers are patient.** §6 sets risk = (1 − p) · turnoverCost(carrier zone). With only the opponent's xT as cost, a 25 % pass toward the box outscored a safe square pass. Risk is now (1 − p) · weight · (our xT here + opponent xT here), with weight from directness. A carrier whose best option has p < 0.6 re-looks every 0.25 s for up to 4 s after getting the ball before he must pass. Progression weights were lowered (0.0005–0.002 per metre). Measured over 5 seeds × 2 min: chosen passes average p ≈ 0.87, completion ≈ 70–90 %. *Chosen by Claude during M4; all numbers are tuning assumptions in config.ts.*

**D-042 · 2026-12-04 · What the attributes do (D-009).** Pace sets top speed and acceleration, so it affects positioning, chasing and every interception race. Passing sets pass firmness (arrival speed 7–11 m/s, so better passers' balls spend less time exposed) and decision temperature (better passers pick the best option more consistently). *Accepted (M4).*

**D-043 · 2026-12-04 · Tackles: one seeded challenge after half a second of contact.** A defender who stays within 1.3 m of the carrier for 0.5 s makes one challenge, decided with the seeded RNG: success 0.45 + 0.2 · (presser pace − carrier pace), clamped to 0.05–0.95. A win gives him the ball (event `tackled`) and the dispossessed carrier cannot press for 1.2 s. A loss (event `evaded`) puts the presser out of the press for 1.2 s ("beaten"). No fouls, no 50/50 loose balls. *Chosen by Claude during M5; all numbers are tuning assumptions in config.ts. Supersedes D-039.*

**D-044 · 2026-12-04 · What `pressingIntensity` drives.** It sets:
- How many players press. One player always contains the ball. A triggered press commits round(lerp(1, 4, intensity)); a counter-press commits round(lerp(1, 5, intensity)). At the default 0.5 that is 3 for both.
- How close the ball presser goes: lerp(4, 1, intensity) m goal-side of the carrier.
- How far the defensive and midfield lines step up while pressing: 6 · intensity m (capped at the out-of-possession max line height).
- Whether triggers count at all: below 0.15 they are ignored.

It does not change the block shape otherwise. *Chosen by Claude during M5.*

**D-045 · 2026-12-04 · Press triggers and their window.** The triggers fall into two groups:
- **On reception:** a back pass (the receiver is more than 5 m behind the pass origin, in the attacking team's frame) and a pass to a full-back or inverted full-back.
- **Every tick:** the carrier faces his own goal (|heading| > 2.1 rad in his team frame), or the ball is within 6 m of a touchline.

The checks happen in that order. A team whose low block contains the ball ignores triggers and holds its shape. A trigger opens a 3.5 s press window, and a new trigger refreshes it. The press ends early if the pressing team wins the ball. "Poor first touch" is not modelled. *ASSUMPTION: these are common coaching cues, not established rules; chosen by Claude during M5.*

**D-046 · 2026-12-04 · Transitions open on open-play turnovers only.** An interception, tackle or loose-ball recovery that changes possession is a turnover. Restarts are not. For 5 s the losers are in `transitionDefence` and counter-press. For 5 s the winners are in `transitionAttack`: they play at directness ≥ 0.85, and their attack-line players (roles in the attack line, including 4-4-2 traditional wingers) sprint to 15 m beyond the offside line while they are onside, or else hold just onside. *ASSUMPTION: the ~5 s counter-press window is a widely cited heuristic, not a law; the counter-attack window mirrors it. Chosen by Claude during M5.*

**D-047 · 2026-12-04 · Presser assignment by the Hungarian algorithm.** The setup:
- **Targets:** the carrier first, then the receivers of his best-scoring pass options, up to the presser count.
- **Ball target point:** goal-side of the carrier, bent 40 % toward his best pass.
- **Lane target point:** on the carrier → receiver line, 3 m from the receiver.
- **Candidates:** the defending team's outfield players who are not beaten. The goalkeeper never presses.
- **Cost:** time to reach the point, minus 0.4 s if the player had the same job last tick (stability), plus 1.5 s for centre-backs (they are reluctant to leave the line).

The assignment is solved optimally every tick. Ball duties (receive, intercept, chase) override pressing, and pressing overrides counter-attack runs. *Chosen by Claude during M5.*

**D-048 · 2026-12-04 · Pressure shortens the decision but keeps patience.** An opponent within 3 m means pressure: the carrier decides within 0.3 s of getting the ball, instead of after his normal hold time. If no option is safe (best p < 0.6) he still shields and re-looks, which invites the challenge (D-043). The first version also removed his patience under pressure. That forced hurried low-p passes into the press: completion fell to ~51 % and there were no tackles. *Chosen by Claude during M5 tuning.*

**D-049 · 2026-12-04 · Interception race: body blocks and momentum.** Two corrections to the §5 estimate, found while tuning M5. The ball presser stood between the carrier and his best pass and won the ball 1–2 m from the passer within 0.1 s, while the race still predicted p ≈ 0.7.
- **Duel distance:** an opponent's reaction delay scales from 0, for one whose body is already within reach of the path, up to the full 0.25 s for one 2 m or more beyond reach.
- **Momentum:** an opponent keeps his current velocity during the reaction time, so the race starts him from pos + vel · 0.25 s.

Over 5 seeds × 2 min, the chosen passes' mean p (≈ 0.79) now roughly matches the measured completion (≈ 69 %). *ASSUMPTION: the 2 m duel distance is tuned, not measured. Chosen by Claude during M5.*

**D-050 · 2026-12-05 · Team-parameter presets.** Four presets set all five team parameters at once:

| Preset | Block height | Pressing | Width (ball) | Compactness | Directness |
|---|---|---|---|---|---|
| Positional Play | 0.7 | 0.65 | 0.9 | 0.6 | 0.15 |
| Gegenpress | 0.85 | 0.95 | 0.6 | 0.8 | 0.7 |
| Mid Block | 0.45 | 0.4 | 0.5 | 0.75 | 0.5 |
| Low Block & Counter | 0.1 | 0.2 | 0.45 | 0.9 | 0.9 |

New teams keep the neutral 0.5 defaults, so presets are opt-in. A preset button stays highlighted while the sliders match it exactly. Otherwise the panel shows "Custom mix". `withParams` clamps to [0, 1] and rejects non-finite values. *ASSUMPTION: these numbers are our reading of each style, not measured from data. The UI says so. Chosen by Claude during M6.*

**D-051 · 2026-12-05 · How "why" is shown.** The contributions (D-033) are drawn as a chain of arrows: base slot → each labelled delta → target. Each step is coloured by its source (slot, block, role, constraint, behaviour). Steps shorter than 5 cm are hidden, but their displacement is still carried, so the chain still ends exactly at the target. The same chain appears as a "Why here?" list at the top of the inspector, with the phase and the distance from the base slot.
- In edit mode there is no runner, so the list tells the user to switch to Scrub or Simulate.
- simHost publishes the selected player's target to React at most every 250 ms, and only when the target object changes. The per-frame arrows read the snapshot directly in `useFrame` (invariant 4).

Role descriptions (one line per role) replace the generic inspector note. *Chosen by Claude during M6.*

**D-052 · 2026-12-05 · Space control = distance-only Voronoi.** `spaceControl` builds Voronoi cells with d3-delaunay, clipped to the pitch rectangle, and sums cell areas per team. The overlay fills the cells in kit colours and draws white edges. When the overlay is on, the status pill shows the share ("Home 48 % · Away 52 %"). The share updates at most once per second, or at once when the overlay is toggled. *ASSUMPTION: nearest player by straight-line distance only. No speed, facing or ball, so this is not pitch control (SIMULATION_ENGINE §9). Chosen by Claude during M6.*

**D-053 · 2026-12-05 · Assumptions catalogue.** `engine/assumptions.ts` lists 16 modelling assumptions in seven groups (team shape, roles, movement, ball and passing, pressing, transitions, analysis). Each entry has a plain-language text, the config paths it depends on and the decisions behind it. The "Model assumptions" dialog shows them with their **live** config values, plus a collapsible list of every config constant. A test checks that every cited config path resolves and every cited decision id exists in this file. The dialog is read-only: editing constants in the UI (e.g. via leva, D-016) stays out of scope. *Chosen by Claude during M6.*

**D-054 · 2026-12-05 · Performance and bundle.**
- The 3D scene is loaded lazily with `React.lazy`, so the panels render before three.js arrives. The production build is now split into an app chunk of 412 kB (129 kB gzip) and a Scene chunk of 965 kB (257 kB gzip). `chunkSizeWarningLimit` is raised to 1024 kB, because three.js alone is most of that chunk.
- `?perf` in the URL shows the drei `Stats` FPS panel.
- In headless Chrome with software GL the engine holds 20 ticks/s with every overlay on. In the production profile the main thread is ~73 % idle, and the hot spots are three.js/GL internals.
- 60 fps on a real GPU has not been measured by Claude.

*Chosen by Claude during M6.*

**D-055 · 2026-12-05 · Deploy prepared, not executed.** `vercel.json` (Vite framework, `npm run build`, `dist`), `engines.node >= 22.12` and a README "Deploy (Vercel)" section were added. Claude does not run the deploy, because it publishes to Aditya's account. Aditya runs `npx vercel` / `npx vercel --prod` or imports the repo in the Vercel dashboard. The README was also converted from UTF-16 LE to UTF-8 so that GitHub and Vercel render it. *Chosen by Claude during M6.*
