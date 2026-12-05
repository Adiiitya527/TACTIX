# TACTIX — Architecture

## 1. Layers

```
┌──────────────────────────────────────────────────────────────┐
│ ui/        React panels, inspector, timeline (Tailwind)      │
├──────────────────────────────────────────────────────────────┤
│ state/     Zustand: tactic config, selection, playback ctrl  │  ← re-renders on change
├──────────────────────────────────────────────────────────────┤
│ render/    R3F scene: pitch, tokens, ball, overlays, cameras │  ← reads engine snapshot in useFrame
├──────────────────────────────────────────────────────────────┤
│ engine/    Pure TS: model, positioning, behaviour, sim loop  │  ← no React/three/DOM imports
└──────────────────────────────────────────────────────────────┘
persistence/  zod schemas + localStorage + JSON import/export (depends on engine/model only)
```

Dependencies point **downward only**: `ui → state → engine`, `render → engine` (+ reads state), `engine → nothing`.

## 2. Directory structure

```
src/
  app/
    App.tsx                 layout shell (left panel | pitch | right inspector / bottom timeline)
    main.tsx
  engine/
    model/
      types.ts              Player, Team, Formation, Slot, Role, TeamParams, BallState,
                            MatchState, Phase, SimState, Snapshot
      roles.ts              role definitions (id, label, line, modifier ids)
    geometry/
      vec2.ts               immutable Vec2 maths
      pitch.ts              dimensions, zones, lanes (5 vertical lanes), bands
      frames.ts             team frame ↔ world frame (180° rotation for away)
    formation/
      presets.ts            6 presets as slot lists in team frame (metres)
      slots.ts              world-frame slots with editor overrides applied
      tactic.ts             TeamTactic factory and pure updates (formation, overrides, players, params)
      teamPresets.ts        4 team-parameter presets (positional play, gegenpress, mid block, low block)
    config.ts               every tunable engine number (block, roles, steering…), each an ASSUMPTION
    assumptions.ts          catalogue of modelling assumptions → config paths + decision ids (Assumptions dialog)
    positioning/
      context.ts            TeamContext; opponent lines + offside limit from the PREVIOUS tick
      phase.ts              phase from ball position, with hysteresis
      block.ts              line height + lateral shift + compactness (block shape)
      roles/*.ts            one modifier per MVP role; roles/index.ts maps RoleId → modifier
      constraints.ts        max depth (OOP), offside (IP), bounds, min spacing
      pipeline.ts           computeTeamTargets(ctx) → { target, contributions[] }[] (team frame)
    behaviour/
      passing.ts            pass options: race → p, xT value, risk, score; seeded softmax choice; hold time
      possession.ts         ball state machine (controlled / inFlight / loose / outOfPlay) + ball behaviours
      hungarian.ts          optimal assignment (rows ≤ cols), deterministic tie-breaking
      pressing.ts           press triggers + window, presser count, Hungarian assignment, cover-shadow
                            points, contact and seeded challenges (tackles)
      transitions.ts        counter-press / counter-attack windows, counter directness, runs beyond the line
    kinematics/
      steering.ts           arrive steering with pace-derived limits
      ball.ts               ground-ball kinematics (launch speed, rolling, time to roll)
      interception.ts       time-to-reach and the race along a pass path (with the receiver)
    analysis/
      spaceControl.ts       distance-only Voronoi cells clipped to the pitch + area share per team
      why.ts                whyChain(target): contributions as a chain of labelled steps for display
      metrics.ts            width, depth, hull, line heights
      xt.ts                 12 × 8 expected-threat-style surface (hand-made, D-037)
    sim/
      rng.ts                mulberry32 seeded PRNG
      initial.ts            snapshot with everyone on his base slot
      step.ts               step(snapshot, input, dt) → next snapshot (input: tactics + scrub or simulate control);
                            simulate: phases (press/transition overrides) → targets → behaviours (ball > press >
                            counter runs) → steering → challenges → ball state machine → turnovers → triggers
      runner.ts             FixedStepRunner (accumulator, prev/current, alpha) + runSim
    index.ts                public engine API
  state/
    tacticStore.ts          teams, formations, roles, params, slot overrides
    uiStore.ts              selection, camera mode, overlay toggles
    playbackStore.ts        mode (edit/scrub/simulate), scrub possession, playing, speed, seed
  render/
    coords.ts               toScene(v: Vec2): [x, y, z]  ← the ONLY engine→scene mapping
    Scene.tsx               Canvas, lights, SimDriver, camera rig, pitch, overlays, tokens, ball
    sim/                    simHost.ts (module singleton: runner, live tokens, ball, phase subscription),
                            SimDriver.tsx (advances the runner and interpolates in useFrame)
    cameras/                CameraRig (ortho edit + perspective tactical, dolly-zoom transition)
    pitch/                  Pitch.tsx, markings (geometry), stripes material
    players/                PlayerTokens.tsx (instanced), SelectionRing.tsx, liveTokens.ts (render-local per-frame state)
    ball/                   Ball.tsx (scrub mode, draggable)
    overlays/               ShapeOverlays (lines, hull), PassLanes, PressArrows (presser → assigned point),
                            VoronoiOverlay (space control), WhyArrows (selected player's contribution chain),
                            arrows.ts (shared arrow geometry), whyColors.ts (colour per contribution source)
    interaction/            drag maths, useGroundPicker (pointer → ground raycast)
  ui/
    panels/                 TeamPanel, FormationPicker, TeamParamsPanel (style presets + sliders), AssumptionsDialog
    inspector/              PlayerInspector, WhyBreakdown ("Why here?")
    timeline/               PlaybackBar (mode, transport, seed, overlays), SimStatus (canvas pill), eventText
    components/             shared UI primitives (Slider, styles)
  persistence/
    schema.ts               zod schema for SavedTactic (versioned)
    storage.ts              localStorage + import/export
docs/
```

Tests live next to their sources (`*.test.ts`).

## 3. Coordinate system

- Engine: metres, origin at the centre spot, x ∈ [−52.5, 52.5] (length), y ∈ [−34, 34] (width).
- World +x points toward the away team's goal (the home team attacks +x).
- Team frame: each team authors slots as if attacking +x. `frames.ts`:
  - home: world = team
  - away: world = rotate180(team) = (−x, −y)
- Scene (three.js): ground plane is XZ. `toScene({x, y}) = [x, height, -y]`. The top-down camera looks down −Y with `up = (0, 0, -1)`, so engine +y appears at the top of the screen. Verify this with a test and a visual check in Milestone 1.

## 4. Simulation loop and rendering

```
runner (fixed dt = 1/20 s):
  accumulator += frameDelta * speed
  while accumulator >= dt:
      prev = current
      current = step(current, dt)      // pure, deterministic
      accumulator -= dt
  alpha = accumulator / dt

render (useFrame, every display frame):
  for each player i: pos = lerp(prev.players[i].pos, current.players[i].pos, alpha)
  write into InstancedMesh matrices / refs directly (no setState)
```

- The runner lives in a module-level object owned by the render layer (`render/sim/simHost.ts`), not inside Zustand.
- Zustand holds configuration. The runner is created when scrub mode starts and dropped when it ends. Tactic edits while scrubbing are NOT a reset: each tick reads the current tactic, so players walk to their new targets (D-031).
- In **scrub mode**, the ball position comes from the user's drag and possession from a toggle (D-029). Only the positioning pipeline runs (no behaviour/passing). Players still use steering, so movement stays smooth.
- Opponent-dependent rules (offside line, opponent lines) read the opponents' positions from the previous tick, so both teams are computed from the same state and the result does not depend on update order (D-030).
- In **simulate mode** the engine owns ball and possession; play/pause and speed scale the runner's time, Step runs exactly one tick. The seed lives in the snapshot's RNG state, so a match is reproducible from (tactics, seed).
- React learns about the sim only through a small status object (phase, possession, last event, clock to the second) via `useSyncExternalStore` on `simHost`. It changes a few times per second at most, never per frame.

## 5. State ownership

| Data | Owner | Changes |
|---|---|---|
| Tactic (formation, roles, params, slot overrides, names) | `tacticStore` | user edits |
| Selection, camera mode, overlays | `uiStore` | user actions |
| Mode, play/pause, speed, seed | `playbackStore` | user actions |
| Positions, velocities, ball, phase, timers | engine runner | every tick |

## 6. Performance budget
- Target 60 fps on an Intel Arc 130V-class integrated GPU.
- Players: one `InstancedMesh` per token part; ≤ ~50 draw calls total.
- No post-processing in MVP. Simple shadows only (blob/contact shadows, not shadow maps).
- Overlays rebuild geometry at most once per sim tick, never per frame.

## 7. Persistence
- `SavedTactic` has a `schemaVersion` field. Loaders migrate older versions or reject them with a clear error.
- localStorage keys are namespaced under `tactix:`. Wrap all storage access in try/catch.
