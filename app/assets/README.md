# Active presentation assets

The active renderer is `reference_world.gd`. It loads explicit paths, never the first image in a folder:

- `characters/chocobo/chocobo.png`: supplied 207 × 228 RGBA artwork.
- `characters/mog/mog.png`: supplied 147 × 242 RGBA artwork.
- `enemies/goblins/goblin.png`: supplied 130 × 197 RGBA artwork.
- `tiles/mysterious_dungeon/floor.png`, `wall.png`: supplied screenshot crops.

These PNGs are copied unchanged from the user's Cursor presentation archive. Unlike the older concept images in the repository, these character files have a real alpha channel. Quad proportions follow each image's dimensions, and bottom vertices anchor to the ground. No checkerboard removal, new painted frames or AI-generated art was used in this pass.

`ASSETS_PROVENANCE.md` is the supplied provenance record. It identifies the Wiki image pages and screenshot crops; its source/license status is preserved. These are supplied game-art references, not newly authored character models or recovered disc meshes.

All three playable floors currently use the brown reference cave art. Earlier generated crystal/ember textures and normal maps remain as inactive source material. Current PSX materials use vertex lighting, without PBR normal mapping. The optional `bake_tiles.gd` authoring utility now writes into `assets/generated_tiles/` so it cannot overwrite the supplied active crops.

The older geometric model builders remain in `visual_world.gd` as reusable helpers and a comparison baseline. Current character rendering does not use their limb nodes or dummy stand-ins.

HUD/dialogue fonts are unmodified DejaVu Serif Bold and DejaVu Sans Mono. Their embedded copyright/license notices are preserved in `fonts/LICENSE.txt`.
