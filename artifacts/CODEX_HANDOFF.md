# Codex Handoff — Chocobo's Dungeon 2 First Slice

**Date:** 2026-11-07  
**Project path:** `app/`  
**Engine:** Godot 4 (GDScript)  
**Status:** First playable slice complete. Presentation is placeholder primitives. Asset layout ready.

## Current State

### Simulation (authoritative)
- File: `app/scripts/sim_state.gd`
- Grid dungeon (12×10), seedable floors, stairs, collision
- Player, one enemy, one companion, one usable item (Potion)
- **Action-dependent ATB only** — idle does not advance enemy ATB; player actions do
- All numeric increments are **ESTIMATE** (see `MECHANICS.md` and `mechanics.json`)

### Presentation
- File: `app/scripts/main.gd`
- Elevated perspective camera, black background, stone floor + rock walls
- Low-poly placeholder meshes (yellow Chocobo body, red companion, blue enemy)
- Top HUD in original style (`1F Lv31 HP 100/100 0%`)
- PSX shader available at `app/shaders/psx_material.gdshader` (not yet assigned)

### Asset layout (empty, structured)
```
app/assets/
├── characters/chocobo/  mog/  cid/  shiroma/
├── tiles/mysterious_dungeon/  cids_tower/  snow_mountain/  sea_floor/
├── enemies/goblins/  bombs/  skeletons/  tonberries/  malboros/  behemoths/
├── bosses/  summons/  ui/  materials/  shaders/
└── README.md
```

### Docs & tests
- `app/MECHANICS.md` and `app/mechanics.json` — sources + marked estimates
- Self-test entry point in `main.gd` (`--self-test results.json`)
- Covers: idle ATB unchanged, move, act, hud, item, collision, floor transition

## Constraints (do not break)
1. Enemy ATB advances **only** on player actions. No continuous real-time timer.
2. Simulation state is the single source of truth. Presentation only reads from it.
3. Any new numeric values must be labeled ESTIMATE or VERIFIED in the mechanics files.
4. Keep the existing self-test assertions passing.

## Immediate Next Tasks (priority order)

1. **Replace placeholder meshes**  
   Swap the sphere/box characters in `main.gd` for better-proportioned low-poly meshes or billboard sprites matching the original Chocobo (rounded yellow body, small wings, orange beak/feet) and Mog (small white figure with pom-pom).  
   Source references: user-provided screenshots + Final Fantasy Wiki / Spriters Resource.

2. **Apply PSX material**  
   Assign `psx_material.gdshader` as a ShaderMaterial on floor, walls, and characters.  
   Set `snap_resolution` to `(320, 200)` and tune `jitter_strength` / `affine_strength`.

3. **First real tileset**  
   Drop or generate a simple mysterious_dungeon floor + wall set into `assets/tiles/mysterious_dungeon/` and use it instead of the plain PlaneMesh/BoxMesh dungeon.

4. **Enemy family stub**  
   Add one Goblin family entry (base + optional palette note) under `assets/enemies/goblins/` and wire a second enemy type into the simulation if time permits.

## Commands
```bash
# run
godot --path app

# screenshot
godot --headless --path app --quit-after 1 -- --screenshot user://screenshot.png

# self-test
godot --headless --path app -- --self-test results.json
```

## Out of scope for this handoff
- Town, story, large item catalogue, final art
- Measured ATB formulas (still unknown)
- Full enemy roster or equipment systems

## Success criteria for next slice
- Visual closer to original screenshots (chocobo silhouette, dark dungeon, elevated camera)
- PSX shader active on 3D meshes
- Self-tests still pass
- New assets live under the `app/assets/` layout
