# Chocobo's Dungeon 2 — First Slice (Low-Poly Presentation)

Elevated camera, black background, mysterious-dungeon floor/wall textures, and nearest-filtered alpha billboards for Chocobo, Mog, and Goblin using authentic CD2 art (see `assets/PROVENANCE.md`). Primitive mesh fallbacks remain if a PNG is missing.

Simulation and action-dependent ATB rules are unchanged. All timing numbers remain ESTIMATES. `scripts/sim_state.gd` was not modified.

## Run
```bash
godot --path app
```

## Headless screenshot
```bash
godot --headless --path app --quit-after 1 -- --screenshot user://screenshot.png
```

## Self-test
```bash
godot --headless --path app -- --self-test results.json
```

## PSX shader
`shaders/psx_material.gdshader` is included but **not** assigned to billboards: it does not sample texture alpha. Floor/wall use StandardMaterial3D with nearest filtering.

## Assets
Primary images: `assets/characters/chocobo/chocobo.png`, `mog/mog.png`, `cid/cid.png`, `enemies/goblins/goblin.png`, plus family extras and tile crops. Provenance and copyright caveat: `assets/PROVENANCE.md`.
