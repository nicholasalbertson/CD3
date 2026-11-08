# CD3 — reference-art presentation

The current presentation uses the transparent Chocobo, Mog and goblin PNGs and the brown dungeon textures supplied in `CD3-cursor-cd2-presentation-assets-b5e0.zip`. The later `Update.zip` and three gameplay photos guided the camera, continuous cave walls, white top HUD and blue Mog panel. Gameplay remains the same three-floor prototype.

## Play

Open `project.godot` in **Godot 4.3+** (CI/dev often use 4.3 or 4.7.2), or run `sh run.sh`.
See `UPGRADE_ROADMAP.md` for the sequenced upgrade plan.

- WASD / arrows / QE/ZC: 8-direction move. Shift + direction: face. Space: strike.
- H: heal. Period: wait. G / Enter: descend on stairs. F: forge on stove. P: cycle partner.
- R: retry. N: change seed. Scroll: zoom.
- Tab / the Mog button: controls in a blue dialogue panel. M: map.
- F1: classic/detail world rendering. Text and dialogue remain sharp.

### Mobile / iOS

Touch UI appears on touchscreens, portrait windows, or narrow phone-sized windows (force with `--touch`):

- D-pad / center swipe: move. FACE + pad: turn in place.
- ⚔ attack · ✚ heal · ⬇ stairs · … wait · MAP / HELP / RETRY.
- Keyboard shortcuts still work when a hardware keyboard is attached.

The project prefers stretch-expand, keeps the screen awake, emulates mouse↔touch, uses ETC2/ASTC for mobile textures, and ships an iOS export preset (`export_presets.cfg`). Safe-area insets keep the HUD and pads clear of notches. Sign and bundle IDs are placeholders — set your team ID before exporting from Godot on macOS.

Default output is 1280 × 720, with a low-res hybrid world. The HUD stays at the top and dialogue stays at the bottom in 4:3 and widescreen windows. The HUD shows live floor, HP, energy, dew bottles, and enemy ATB (all numeric rules remain estimates until measured).

## Verify and capture

```sh
sh build.sh --tests-only
sh build.sh
sh run.sh -- --visual-floor 2 --visual-combat --screenshot artifacts/reference-combat.png
sh run.sh -- --visual-dialogue --screenshot artifacts/reference-dialogue.png
sh run.sh --resolution 960x720 -- --screenshot artifacts/reference-4x3.png
```

The full build includes import, gameplay/render assertions, headless startup, a rendered preview and actual GPU shader checks. Rendering needs a graphics display. `GODOT_BIN` can choose another Godot executable; no npm/Python installation is required.

Current reports are in `artifacts/self-test.json`, `render-regressions.json`, `shader-verification.json` and `reference-benchmark.json`. `prototype.png` shows the current presentation; `before-reference-match.png` preserves the previous geometric presentation. See `VALIDATION.md` for measured results.

The supplied artwork contains one pose per active character, so this pass preserves the source art, supports mirrored facing and movement bobbing, and does not invent directional animation frames. The original town scene, complete animation sets, original layouts and exact gameplay formulas remain outside this slice. All numeric gameplay values remain estimates. Asset provenance is in `assets/ASSETS_PROVENANCE.md`.
