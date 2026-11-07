# Live repository asset audit

Inspected `nicholasalbertson/CD3` at main commit `f57a38fdc64eeffc03b25592b179cbd3675dccae` on 2026-11-07. The repeated Cd3.zip upload is byte-identical to the earlier ZIP (SHA-256 c0de189827979686148a23f20ae9ce1bbe4e8c51025dc1efc37ba5600d22b990), but the live repository includes newer images and billboard-loading code.

All five distinct images were downloaded through the authenticated GitHub connector, checked against their Git blob SHA and visually reviewed:

| Historical asset path under artifacts/app/assets/ | Finding |
| --- | --- |
| characters/chocobo/chocobo_idle_front.png | JPEG data; front-facing concept image with painted checkerboard |
| characters/mog/mog_idle_front.png | JPEG data; front-facing concept image with painted checkerboard |
| enemies/goblins/goblin_base.png | JPEG data; front-facing concept image with painted checkerboard |
| tiles/mysterious_dungeon/floor.png | JPEG data; dark masonry concept texture |
| tiles/mysterious_dungeon/wall.png | JPEG data; light masonry concept texture |

The duplicate character files under idle/ have identical blob hashes. The files are also duplicated in artifacts/imagine_images/. JPEG has no alpha channel, so a transparency flag on the old billboard material cannot remove the painted checkerboard. These are not recovered original-game models or directional animation sets. Their historical files are preserved unchanged in this update.

The active root app instead uses articulated authored geometry and valid authored PNG tile textures. It keeps high-precision gameplay transforms, applies the PSX shader to active meshes and processes the low-resolution screen before the sharp UI. No old billboard code or alternate simulation was copied into the authoritative game.

Potential follow-up: remove backgrounds and prepare genuine alpha assets if these concept images are desired as portraits or optional billboards. A directional animated character would need additional views/frames or a rigged model; one front-facing image does not supply that behavior.
