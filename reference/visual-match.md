# Visual match integration — 2026-11-07

## Inputs and resulting presentation

The user requested matching `CD3-cursor-cd2-presentation-assets-b5e0.zip`, then supplied three gameplay photos and `Update.zip`. The first archive's active app has proper RGBA character images and brown screenshot-derived cave textures; these are the current active assets. The photos informed the compact white top HUD, cave surfaces/camera and cream-bordered blue dialogue panel. The town location in Photo 1 is not recreated; its dialogue-box style is used for the Mog controls panel.

The Update.zip partial Sprite3D pass was inspected. Its animation aliases pointed at sprite children and overwrote their height offsets, while pixel_size made the characters several world units tall. The integrated renderer instead sizes each quad explicitly, preserves the image aspect ratio, anchors the bottom vertices at ground level and uses a camera-facing cutout shader. It has no dummy limb nodes. All numerical gameplay rules are unchanged.

## Assets copied unchanged

| Asset | SHA-256 |
| --- | --- |
| chocobo.png | aee8dc013fca2b9d5d5376fc2382e2e4b352cb99839c06d228657b2748d9934e |
| mog.png | 736e061207e0a5fa72f313130624c66eb9bde64af6a03b6336d0dd0eff7ad814 |
| goblin.png | 80ff21aa5e158c3953038e332918c40b24492cdada21bae4d8afc6af59b4570a |
| floor.png | 00fc605fae1438a1ef18d6844dddbadab218b459012f77df716bea6d10df118e |
| wall.png | 3a5abbd3c6f6f5e85eda72a1c04da554ad1c9b7b72d68fa687c153bbd05e1d27 |

The supplied ASSETS_PROVENANCE.md is retained. No new AI artwork or fabricated animation frames were generated. The older painted-checkerboard concepts in historical artifacts/ remain untouched and are not loaded by the current game.

## Reviewable outputs

- app/artifacts/prototype.png: current default dungeon.
- app/artifacts/reference-combat.png: close combat presentation using floor 2.
- app/artifacts/reference-dialogue.png: blue panel with the actual controls.
- app/artifacts/reference-4x3.png: actual 4:3 capture.
- app/artifacts/before-reference-match.png: previous geometric presentation.
- app/artifacts/reference-benchmark.json: latest 120-frame local benchmark.

The game uses the same 13 × 11 estimated simulation and three-floor loop; it does not claim the original map layout, complete character animation or original numerical balance. `Lv1` is a display placeholder. Match claims apply to the supplied artwork, palette and presentation style rather than a pixel-for-pixel reconstruction of every screenshot.
