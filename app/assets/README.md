# Authored asset library

This layout follows the useful parts of Cd3.zip's handoff. The archive's asset directories contained only placeholder READMEs; it did not supply finished character models or tile textures.

The live world loads the actual authored PNGs in `tiles/mysterious_dungeon/`, `tiles/crystal_depths/` and `tiles/ember_sanctuary/`. Each contains 256 × 256 floor/wall albedo and normal maps. These were generated here with deterministic noise and grout relief, not extracted from a screenshot or disc. Current PSX materials use the albedo and vertex lighting; normal maps are available for other material styles.

Regenerate after changing the authoring colors or texture algorithm:

```sh
/config/Applications/Godot/Godot_v4.7.2-stable_linux.arm64 --headless --path . --script res://bake_tiles.gd
/config/Applications/Godot/Godot_v4.7.2-stable_linux.arm64 --headless --path . --editor --import
```

Character geometry remains procedurally authored in `visual_world.gd`: `make_chocobo()`, `make_moogle()`, `make_goblin()`. The renderer merges colored surfaces per articulated part while retaining separate head, wing and foot transforms. The character folders document those entry points and replacement requirements. No Cid, Shiroma, bosses, summons or complete enemy-family assets are claimed.
