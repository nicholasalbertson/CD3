# Asset provenance — Chocobo's Dungeon 2 presentation art

These files are **development-reference copies** of publicly posted *Chocobo's Dungeon 2* (Squaresoft / Square Enix) art. They are not a license grant.

**Copyright / usage caveat:** Character, enemy, and environment art is copyright Square Enix (originally Squaresoft). Wiki file pages typically mark the images as copyrighted with a fair-use claim *for the wiki*. This repository does **not** have evidence of a redistribution, commercial, or sublicense grant. Do not treat presence here as permission to ship, sell, or rehost the art.

Wiki category consulted (not bulk-downloaded):  
https://finalfantasy.fandom.com/wiki/Category:Chocobo%27s_Dungeon_2_Images

Fandom's image CDN served `image/webp` even for `.png` URLs. Bytes were decoded and re-encoded as PNG (container change only; no AI redraw).

## Primary characters / enemies

| Output | Wiki file page | Direct URL used | Processing |
|---|---|---|---|
| `characters/chocobo/chocobo.png` | [File:Boco (Chocobo's Mysterious Dungeon 2).png](https://finalfantasy.fandom.com/wiki/File:Boco_(Chocobo%27s_Mysterious_Dungeon_2).png) | https://static.wikia.nocookie.net/finalfantasy/images/e/e7/Boco_%28Chocobo%27s_Mysterious_Dungeon_2%29.png/revision/latest?cb=20241107234550 | Official CD2 Boco render. Source already had alpha. Converted WebP→PNG; tight crop. Rounded yellow body, orange beak/feet, small wings. |
| `characters/mog/mog.png` | [File:ChocsD2Mog.png](https://finalfantasy.fandom.com/wiki/File:ChocsD2Mog.png) | https://static.wikia.nocookie.net/finalfantasy/images/f/f6/ChocsD2Mog.png/revision/latest?cb=20111128151856 | CD2 Mog model render. Edge flood-fill of black backdrop → alpha; tight crop. |
| `characters/cid/cid.png` | [File:ChocsD2Cid.png](https://finalfantasy.fandom.com/wiki/File:ChocsD2Cid.png) | https://static.wikia.nocookie.net/finalfantasy/images/c/c0/ChocsD2Cid.png/revision/latest?cb=20111128150959 | CD2 Cid model render. Edge flood-fill of white backdrop → alpha; tight crop. |
| `characters/shiroma/shiroma.png` (optional) | [File:CD2 Shiroma Sprite.png](https://finalfantasy.fandom.com/wiki/File:CD2_Shiroma_Sprite.png) | https://static.wikia.nocookie.net/finalfantasy/images/f/fa/CD2_Shiroma_Sprite.png/revision/latest?cb=20130208035334 | In-game Shiroma pixel sprite (pink hair, white mage). Source already had alpha; tight crop. |
| `enemies/goblins/goblin.png` | [File:ChocsD2Goblin.png](https://finalfantasy.fandom.com/wiki/File:ChocsD2Goblin.png) | https://static.wikia.nocookie.net/finalfantasy/images/7/7f/ChocsD2Goblin.png/revision/latest?cb=20111128151250 | CD2 Goblin model render (preferred over the concept sheet). Edge flood-fill of black backdrop → alpha; tight crop. |
| `enemies/bombs/bomb.png` | [File:CD2-Bomb.png](https://finalfantasy.fandom.com/wiki/File:CD2-Bomb.png) | https://static.wikia.nocookie.net/finalfantasy/images/a/aa/CD2-Bomb.png/revision/latest?cb=20140314185536 | Official CD2 enemy concept sheet. Cropped top idle variant (y=0–182), white knockout, kept largest connected component. |
| `enemies/skeletons/skeleton.png` | [File:CD2-Skeleton.png](https://finalfantasy.fandom.com/wiki/File:CD2-Skeleton.png) | https://static.wikia.nocookie.net/finalfantasy/images/6/6e/CD2-Skeleton.png/revision/latest?cb=20140315000109 | Concept sheet. Cropped top idle variant (y=0–240), white knockout, largest component. |
| `enemies/tonberries/tonberry.png` | [File:CD2-Tonberry.png](https://finalfantasy.fandom.com/wiki/File:CD2-Tonberry.png) | https://static.wikia.nocookie.net/finalfantasy/images/b/b7/CD2-Tonberry.png/revision/latest?cb=20140315000211 | Concept sheet. Cropped top idle variant (y=0–195), white knockout, largest component. |
| `enemies/malboros/malboro.png` | [File:CD2- Malboro.png](https://finalfantasy.fandom.com/wiki/File:CD2-_Malboro.png) | https://static.wikia.nocookie.net/finalfantasy/images/b/b1/CD2-_Malboro.png/revision/latest?cb=20140314184816 | Concept sheet (filename has a space). Cropped top idle variant (y=0–215), white knockout, largest component. |
| `enemies/behemoths/behemoth.png` | [File:ChocsD2Behemoth.png](https://finalfantasy.fandom.com/wiki/File:ChocsD2Behemoth.png) | https://static.wikia.nocookie.net/finalfantasy/images/e/ec/ChocsD2Behemoth.png/revision/latest?cb=20111128150403 | CD2 Behemoth model render (preferred over `File:CD2-Behemoth.png` sheet). White knockout; tight crop. |

Verified related files (not used as primaries): `File:CD2-Goblin.png` (concept sheet; 3D render used instead), `File:CD2-Behemoth.png` (concept sheet), `File:ChocsD2Croma.png` (black mage, not Shiroma), `File:CD2 Shiroma.png` (CG portrait, 640×480; sprite used for billboard scale).

## Tiles

| Output | Source | Processing |
|---|---|---|
| `tiles/mysterious_dungeon/floor.png` | User-supplied authentic in-game screenshot `attachments/IMG_9717.jpg` (PS1 *Chocobo's Dungeon 2* capture in the project-reference package). Crop `(720, 850)–(976, 1106)` → 256×256 RGB PNG of empty dungeon floor, no characters. | Screenshot crop only. Nearest-filter friendly. |
| `tiles/mysterious_dungeon/wall.png` | User-supplied authentic in-game screenshot `attachments/IMG_9716.jpg`. Crop `(400, 188)–(656, 316)` → 256×128 RGB PNG of the stacked stone wall band. | Screenshot crop only. |

## UI

Not added. HUD numerals are baked into screenshots (not a font atlas). The dialogue panel in `IMG_9721.jpg` has baked-in text, so it is not a reusable empty frame.

## Intentionally unused

- AI-generated low-poly JPEG placeholders previously stored as `chocobo_idle_front.png`, `mog_idle_front.png`, `goblin_base.png`, and fake tile PNGs. Removed so the loader cannot pick them.
- `psx_material.gdshader` on billboards (no texture-alpha sampling).
