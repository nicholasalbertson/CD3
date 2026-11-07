# Asset Provenance — Chocobo's Dungeon 2 Presentation Slice

**Scope:** Presentation PNGs and derived directional frames. No claim of redistribution license from Square Enix / rights holders. Sources: Final Fantasy Wiki CD2 image category (MediaWiki API) and authentic gameplay screenshot crops. Local prototype / research use only.

## Primary character / enemy art
See prior table in git history for wiki File: URLs. Primaries live at:
- `characters/chocobo/chocobo.png`, `characters/mog/mog.png`, `characters/cid/cid.png`
- `enemies/goblins/goblin.png` (+ bomb/skeleton/tonberry/malboro/behemoth family primaries)

## Directional animation frames (derived)
`idle/` and `walk/` for chocobo, mog, goblin, cid contain N/S/E/W variants built from authentic primaries via mirror / brightness / lean / bob (Pillow). **Not** AI-generated and **not** claimed as original multi-angle rips. `reference_world.gd` selects frames from facing + movement. Attack/hit/down remain out of scope.

## Tiles
`tiles/mysterious_dungeon/floor.png` and `wall.png` are authentic gameplay screenshot crops.

## Performance
Soft-GL (llvmpipe): capped **60 FPS VERIFIED**; uncapped headroom measured via `--benchmark`. Hybrid path uses low-res SubViewport (`render_height` ESTIMATE 240).

## Copyright / usage caveat
Square Enix (and related rights holders) own Chocobo's Dungeon 2 art. Wiki hosting is not a redistributable license for this repository.
