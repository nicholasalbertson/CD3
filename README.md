# Ashlantern

Working title for this turn-based dungeon RPG. The playable project is **app/project.godot** (Godot 4.7.2). You start in **Pip's Rest**, then enter **Lantern Hollow**, **Crystal Depths**, or **Ember Sanctuary**.

The cast and art in this branch are original. Pell is the lantern-warden. Wren, a soot-fox, is the partner. Hale and Ivo exist only as debug partners. Numbers in the rules are still **ESTIMATE** unless a test in this repo measured them.

![Lantern Hollow](app/artifacts/ashlantern-lantern.png)

## Play and verify

```sh
sh app/run.sh
sh app/build.sh --tests-only
sh app/build.sh             # also needs a display, for a preview and shader checks
```

`GODOT_BIN=/absolute/path/to/godot` selects the executable.

Town: `1`/`2`/`3` enter a dungeon, `[`/`]` use the chest, `K`/`L` save and load, Tab help. Dungeon: WASD and QE/ZC move, Space strike, H heal, `.` wait, G stairs, F forge, B/V books, U hearth token, Esc pause, M map. Touch controls appear on a narrow window.

## Docs

- [Current status](docs/CONTINUATION_STATUS.md)
- [V1 scope](app/V1_REBUILD.md)
- [Asset provenance](app/assets/ASSETS_PROVENANCE.md)
- [Lantern Hollow checklist](docs/LANTERN_HOLLOW_CHECKLIST.md)
- [Engine note](docs/ADR-001-engine.md)

The repository is **private**. Git history still contains an earlier presentation and its image files. That history was not rewritten.
