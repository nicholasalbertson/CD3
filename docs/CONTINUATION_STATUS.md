# Continuation status

**UTC:** 2026-11-10  
**Branch:** `cursor/ashlantern-original-v1-b044`  
**Base:** `main` at `57b25a97d74514c8a020ca291ad11e367a0a58c3`  
**Engine:** Godot 4.7.2.stable (official), Linux x86_64, llvmpipe  
**Repo visibility:** PRIVATE, confirmed with `gh repo view` on 2026-11-10. The handoff zip was not attached and was not compared.

Art of characters, enemies, and bosses was not redrawn. Floors, walls, town props, fog, and the HUD were rebuilt with flat colors and no noise textures. No Square Enix material was added.

## Environment pass (2026-11-10)

Runtime floors and walls use `env_smooth.gdshader` (toon). Floor tiles pick one of four painted variants, with a per-cell rotation, so a room does not repeat one stamp. Wall tops use a darker cap texture (moss, cap stone, or cooled crust) so the floor stays the lighter surface. Torches are a post, an iron bracket, a cup, and a flipbook flame, with a flickering point light and a soft pool on the floor. Pip's Rest has six buildings, a cobble lane, a square fountain, fences, signboards, crates, barrels, flower beds, a hedge line, and a cliff behind the roofs. Each area has its own fog color and grade (saturation, contrast, brightness). Character sprites were not redrawn.

Shadow maps run only with a display and full quality, at a 1024 map so llvmpipe can keep up. Fullscreen glow and SSAO are off: this Compatibility renderer does not show SSAO, and the glow pass dropped the dungeon under 30 FPS. Full quality renders at height 360. Low quality stays at height 140 with shadows, decals, and extra lights off.

Frame time, same llvmpipe command, 1280×720, dungeon 1, seed 42, 2.5 s after a 0.75 s warmup: before this cap-and-town pass, full quality was **41.5 FPS** at height 360. After it, two samples were **32.1** and **31.3 FPS**. Low quality was **48.8 FPS** at height 140 (it was 82.8 before the extra caps and props). Both stay above 30. The dev FPS label is hidden unless `--debug-fps` is passed.

After shots from the cap pass: `app/artifacts/vis4-town.png`, `vis4-lantern.png`, `vis4-crystal.png`, `vis4-ember.png`.

## Play and lawn pass (2026-11-10)

Town grass is a desaturated olive sampled in world space, with tiles overlapped so the lawn reads as one surface. The area name is a fading card under the HUD, clear of the minimap, instead of a banner across the middle. Wall caps are smaller rotated slabs so the top edge is broken. The title offers New game, Continue, and Options. Enter after a loss or a clear returns to Pip's Rest (a loss keeps the halved purse and an empty pack). Stairs are marked in the world and on the cue line. Gamepad: D-pad and stick move, A attacks, B heals, X takes the stairs, Y waits, Start pauses, Back opens settings.

Balance, 12 seeds per dungeon, rest plus up to 3 dew, ESTIMATE: Lantern 12/12 mean EN 48, Crystal 12/12 mean EN 27, Ember 12/12 mean EN 77. Ember hunger stays at one tick, the boss floor does not ambush, and the last hearth mends the hook and leaves two dew.

Native frame time, same llvmpipe command: full quality **31.2 FPS** at height 360 with a 512 shadow map. Low quality **45.0 FPS** at height 140.

Web export `app/build/web` (gitignored). Headless Chrome, SwiftShader: `WEB_CAMPAIGN_SAVED`, then reload `WEB_CAMPAIGN_MATCH` with the same fingerprint, then `WEB_CORRUPT_REJECTED` and `WEB_V1_MIGRATED`. Warmed browser FPS **7.6** at both low (height 140) and full (height 360). iPhone Safari was not run.

Shots: `app/artifacts/vis5-town.png`, `vis5-lantern.png`, `vis5-ember.png`.

What still falls short: floor seams are still visible, wall caps read as dark slabs more than chipped stone, Ember's grade is very red, and the town grass still breaks into tiles. The web build was not re-exported this pass.

## Later areas (same day)

Ember Sanctuary, prepared 4-seed sweep: **3/4** clears, mean EN **46** on the clears (Lantern 4/4 mean 50, Crystal 4/4 mean 27). One Ember seed still dies. ESTIMATE: Ember steps give a heat-break of +22 energy, and Ember blows are 1 lighter.

Also in this tree: a shrine room, a seeded shop special (22 coins), Wren's stay order and a saved partner level, three Pip's Rest lines, an ending blurb, victory/defeat/boss stings, a 20×40 fuzz, an out-of-bounds save cell that is ignored, and `app/WEB.md` plus `app/web/manifest.webmanifest`. Self-test is 93 checks.

## Working

- Pip's Rest is a hub: chest, dew/nut/spark shop (ESTIMATE prices), Y rest (Hale mends gear), dungeon keys 1–3.
- A scripted run clears Lantern Hollow, Crystal Depths, and Ember Sanctuary, including bosses, then returns. Death, hearth token, storage, forge, and save/reload have tests.
- Foes can shoot, flee, or call for help. Wren follows, guards, lures, and fetches a nut when hunger is low.
- Books: spark, chill, mend, ward, sleep, and purge. Poison, sleep, and confusion show as PSN / SLP / CNF. The forge can repair, upgrade the hook up to the gear rank, plate the coat, or set a bright affix. Values are ESTIMATE. A boss that drops to half health rears back and telegraphs the next blow. Monster houses rush one foe on floor 1 and two later, and they do not stack onto an already crowded floor.
- Movement, hits, knockback, hit-stop, death dissolve, and pickups are code and shader effects on the existing sprites. The camera eases. A floor change fades.
- Each dungeon and the town have a synthesized loop, a quieter ambience bed, and a pool of four sound effects so a new sound does not cut the previous one.
- Phone layouts at 390×844, 844×390, and 360×780 keep Pell off the touch pad. Controls are large, translucent, and drawn with icons. The narrow HUD uses two short lines instead of one clipped line.
- Title screen, F2 settings (text size, music volume, speed, quality, reduced motion, colorblind marks, hard mode, key remap), a seven-step Lantern Hollow tutorial that Backspace can skip, a message log, X auto-explore, hold-to-run, and a minimap that uses shape as well as color. Inventory, map, settings, the hint, and the tutorial skip do not spend a turn. The tutorial step is stored in the save.
- Per-dungeon grade, exponential fog, and the existing soft blob shadows. A ring of floor tiles fills the view around the grid.
- Save schema version 4. It stores the cell, gear, inventory, storage, status turns, tutorial step, and run stats. Version 1, 2, and 3 files still load. Corrupt and future saves are rejected. After the three dungeons, key 4 opens the ash gallery, a four-floor bonus that reuses the existing tiles. Hard mode is optional and ESTIMATE.

## Verified this run

`sh app/build.sh --tests-only` on Godot 4.7.2:

| Check | Result |
| --- | --- |
| import | PASS |
| self-test | PASS, 86 checks, `app/artifacts/self-test.json` |
| render-regressions | PASS, 31 checks |
| smoke | PASS |
| Native frame time | Same command both times: llvmpipe, 1280×720, dungeon 1 seed 42, 2.5 s, `--benchmark`. Before this pass, render height 240: **59.2 FPS**. After, full quality height 240: **70.9** and **73.0 FPS** (two samples). Low quality height 140: **94.0 FPS**. |
| Web campaign save | Headless Chrome ran a town-plus-dungeon slice, printed `WEB_CAMPAIGN_SAVED`, and after reload printed `WEB_CAMPAIGN_MATCH` with the same fingerprint (dungeon 1, floor 1, HP 20, EN 98, $40, inventory dew/book/hearth/dew, chest nut, hook bonus 1, bright affix, coat guard 1, player 4,3, tutorial step 4). Then `WEB_CORRUPT_REJECTED` and `WEB_V1_MIGRATED`. |
| Web frame time | Same headless Chrome window, in-game counter. Before: about **7.4 FPS** at height 240. After full quality: **15.3 FPS** at height 240. After the default low setting: **24.8 FPS** at height 140. |
| Balance sweep | 4 seeds × 3 dungeons, prepared with rest and up to 3 dew. ESTIMATE. Lantern 4/4 clears, mean EN 50. Crystal 4/4, mean EN 27. Ember 2/4, mean EN 1.5 on the clears. 10 clears, 2 deaths, 0 stalls. |
| Fuzz | 12 seeds × 30 random actions stayed inside the grid and the legal statuses. |
| iPhone device | NOT RUN |
| shader GPU pass | NOT RUN this session (`sh app/build.sh` without `--tests-only`) |

Baseline before this branch: 49 self-test checks and 29 render checks, PASS, on `57b25a9`.

Screenshots from this pass:

- `app/artifacts/guide-lantern.png` — first tutorial step
- `app/artifacts/guide-town.png`
- `app/artifacts/guide-phone.png`
- `app/artifacts/web-campaign.png` — browser campaign, low quality, about 24.8 FPS
- `app/artifacts/web-campaign-reload.png` — after reload, v1 migration visible in the HUD
- `app/artifacts/web-full.png` — browser full quality, about 15.3 FPS

## Architecture

See `docs/ADR-001-engine.md`. Godot is the game. The web export is a real build. Headless Chrome reloaded a real campaign save and also rejected a corrupt file and migrated a version-1 file. iOS native is NOT RUN.

## Intentionally not done

- iPhone Safari, and a campaign save reloaded in a phone browser rather than headless Chrome.
- Rewriting git history, or redrawing the original sprites.
- Disc measurement. No disc is in this environment.
- Ember Sanctuary is still the thin dungeon: 2 of 4 prepared seeds died, and the clears came back with almost no energy. That margin is ESTIMATE and still too tight.

## Next one slice

Play the web build on a device GPU, confirm a real K/L save survives reload, and sample frame time there. iPhone stays NOT RUN until a device is available.
