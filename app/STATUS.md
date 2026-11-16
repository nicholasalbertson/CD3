# CD3 status — V1 core (0.2.0-v1core)

Last updated 2026-11-15. This file is the current, evidence-backed status. Older
documents (`V1_REBUILD.md`, `UPGRADE_ROADMAP.md`, `MECHANICS.md`, `VALIDATION.md`)
describe the earlier presentation prototype and are kept for history; where they
disagree with this file, this file wins.

Labels: **VERIFIED** (implemented and tested, evidence named), **IMPLEMENTED**
(in source, acceptance not fully met), **PARTIAL**, **BLOCKED**, **NOT STARTED**.
Every gameplay number is an **ESTIMATE**: nothing is measured against the
original game.

## How to run, test and build

Godot **4.7.2**. Set `GODOT_BIN` or have `godot`/`godot4` on the path.

```sh
sh app/run.sh                      # play (desktop)
sh app/build.sh --tests-only       # import, self-test, 6-seed playthrough, smoke
sh app/release.sh                  # export Web + Linux to dist/, write dist/MANIFEST.json
```

`release.sh` needs the 4.7.2 export templates `web_nothreads_release.zip` and
`linux_release.x86_64`. Serve `dist/web/` over HTTP(S) and open `index.html`;
on an iPhone, "Add to Home Screen" runs it full screen.

Longer checks:

```sh
godot --headless --path app --script res://e2e_playthrough.gd -- --seeds 20
godot --headless --path app --script res://e2e_playthrough.gd -- --seeds 12 --profile naive --cap 20000 --report-only
```

Controls: arrows/WASD + QEZC move (Shift turns in place), Space attack, `.` wait,
Enter use/stairs, I bag, M map, Esc menu. Gamepad: D-pad, A attack, B wait, X bag,
Y use, Start menu. Touch: 8-way pad with wait in the centre, ATK / USE / BAG,
MAP / MENU.

## Evidence (this commit, Linux x86_64, headless)

| Check | Result |
| --- | --- |
| Self-test (`tests.gd`) | 140 checks, all pass |
| Self-test inside the exported Linux binary | 140 checks, all pass |
| Careful bot, full game, 20 seeds | 20/20 win, mean 0.15 deaths, 1,553–3,486 actions |
| Casual ("naive") bot, 12 seeds | 12/12 win, mean 5.9 deaths (4–8), 3,395–5,789 actions |
| Web export in headless Chrome, iPhone-sized touch viewport | boots, New Game, walk, enter dungeon, attack, bag; save survives reload |
| Screens | `artifacts/prototype.png`, `phone-portrait.png`, `phone-landscape.png` |

Not evidence of: a human playtest, real iPhone Safari, real GPU frame rate, or
audible sound in a browser.

## Deliverables

| | Status | Notes |
| --- | --- | --- |
| D01 audit and baseline | VERIFIED | Baseline suite recorded before changes; this file is the inventory. Architecture diagram not drawn. |
| D02 playable core | VERIFIED (bot) | Town, three dungeons, bosses, victory/defeat, completed by script on 20 seeds. No human playthrough recorded. |
| D03 combat and AI | VERIFIED (tests) | 8-way, ATB scheduler, telegraphs, boss phases; deterministic replay tested. Goblin and Tonberry have no special behaviour. |
| D04 inventory and progression | VERIFIED (tests) | Claws, saddles, durability, forging, hunger, books, feathers, shop, storage, death penalty. Small item pool. |
| D05 town and companion | PARTIAL | Hub works; Mog follows and fights. No characters to talk to, no dialogue, one partner. |
| D06 graphics and animation | PARTIAL | Readable 2.5D view, per-dungeon tiles and lighting, rock caps instead of void. Sprites are static billboards; no attack/hurt/defeat frames. Art is unlicensed reference art. |
| D07 audio | IMPLEMENTED | Fully procedural SFX and four music loops, volume/mute saved. Not verified by ear in a browser; loops are short. |
| D08 platforms | PARTIAL | Portrait and landscape touch layouts, safe-area insets, keyboard, gamepad. Web build verified in emulated mobile Chrome only. Real iPhone untested. iOS preset has a placeholder bundle id; native packaging not evaluated. |
| D09 saves | VERIFIED (tests) | `cd3-save` v2, checksum, backup, v1 migration, corrupt-save handling, interrupt autosave; web reload verified. |
| D10 testing and QA | PARTIAL | Tests and CI workflow exist. No screenshot comparison, no device performance numbers. CI has not run on GitHub yet. |
| D11 packaged releases | IMPLEMENTED | `release.sh` builds Web + Linux with a checksum manifest. No Windows/macOS build; builds are private only. |
| D12 handoff | PARTIAL | This file plus PR history. Older docs not rewritten. |

## Difficulty

Two scripted players set the yardstick. The careful one (dodges every warned
attack, shops, forges, reads books) finishes with 0–1 deaths but routinely drops
below 15% HP. The casual one (ignores warnings, only buys Dew Bottles) dies 4–8
times per run. Skill matters a lot; the numbers are not obviously too easy.
The open problem is the economy: both finish with 1,500–3,800 unspent gil
because nothing is sold after Mythril gear.

## Known defects and gaps

1. All sprites and tiles are Square Enix art from a fan wiki or screenshot crops
   (`assets/ASSETS_PROVENANCE.md`). **No build may be distributed** until they
   are replaced with original or licensed art. Names (Chocobo, Mog, Tonberry…)
   carry the same restriction.
2. Bosses reuse Goblin and Skeleton sprites.
3. No animation beyond bob, squash and hit flash.
4. Gil has no late-game sink.
5. Godot reports 10 leaked objects at exit after the self-test.
6. `world_view.gd` still inherits from the prototype `reference_world.gd` /
   `visual_world.gd`; `render_regressions.gd` and `shader_verification.gd` test
   that old chain and are no longer part of the build.
7. Touch buttons stay on screen behind open menus.
8. Web build is ~43 MB (39 MB engine); first load is slow on mobile data.

## Next

1. Run on a real iPhone (Safari and Home Screen) and record frame rate and audio.
2. Gil sinks and a wider item/enemy pool; give Goblin and Tonberry behaviours.
3. Attack/hurt/defeat frames; boss sprites.
4. Original art and fuller music, which unblocks any distribution.
5. Fold the prototype base classes into `world_view.gd` and delete the rest.
