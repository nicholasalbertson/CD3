# CD3 — private dungeon RPG development

Current version: **0.3.0-depth**, continuing merged PR #9. Active Godot project: `app/project.godot`.

The game has a three-dungeon ATB loop, town, save/backup/migration, expanded equipment and consumables, paid training/tempering, original town dialogue, companion orders and a guided first floor. The inherited reference-art release gate remains open.

- [Current status](app/STATUS.md)
- [Mechanics and data](app/MECHANICS.md)
- [Validation and limitations](app/VALIDATION.md)
- [Remaining work](app/UPGRADE_ROADMAP.md)

```sh
sh app/run.sh
sh app/build.sh --tests-only
sh app/release.sh --all-platforms
```

`GODOT_BIN=/absolute/path/to/godot` selects an executable. No npm/Python installation or asset download is needed.

WASD/arrows move, Shift + direction faces, Space strikes, H heals, period waits, E descends on stairs, R retries and N changes the seed. Tab opens the Mog controls panel, M toggles the map, scroll zooms and F1 changes world detail. Opening UI and idling do not advance enemy ATB.

## Reference integration

The character PNGs and cave crops are copied unchanged from `CD3-cursor-cd2-presentation-assets-b5e0.zip` / `Update.zip`. Real alpha, source image proportions and ground anchors replace the previous geometric models. The supplied photos guide the camera and interface. The original town location, exact maps and full directional animation are not recreated by this presentation pass.

- [Visual match record and asset hashes](reference/visual-match.md)
- [Asset provenance](app/assets/ASSETS_PROVENANCE.md)
- [Renderer setup](app/HYBRID-RENDERING.md)
- [Validation and performance](app/VALIDATION.md)
- [Estimated gameplay mechanics](app/MECHANICS.md)
- [Curated 41-item upgrade roadmap](reference/CD3-UPGRADE-ROADMAP.md)
- [Machine-readable upgrade backlog](reference/cd3-upgrade-backlog.json)
- [PSX reverse-engineering evidence ledger](reference/PSX-RESEARCH-EVIDENCE.md)

![Mog panel](app/artifacts/reference-dialogue.png)

## Source and limitations

The root **app/** project is the current build. Historical `artifacts/` and `attachments/` content is preserved; the old `artifacts/app/` prototype is not the current game. The source images in older concept folders remain references.

All numeric gameplay values remain estimates. `Lv1` is a display placeholder until progression exists. The supplied images provide one pose per active character, not directional animation sheets. The original-or-better fidelity and hardware 60+ FPS targets remain unverified. This host uses Mesa llvmpipe software rendering; current reports are local execution evidence, not GitHub CI results.
CI targets Godot 4.7.2 and matching export templates. A local 4.6.3 compatibility run is recorded separately. Actual iPhone testing, replacement art/animation, screenshot baselines and native platform acceptance remain unfinished. No public release is implied.
