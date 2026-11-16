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

CI targets Godot 4.7.2 and matching export templates. A local 4.6.3 compatibility run is recorded separately. Actual iPhone testing, replacement art/animation, screenshot baselines and native platform acceptance remain unfinished. No public release is implied.
