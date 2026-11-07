# Chocobo's Dungeon 2 — First Slice Mechanics

## Sources
- Square's original manual (mirrored scan), especially pages 8–12 and 16–25: action-dependent enemy ATB. Idling does not advance enemy bars; player actions add progress; a full bar allows the enemy an action.
- This document. All numeric values below that are not directly quoted from the manual are marked **ESTIMATE** or **UNKNOWN**.

## Authoritative Simulation
One simulation state object drives both gameplay and tests. Presentation (sprites, camera, HUD) reads from it; it does not advance the simulation.

## ATB (Action-Dependent)
- Enemy ATB progress is **not** a continuous real-time timer.
- Progress is added only when the player performs a recognized action (move, attack, use item).
- Idle frames do not change enemy ATB.
- When an enemy's ATB reaches 100, it may act on the next opportunity.
- **UNKNOWN**: exact increment per action type, per enemy type, and any speed/agility formulas. Values used in this slice are **ESTIMATE** placeholders (see mechanics.json).

## Movement & Collision
- Grid-based. Occupied cells block movement.
- Player and companion cannot occupy the same cell as an enemy.
- **ESTIMATE**: tile size and movement cost are implementation choices for this slice.

## Item (Potion)
- One usable item: Potion. Restores a fixed amount of HP.
- **ESTIMATE**: heal amount and inventory rules are placeholders.

## Companion
- One companion that follows the player at a short delay and can assist on a simple schedule.
- **UNKNOWN**: original companion AI, distance rules, and action timing. Behavior here is a minimal placeholder.

## Floor Transition
- Stairs advance to a new seedable floor. Player HP and inventory persist; enemy state is regenerated.
- **UNKNOWN**: original floor-generation algorithm and state carried between floors.

## HUD
- Displays player HP, enemy ATB, inventory count, and floor number.
- Screenshot command (for Craft Anything): see `self_test.gd` header.

## Presentation (assets / billboards)
- Billboard world size for character quads is **ESTIMATE** `Vector2(0.8, 1.0)` — chosen for readability in this slice, not measured from the original.
- Floor/wall nearest-filtered textures are crops from authentic screenshots; UV mapping and tile world size remain implementation choices (**ESTIMATE**).
- Internal 3D render scale **ESTIMATE** `0.25` (PSX-like low-res upsample) plus MultiMesh walls / single floor plane for soft-GL performance.
- Frame rate on llvmpipe (software GL): **VERIFIED** **60.0 FPS** when capped (`Engine.max_fps` / `--fixed-fps 60`); uncapped headroom **VERIFIED** ~**167 FPS** (`--benchmark`). Prior 16.5 FPS figure is obsolete after the perf pass.
- Directional animation: 4 facings (N/S/E/W) × idle + 4-frame walk, driven by `sim.facing` / movement deltas, with smooth cell-to-cell position lerp (**ESTIMATE** `MOVE_LERP_SPEED=10`, `WALK_FPS=10`). Walk/facing variants are geometric derivatives of authentic base PNGs (flip/bob/lean), not original multi-angle rips — documented in `ASSETS_PROVENANCE.md`.
- `sim_state.gd` exposes `facing` in `to_dict()` for presentation only; ATB / combat rules unchanged.
