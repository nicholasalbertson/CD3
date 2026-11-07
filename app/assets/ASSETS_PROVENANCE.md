# Asset Provenance — Chocobo's Dungeon 2 Presentation Slice

**Date:** 2026-11-07  
**Scope:** Presentation PNGs only. No claim of redistribution license from Square Enix / Disney / Rights holders. Assets were obtained from publicly viewable Final Fantasy Wiki (Fandom) file pages and from user-supplied authentic gameplay / OST cover screenshots for tile crops. Use is for local development / recreation research; do not redistribute as a commercial pack without independent rights clearance.

**Source category (verified via MediaWiki API):**  
https://finalfantasy.fandom.com/wiki/Category:Chocobo%27s_Dungeon_2_Images  
(and subcategories Character Images / Enemy images)

**Processing common to character/enemy wiki art:**  
Downloaded with `format=original` from `static.wikia.nocookie.net` (CDN otherwise served WebP). Magenta (`#FF00FF`-style), near-black, or near-white backgrounds chroma-keyed to alpha. Trimmed to opaque bounds. Concept family sheets split into equal vertical thirds; top tier used as base. No AI generation.

## Primary required assets

| Path | Source file page | Direct image URL (revision) | Processing |
| --- | --- | --- | --- |
| `characters/chocobo/chocobo.png` | [File:Boco (Chocobo's Mysterious Dungeon 2).png](https://finalfantasy.fandom.com/wiki/File:Boco_(Chocobo%27s_Mysterious_Dungeon_2).png) | https://static.wikia.nocookie.net/finalfantasy/images/e/e7/Boco_%28Chocobo%27s_Mysterious_Dungeon_2%29.png/revision/latest?cb=20241107234550&format=original | Magenta key → RGBA; trim. Rounded yellow body, orange beak/feet, small wings. |
| `characters/mog/mog.png` | [File:ChocsD2Mog.png](https://finalfantasy.fandom.com/wiki/File:ChocsD2Mog.png) | https://static.wikia.nocookie.net/finalfantasy/images/f/f6/ChocsD2Mog.png/revision/latest?cb=20111128151856&format=original | Near-black key → RGBA; trim. Official CD2 3D character render. |
| `characters/cid/cid.png` | [File:ChocsD2Cid.png](https://finalfantasy.fandom.com/wiki/File:ChocsD2Cid.png) | https://static.wikia.nocookie.net/finalfantasy/images/c/c0/ChocsD2Cid.png/revision/latest?cb=20111128150959&format=original | Near-white key → RGBA; trim. Official CD2 3D character render. |
| `enemies/goblins/goblin.png` | [File:ChocsD2Goblin.png](https://finalfantasy.fandom.com/wiki/File:ChocsD2Goblin.png) | https://static.wikia.nocookie.net/finalfantasy/images/7/7f/ChocsD2Goblin.png/revision/latest?cb=20111128151250&format=original | Near-black key → RGBA; trim. Official CD2 3D character render. |

## Enemy family extras

| Path | Source | Processing |
| --- | --- | --- |
| `enemies/bombs/bomb.png` | [File:CD2-Bomb.png](https://finalfantasy.fandom.com/wiki/File:CD2-Bomb.png) | Top third of family concept sheet; white key. |
| `enemies/skeletons/skeleton.png` | [File:CD2-Skeleton.png](https://finalfantasy.fandom.com/wiki/File:CD2-Skeleton.png) | Top third; white key. |
| `enemies/tonberries/tonberry.png` | [File:CD2 Tonberry Jr..png](https://finalfantasy.fandom.com/wiki/File:CD2_Tonberry_Jr..png) | Magenta-keyed in-game pixel sprite. |
| `enemies/malboros/malboro.png` | [File:CD2- Malboro.png](https://finalfantasy.fandom.com/wiki/File:CD2-_Malboro.png) | Top third; white key. |
| `enemies/behemoths/behemoth.png` | [File:ChocsD2Behemoth.png](https://finalfantasy.fandom.com/wiki/File:ChocsD2Behemoth.png) | Auto bg key; official CD2 3D render. |

Full family sheets retained under `assets/reference_sheets/` for provenance (not loaded as billboards).

## Optional character

| Path | Source | Processing |
| --- | --- | --- |
| `characters/shiroma/shiroma.png` | [File:CD2 Shiroma Sprite.png](https://finalfantasy.fandom.com/wiki/File:CD2_Shiroma_Sprite.png) | Magenta-keyed in-game pixel sprite. |
| `characters/cid/cid_ingame_sprite.png` | [File:CD2 Cid.png](https://finalfantasy.fandom.com/wiki/File:CD2_Cid.png) | Magenta-keyed in-game sprite (secondary; not preferred by loader). |

## Tiles (screenshot crops)

| Path | Source | Processing |
| --- | --- | --- |
| `tiles/mysterious_dungeon/floor.png` | User attachment `IMG_9716.jpg` (authentic CD2 gameplay screenshot) | Crop ~`(160,560)-(288,688)` dark dungeon floor patch; saved PNG. |
| `tiles/mysterious_dungeon/wall.png` | Same `IMG_9716.jpg` | Crop ~`(360,165)-(552,261)` stone wall band; saved PNG. |
| `tiles/mysterious_dungeon/wall_side.png` | User attachment `IMG_9717.jpg` | Optional side-wall crop; not required by loader. |

## Optional UI (screenshot references only)

| Path | Source | Notes |
| --- | --- | --- |
| `ui/hud_bar_screenshot.png` | `IMG_9716.jpg` top HUD strip | Reference crop; not wired into HUD Label. |
| `ui/dialogue_box_screenshot.png` | `IMG_9721.jpg` dialogue region | Reference crop; not wired. |

## Directional animation frames (derived)

For chocobo, mog, goblin (and cid), `idle/` and `walk/` contain N/S/E/W variants:

- Built from the authentic primary PNG via mirror / brightness / lean / bob (Pillow), **not** AI generation and **not** claimed as original multi-angle game rips.
- Loader prefers `{name}.png` still; runtime animation in `main.gd` selects `idle/{name}_idle_{dir}.png` and `walk/{name}_walk_{dir}_{00-03}.png`.
- Attack/hit/down sheets remain out of scope.

## Performance notes

- Soft-GL (llvmpipe): capped **60 FPS VERIFIED**; uncapped ~**167 FPS VERIFIED** after single floor plane + wall MultiMesh + `scaling_3d_scale=0.25`.

## Copyright / usage caveat

Square Enix (and related rights holders) own Chocobo's Dungeon 2 art. Final Fantasy Wiki hosts images under its site terms for commentary/documentation; that is **not** evidence of a redistributable license for this repository. These files are included solely to support a non-commercial presentation prototype. Remove or replace before any public redistribution if you lack a license.
