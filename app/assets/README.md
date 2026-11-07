# Asset Layout — Chocobo's Dungeon 2 Slice

Place extracted or original placeholder assets here.  
All paths are relative to `app/`.

Primary billboard files now present: `characters/chocobo/chocobo.png`, `characters/mog/mog.png`, `enemies/goblins/goblin.png`. See `PROVENANCE.md` for source URLs, crop notes, and the copyright caveat. `main.gd` loads those canonical names first (not sheets or leftover placeholders).

## characters/
Directional frames or low-poly models for playable units and companions.

```
characters/
├── chocobo/
│   ├── idle/
│   ├── walk/
│   ├── attack/
│   ├── hit/
│   └── down/
├── mog/
│   ├── idle/
│   ├── walk/
│   └── talk/
├── cid/
└── shiroma/
```

Recommended naming: `chocobo_walk_south_01.png` (or `.glb` / `.tres` for 3D).

## tiles/
Thematic dungeon tilesets. Each theme should contain:

```
tiles/mysterious_dungeon/
├── floor.png
├── wall_straight.png
├── wall_corner.png
├── wall_end.png
└── stairs.png
```

Same pattern for `cids_tower/`, `snow_mountain/`, `sea_floor/`.

## enemies/
One folder per family. Support palette swaps for higher tiers.

```
enemies/goblins/
├── goblin.png          # base
├── dark_goblin.png     # palette swap or separate sheet
└── frames/             # optional multi-frame
```

Families: `goblins`, `bombs`, `skeletons`, `tonberries`, `malboros`, `behemoths`.

## bosses/ and summons/
Unique multi-frame sheets.

```
bosses/skullhammer/
summons/ifrit/
```

## ui/
HUD elements, dialogue boxes, icons.

```
ui/
├── hud_font.png
├── dialogue_box.png
├── icons/
└── buttons/
```

## materials/ and shaders/
Godot materials and the PSX shader.

```
shaders/psx_material.gdshader   # already present at app/shaders/
materials/
```

## Integration notes
- Keep the authoritative simulation in `scripts/sim_state.gd`.
- Presentation (meshes or billboards) reads positions from the simulation.
- Apply `psx_material.gdshader` to 3D meshes for vertex jitter + affine mapping.
- For 2D billboards, use nearest filtering and the post-process shader on the SubViewport.
- Record any new measured values in `MECHANICS.md` and `mechanics.json` as ESTIMATE or VERIFIED.
