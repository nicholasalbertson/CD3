# Continuation status

**UTC:** 2026-11-10  
**Branch:** `cursor/ashlantern-original-v1-b044`  
**Implementation commit:** `11fc2adcaee8483ed6a8a8fb0c2d0bc10074418d`  
**Base:** `main` at `57b25a97d74514c8a020ca291ad11e367a0a58c3`  
**Engine:** Godot 4.7.2.stable (official), Linux x86_64, llvmpipe  
**Repo visibility:** PRIVATE, confirmed with `gh repo view` on 2026-11-10. The handoff zip was not attached (corrupt archive, no central directory) and was not compared.

## Working

- Pip's Rest and the three dungeons still run on the existing turn, hunger, trap, forge, save, and boss rules.
- Original cast: Pell (player), Wren (partner). Hale and Ivo are debug-only.
- Original enemy sheets and bosses, with idle / walk / attack / hit / faint.
- Themed tiles, grade, and glow for Lantern Hollow, Crystal Depths, and Ember Sanctuary.
- Combat feedback: damage numbers, hit flash, screen shake, boss-blast telegraph, hunger vignette, trap markers.
- Synthesized music and SFX.
- HUD bars plus the existing text line. Touch controls still show on a narrow window.
- Save schema version 2. Version 1 files migrate partner and item names. Corrupt and future versions are rejected. Legacy path `user://cd2_v1_save.json` is read once if the new file is missing.

## Verified this run

`GODOT_BIN` pointed at Godot 4.7.2. Command: `sh app/build.sh --tests-only`.

| Check | Result |
| --- | --- |
| import | PASS |
| self-test | PASS, 57 checks, `app/artifacts/self-test.json` |
| render-regressions | PASS, 29 checks, `app/artifacts/render-regressions.json` |
| smoke | PASS |
| iPhone device | NOT RUN |
| browser export | NOT RUN |
| shader GPU pass | NOT RUN this session (needs `sh app/build.sh` without `--tests-only`) |

Baseline on `57b25a9` before these edits: the same command, 49 self-test checks and 29 render checks, all PASS.

Fresh screenshots, display `:1`, llvmpipe, seed 42:

- Before, baseline commit: `/opt/cursor/artifacts/before-lantern.png` (comparison only, not a runtime asset)
- After: `app/artifacts/ashlantern-town.png`, `ashlantern-lantern.png`, `ashlantern-crystal.png`, `ashlantern-ember.png`, `ashlantern-combat.png`, `ashlantern-phone.png`

The capture window's own FPS sample is a 12-frame startup sample, not a 60 FPS hardware result.

## Architecture

Godot remains the only game. A browser or iOS export has not been built, so option A in `docs/ADR-001-engine.md` is a working hypothesis, not an accepted release path. A second TypeScript game was not started.

## Intentionally not done

- Full town-to-boss manual play of all three dungeons on a phone.
- Web or iOS packaging.
- Rewriting git history to drop the earlier art.
- Disc measurement (L0). No disc is in this environment.

## Next one slice

Make the billboards and touch layout readable on a real narrow phone without covering Pell, then run one full Lantern Hollow clear on that layout. Device test stays NOT RUN until a phone is available.
