# TACTIX — Product Requirements

## 1. Vision

TACTIX is an explainable football tactics simulator. A user sets up a tactic, and the engine shows how it plays out on a 3D pitch: shapes that react to the ball, roles that change structure, pressing that triggers, passes that are chosen and intercepted. It also shows *why* each player is where he is.

### Positioning against existing tools

Existing tactics apps (TacticalPad, easy2coach, many tablet tactics boards, open-source React boards) are **drawing tools**: the user places players and hand-animates movement. TACTIX **computes** behaviour from rules. Our differentiators are:

1. Ball-driven, phase-aware shapes (in possession vs out of possession).
2. Roles that visibly change structure (inverted full-back, false nine, inverted winger).
3. Explainability: a per-player breakdown of the forces behind his position.
4. Analysis overlays computed from the state (space control, lines, passing lanes).

### Audience (assumed, see DECISIONS.md)

Primary: Aditya and a technical/portfolio audience who care about football tactics. Secondary: tactics-curious fans. Not optimised for professional coaches in v1.

### Platform

Desktop browser first (Chrome/Edge/Firefox). Mobile is not an MVP target.

## 2. MVP feature set

### 2.1 Pitch and view
- Full 105 × 68 m pitch with accurate markings (geometry lines, mowing stripes).
- Two teams of 11 with distinct colours, shown as 3D tokens (puck + number + facing wedge).
- **Edit camera**: orthographic, top-down.
- **Tactical camera**: tilted perspective with orbit/zoom and animated transitions between cameras.

### 2.2 Tactical editor
- Formation presets for both teams: 4-3-3, 4-2-3-1, 4-4-2, 3-4-3, 3-5-2, 4-1-4-1.
- Select a player; drag to adjust his base slot (edit camera).
- Player inspector: name, number, role, pace, passing.
- Save/load tactics to localStorage. Export/import JSON (validated with zod).

### 2.3 Roles (MVP set)
Goalkeeper; Centre-back; Full-back (attacking); Inverted full-back; Pivot (defensive midfielder); Box-to-box midfielder; Advanced playmaker; Traditional winger; Inverted winger; Advanced forward; False nine.

Each role must produce visibly different behaviour. A role without an engine effect does not ship.

### 2.4 Team parameters (5 orthogonal axes, 0–1)
- `blockHeight`: how high the team defends (low block ↔ high line).
- `pressingIntensity`: how readily and how many players press.
- `widthInPossession`: how wide the team stretches with the ball.
- `compactness`: how tightly the team closes distances without the ball.
- `directness`: preference for progressive/long passes vs retaining possession.

Named presets are saved combinations of these: *Positional Play*, *Gegenpress*, *Mid-Block*, *Low Block & Counter*.

### 2.5 Simulation
- **Shape scrubber**: drag the ball anywhere and both teams reposition live, without any decision-making.
- **Simulate mode**: autonomous play with passing, interceptions, pressing and transitions; play/pause/step/speed; seeded and deterministic.

### 2.6 Analysis
- Overlays (toggleable): defensive/midfield lines and offside line; team convex hull; Voronoi space control; passing lanes coloured by success probability; pressing assignments.
- **"Why" inspector**: the selected player's target position broken down into labelled contribution arrows.
- **Model assumptions panel**: lists the simulation's tunable assumptions so users don't read them as facts.

## 3. Explicitly out of scope for MVP
Drawing/annotation tools; animated humanoid models; full attribute set (only pace and passing are used); shooting, goalkeeping logic, goals, match statistics; opponent "manager AI"; set pieces; dribbling/1v1; mobile layout; accounts/backend/sharing service.

## 4. Future (post-MVP, ordered by value)
1. Tactical linter (heuristic warnings such as lane overload or a large gap between lines).
2. Deterministic A/B comparison of two tactics (ghost overlay + metric diff).
3. Scenario lab (preset situations with objectives).
4. Live metrics strip (width, depth, hull area, line heights, overloads per zone).
5. Shareable URL (compressed tactic in the URL hash).
6. Real-data validation (StatsBomb open data / Metrica sample tracking, after checking their licences).
7. Simplified match simulation (shots, keeper, goals, stats).
8. LLM commentary grounded strictly in the engine's explanation trace.
9. Low-poly animated players.

## 5. Quality bar
- 60 fps on an integrated-GPU laptop with all overlays on.
- Deterministic replays (same seed → identical result).
- A football-literate viewer should find the default shapes credible (see the reference situations in SIMULATION_ENGINE.md).
- Premium dark UI; no visual effect that hurts readability.
