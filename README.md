# CD3 — Chocobo's Dungeon 2 presentation prototype

The current tested project is **app/project.godot**. It now uses the supplied transparent Chocobo, Mog and goblin artwork, brown cave texture crops, continuous cave walls, a compact white status HUD and the blue Mog panel shown in the reference photos. The playable loop is the **V1 rebuild slice**: Pip's Rest town hub plus three dungeons (see `app/V1_REBUILD.md`). Numbers remain ESTIMATE.

![Current dungeon presentation](app/artifacts/prototype.png)

## Play and verify

Use Godot **4.7.2**. Open `app/project.godot`, or:

```sh
sh app/run.sh
sh app/build.sh --tests-only
sh app/build.sh             # Also captures a preview and checks actual GPU shader output; needs a display
```

`GODOT_BIN=/absolute/path/to/godot` selects an executable. No npm/Python installation or asset download is needed.

Default launch opens **Pip's Rest** (town). `1`/`2`/`3` enter Lantern Hollow / Crystal Depths / Ember Sanctuary; `K`/`L` save/load locally; `B`/`V`/`U` spark book / chill book / escape feather; `F` forge on a stove; `[`/`]` town chest. In dungeons: WASD/QE/ZC move, Space strike, H heal, `.` wait, G/Enter stairs, Esc pause, Tab help, M map. Touch overlay uses DOWN for stairs (or enter dungeon 1 from town). Opening UI and idling do not advance enemy ATB.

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
