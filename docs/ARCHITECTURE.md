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
      tactic.ts             TeamTactic factory and pure updates (formation, overrides, players)
    positioning/
      pipeline.ts           computeTarget(player, ctx) → { target, contributions[] }
      modifiers/
        block.ts            line height + lateral shift + compactness
        roles/*.ts          one file per role modifier
        constraints.ts      bounds, offside line, min spacing, max line gap
    behaviour/
      phase.ts              phase state machine
      pressing.ts           triggers + assignment (Hungarian)
      passing.ts            pass scoring
      transitions.ts        counter-press / counter-attack windows
    kinematics/
      steering.ts           arrive steering with pace-derived limits
      ball.ts               controlled / in-flight / loose ball motion
      interception.ts       time-to-reach race along a pass path
    analysis/
      spaceControl.ts       Voronoi (later: time-to-reach pitch control)
      metrics.ts            width, depth, hull, line heights
    sim/
      rng.ts                mulberry32 seeded PRNG
      step.ts               step(state, dt) → next state
      runner.ts             fixed-timestep accumulator, prev/current snapshots
    index.ts                public engine API
  state/
    tacticStore.ts          teams, formations, roles, params, slot overrides
    uiStore.ts              selection, camera mode, overlay toggles
    playbackStore.ts        mode (edit/scrub/simulate), playing, speed, seed
  render/
    coords.ts               toScene(v: Vec2): [x, y, z]  ← the ONLY engine→scene mapping
    Scene.tsx               Canvas, lights, camera rig
    cameras/                EditCamera (ortho), TacticalCamera (persp), transitions
    pitch/                  Pitch.tsx, markings (geometry), stripes material
    players/                PlayerTokens.tsx (instanced), SelectionRing.tsx, liveTokens.ts (render-local per-frame state)
    ball/                   Ball.tsx
    overlays/               Lines, Hull, Voronoi, PassLanes, PressArrows, WhyArrows
    interaction/            drag on ground plane (raycast), selection
  ui/
    panels/                 TeamPanel, FormationPicker, TeamParamsPanel
    inspector/              PlayerInspector, WhyBreakdown, AssumptionsPanel
    timeline/               PlaybackControls, PhaseIndicator
    components/             shared UI primitives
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

- The runner lives in a module-level object owned by the render layer, not inside Zustand.
- Zustand holds configuration. When the configuration changes, the runner is rebuilt or reset from it.
- In **scrub mode**, the ball position comes from the user's drag. Only the positioning pipeline runs (no behaviour/passing). Players still use steering, so movement stays smooth.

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
