# Ashlantern web-psx — license ledger

Publish root for this build is **`web-psx/` only**. Nothing under `app/`, `web-dist/`, `reference/`, `attachments/`, or `supplied-material/` is part of the static site.

**No Chocobo's Dungeon 2 / Square Enix character art, tile crops, names, or music ship from this tree.**

| Path | What it is | License / stance |
| --- | --- | --- |
| `src/sim.js`, `src/game.js`, `src/models.js`, `src/models2.js` | Game rules, UI, coded character/prop meshes | Original project work (Full Stack Assets) |
| `src/story.js`, Watch Seal and combat cues in `src/game.js` | Original Ashlantern story text, procedural inlay and telegraph | Original project work; no imported game art or audio |
| `src/save.js` | Versioned dual-slot save envelope | Original project work |
| `index.html`, `style.css` | Shell and phone layout | Original project work |
| `assets/tex/*.png` | Procedural environment textures (from `tools/gen_env_textures.py`) | Original project work — not screenshot crops |
| `assets/audio/*.mp3` | Synthesized area beds, boss bed, and SFX (including reconstructed Exp002 fifth cue `music_boss_warden.mp3`) | Original project work |
| `vendor/three.module.min.js` + `vendor/jsm/**` | three.js r162 | MIT — see `vendor/THREE_LICENSE.txt` |
| `assets/music/local_forecast_elevator.mp3` | Optional host-fetched track | Kevin MacLeod "Local Forecast - Elevator", [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); credited in-game. Game falls back to original beds if missing |

A public commercial launch still needs its own legal review. This ledger is the engineering quarantine record for the web publish tree, not a storefront EULA.
