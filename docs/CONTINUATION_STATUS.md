# Continuation status

**UTC:** 2026-11-10  
**Branch:** `cursor/ashlantern-original-v1-b044`  
**Base:** `main` at `57b25a97d74514c8a020ca291ad11e367a0a58c3`  
**Engine:** Godot 4.7.2.stable (official), Linux x86_64, llvmpipe  
**Repo visibility:** PRIVATE, confirmed with `gh repo view` on 2026-11-10. The handoff zip was not attached and was not compared.

## Working

- Pip's Rest is a hub: chest, dew/nut/spark shop (ESTIMATE prices), Y rest (Hale mends gear), dungeon keys 1–3.
- A scripted run clears Lantern Hollow, Crystal Depths, and Ember Sanctuary, including bosses, then returns. Death, hearth token, storage, forge, and save/reload have tests.
- Foes can shoot, flee, or call for help. Wren follows, guards, lures, and fetches a nut when hunger is low.
- Books: spark, chill, mend, ward. The forge can repair, upgrade the hook, or set a bright affix. Values are ESTIMATE.
- Attack and hit clips are six and four frames. Deeper floors swap in a second music loop. Pause, help, and the map do not spend a turn.
- Phone layouts at 390×844, 844×390, and 360×780 keep Pell off the touch pad and keep controls inside a sample safe area.
- Save schema version 3. Version 1 and 2 files migrate. Corrupt and future saves are rejected.

## Verified this run

`sh app/build.sh --tests-only` on Godot 4.7.2:

| Check | Result |
| --- | --- |
| import | PASS |
| self-test | PASS, 72 checks, `app/artifacts/self-test.json` |
| render-regressions | PASS, 31 checks |
| smoke | PASS |
| Web export | Built `app/build/web` (threads off, ~38 MB wasm, ~2 MB pck). `index.html` served HTTP 200. Headless Chrome did not finish a Godot frame, so IndexedDB reload is NOT VERIFIED. |
| iPhone device | NOT RUN |
| shader GPU pass | NOT RUN this session |

Baseline before this branch: 49 self-test checks and 29 render checks, PASS, on `57b25a9`.

## Architecture

See `docs/ADR-001-engine.md`. Godot is the game. The web export is a real build. It is not accepted as browser-V1 until a reload of the save is observed. iOS native is NOT RUN.

## Intentionally not done

- iPhone Safari.
- A completed headless-Chrome save reload.
- Rewriting git history.
- Disc measurement. No disc is in this environment.

## Next one slice

Open the web build in a normal browser, confirm `WEB_SAVE_RELOAD_OK` after a reload, and sample frame time.
