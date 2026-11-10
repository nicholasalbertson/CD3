# Continuation status

**UTC:** 2026-11-10  
**Branch:** `cursor/ashlantern-original-v1-b044`  
**Base:** `main` at `57b25a97d74514c8a020ca291ad11e367a0a58c3`  
**Engine:** Godot 4.7.2.stable (official), Linux x86_64, llvmpipe  
**Repo visibility:** PRIVATE, confirmed with `gh repo view` on 2026-11-10. The handoff zip was not attached and was not compared.

Art was not redrawn in this pass. Existing original sprites stay as they are. No Square Enix material was added.

## Working

- Pip's Rest is a hub: chest, dew/nut/spark shop (ESTIMATE prices), Y rest (Hale mends gear), dungeon keys 1–3.
- A scripted run clears Lantern Hollow, Crystal Depths, and Ember Sanctuary, including bosses, then returns. Death, hearth token, storage, forge, and save/reload have tests.
- Foes can shoot, flee, or call for help. Wren follows, guards, lures, and fetches a nut when hunger is low.
- Books: spark, chill, mend, ward. The forge can repair, upgrade the hook, or set a bright affix. Values are ESTIMATE.
- Movement, hits, knockback, hit-stop, death dissolve, and pickups are code and shader effects on the existing sprites. The camera eases. A floor change fades.
- Each dungeon and the town have a synthesized loop, a quieter ambience bed, and a pool of four sound effects so a new sound does not cut the previous one.
- Phone layouts at 390×844, 844×390, and 360×780 keep Pell off the touch pad. Controls are large, translucent, and drawn with icons. The narrow HUD uses two short lines instead of one clipped line.
- Title screen, F2 settings (text size, music volume, speed), tutorial hint, message log, X auto-explore, hold-to-run on the move keys, and a minimap. Inventory, map, settings, and the hint do not spend a turn.
- Per-dungeon grade, exponential fog, and the existing soft blob shadows. A ring of floor tiles fills the view around the grid.
- Save schema version 3. Version 1 and 2 files migrate. Corrupt and future saves are rejected.

## Verified this run

`sh app/build.sh --tests-only` on Godot 4.7.2:

| Check | Result |
| --- | --- |
| import | PASS |
| self-test | PASS, 75 checks, `app/artifacts/self-test.json` |
| render-regressions | PASS, 31 checks |
| smoke | PASS |
| Native frame time | `BENCHMARK_RESULTS` on llvmpipe, 1280×720, render height 240, dungeon 1: about 50 FPS over 2.5 s (`BELOW_TARGET` against 60). |
| Web export | Rebuilt `app/build/web` (threads off, ~38 MB wasm, ~2.2 MB pck). Headless Chrome loaded the page, drew a frame, printed `WEB_SAVE_WROTE`, and after a reload printed `WEB_SAVE_RELOAD_OK`. The in-game counter on that frame read about 7.5 FPS. |
| iPhone device | NOT RUN |
| shader GPU pass | NOT RUN this session (`sh app/build.sh` without `--tests-only`) |

Baseline before this branch: 49 self-test checks and 29 render checks, PASS, on `57b25a9`.

Screenshots from this pass:

- `app/artifacts/ashlantern-town.png`
- `app/artifacts/ashlantern-lantern.png`
- `app/artifacts/ashlantern-crystal.png`
- `app/artifacts/ashlantern-ember.png`
- `app/artifacts/ashlantern-phone.png`
- `app/artifacts/ashlantern-phone-landscape.png`
- `app/artifacts/ashlantern-web.png`

## Architecture

See `docs/ADR-001-engine.md`. Godot is the game. The web export is a real build. A headless Chrome reload of the probe file succeeded. That probe writes `user://web_probe.json`; it is not a full playthrough save. iOS native is NOT RUN.

## Intentionally not done

- iPhone Safari.
- A full campaign save (not just the probe file) reloaded in a phone browser.
- Rewriting git history, or redrawing the original sprites.
- Disc measurement. No disc is in this environment.
- 60 FPS on llvmpipe. Native was about 50. The browser sample was about 7.5.

## Next one slice

Play the web build on a device GPU, confirm a real K/L save survives reload, and sample frame time there. iPhone stays NOT RUN until a device is available.
