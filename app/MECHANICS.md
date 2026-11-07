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

## Presentation (not simulation)
- Billboard height is **ESTIMATE** `1.0` world units. Width follows each texture's pixel aspect so silhouettes are not stretched. These values are display-only and do not affect ATB, combat, or collision.
- Floor/wall albedo textures use nearest filtering. Primitive mesh fallbacks remain if a PNG is missing.
- `psx_material.gdshader` is **not** applied to billboards: it does not sample texture alpha and would break transparency.
