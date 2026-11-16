# CD3 — Chocobo's Dungeon 2 rebuild (private)

Godot 4.7.2 project under `app/`. The V1 core is a complete loop: Pip's Rest town, three dungeons (Lantern Hollow, Crystal Depths, Ember Sanctuary), three bosses, equipment, hunger, saves, touch controls. **Current status, evidence and known defects: [`app/STATUS.md`](app/STATUS.md).** All gameplay numbers are ESTIMATE. Private build only: the bundled art is unlicensed reference art and must not be distributed.

![Dungeon, desktop](app/artifacts/prototype.png)

## Play and verify

```sh
sh app/run.sh                  # play
sh app/build.sh --tests-only   # import, self-test, playthrough smoke
sh app/release.sh              # Web + Linux builds into dist/ with a checksum manifest
```

`GODOT_BIN=/absolute/path/to/godot` selects an executable. Controls: arrows/WASD + QEZC move, Space attack, `.` wait, Enter use/stairs, I bag, M map, Esc menu; gamepad and touch are supported (see `app/STATUS.md`).

## Reference integration

The character PNGs and cave crops are copied unchanged from `CD3-cursor-cd2-presentation-assets-b5e0.zip` / `Update.zip`. Real alpha, source image proportions and ground anchors replace the previous geometric models. The supplied photos guide the camera and interface. The original town location, exact maps and full directional animation are not recreated by this presentation pass.

- [Visual match record and asset hashes](reference/visual-match.md)
- [Asset provenance](app/assets/ASSETS_PROVENANCE.md)
- [Renderer setup](app/HYBRID-RENDERING.md)
- [Validation and performance](app/VALIDATION.md)
- [Estimated gameplay mechanics](app/MECHANICS.md)

![Mog panel](app/artifacts/reference-dialogue.png)

## Source and limitations

The root **app/** project is the current build. Historical `artifacts/` and `attachments/` content is preserved; the old `artifacts/app/` prototype is not the current game. The source images in older concept folders remain references.

All numeric gameplay values remain estimates (XP/`Lv` is a stub). The supplied images provide limited poses, not full directional sheets. Original-or-better fidelity and hardware 60+ FPS targets remain unverified. This host uses Mesa llvmpipe software rendering; current reports are local execution evidence, not GitHub CI results. Public shipping still requires a Square Enix license.
