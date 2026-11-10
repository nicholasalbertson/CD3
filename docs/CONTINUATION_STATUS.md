# Continuation status

**UTC:** 2026-11-10  
**Branch:** `cursor/ashlantern-original-v1-b044`  
**Base:** `main` at `57b25a97d74514c8a020ca291ad11e367a0a58c3`  
**Engine:** Godot 4.7.2.stable (official), Linux x86_64, llvmpipe  
**Repo visibility:** PRIVATE, confirmed with `gh repo view` on 2026-11-10. The handoff zip was not attached and was not compared.

Art of characters, enemies, and bosses was not redrawn. Floors, walls, town props, fog, and the HUD were rebuilt with flat colors and no noise textures. No Square Enix material was added.

## Definition of done

Each round takes its work from the largest open items here and in the latest gap list. Sprites stay as they are. Everything added is original.

- [x] Campaign beginning, middle, and ending: title, a short intro, three dungeons with town between them, and an ending line when all three are clear
- [ ] The ending is one line, not a scene you remain in
- [x] All three dungeons, plus an endless gallery after the clears and a local board of the best floor
- [ ] The gallery reuses the same rooms. It is not its own place
- [x] Menus for the title, pack, status, smith, settings, pause, and map
- [ ] One save file, not a set of slots
- [x] A seven-step tutorial whose skip is remembered
- [ ] The tutorial does not teach the smith, the link, or the curses
- [x] The prepared 12-seed sweep clears every dungeon
- [ ] That curve is the sweep bot, not a spread of players
- [x] Original music per area, with chords, a bass line, drums, and a short reverb, plus the effect voices
- [ ] The beds are still simple synthesis
- [x] Self-test, render checks, and the fuzz stay inside the map
- [ ] Softlocks outside that suite are not fully hunted
- [x] Native play stays near 30 FPS on llvmpipe at height 360, and the web build saves
- [ ] Web SwiftShader is still short of comfortable play. There is no shipping desktop build. iPhone Safari was not run
- [x] Remap, text size, reduced motion, and a colorblind toggle
- [ ] The colorblind toggle does not restyle every mark, and saves are still one slot

Biggest open items: several save slots, a tutorial that covers the smith and the link, and a web frame rate someone can play.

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

## Web, brick, and story pass (2026-11-10)

The web preset merges the floor into one mesh and the walls into one MultiMesh, drops point lights and the post pass, and starts at height 96. It then measures FPS and can drop to 64 or rise to 140. Headless Chrome on SwiftShader: warmed probe **13.6 FPS**, steadier autotune sample **14.9 FPS**, against **7.6** before this pass (about 1.9x, just short of 2x). `WEB_CAMPAIGN_SAVED` still matches on reload. A real GPU is not in this machine. Native llvmpipe already holds about 31 FPS at height 360 with shadows, so a laptop or phone GPU on the web preset should be above 30. That is an expectation, not a measurement. See `app/WEB.md`.

Dungeon brick courses are staggered, with mixed widths, tint, grime, and missing bricks (`vis6-lantern.png`, `vis6-ember.png`). New Game plays a three-line original intro. Hale, the stall, and the chest change lines as dungeons are cleared. Each dungeon has two floor events: Lantern echo and a lore scrap, Crystal well and a lore scrap, Ember kiln and a lore scrap. Boss floors play `music_boss_lantern_hollow`, `music_boss_crystal_depths`, and `music_boss_ember_sanctuary`. Settings has a music slider (9/0) and an effects slider (7/8). Wren at level 2 can cover a blow, and at level 3 can mark every trap on the floor.

Native full quality **31.6 FPS** at height 360. Balance stayed 12/12 on all three dungeons (Ember mean EN 78). Self-test is 100 checks. Render checks 31.

## Quality-bar gaps

Judged only as a feel target. Nothing from that game was copied.

| Area | Where it stands | Gap |
| --- | --- | --- |
| Cohesive art | Rooms have a palette and props. Sprites are unchanged. | Sprites and rooms still look like two games. Dungeons read as blocks. |
| Combat juice | Squash, hit-stop, shake, and larger numbers exist. | Hits do not yet feel weighty. Attack recovery is thin. |
| Grid feel | Steps tween. Hold-to-repeat works. | Turns do not snap with the clarity of a finished crawler. |
| Monsters | A few roles: chase, flee, shot, call, venom, boss charge. | Not a roster of readable, different creatures. |
| Items and forge | Unidentified scrap, stove, hook upgrade, a few books. | No real crafting chain or "do I identify this now" tension. |
| Partner | Follow, guard, lure, stay, cover, mark. Level is saved. | Cover and mark are the only level skills. Little teamwork in a fight. |
| Floor events | Shrine, house, secret, echo, well, kiln, lore. | Still rare. A floor can feel empty. |
| Hub | Shop, chest, rest, dialogue that tracks clears. | The town does not change its layout or stock in a memorable way. |
| Music | Original loops plus three boss beds and stings. | Short and thin. Not yet a theme you would hum. |

Next work, biggest gap first: combat feedback and room readability without redrawing sprites. Then a thicker item and partner loop. Music after that.

## Combat, items, and music pass (2026-11-10)

Hits now stop longer as the damage grows, shake with the blow, nudge the foe back, squash and lunge the existing sprite, flash it, and throw sparks. A killing blow bursts. Callouts say HIT, CRIT, COMBO, MISS, or DOWN. The hit sound is layered with a spark. Sprites keep a darker contact shadow, a rim sampled from their own alpha, a warm tint when a torch is near, and a small idle bob. None of the sprite sheets were redrawn.

A sealed bundle identifies at the stove into lamp oil or a Wren charm. Oil steadies hunger. The charm teaches Wren the shared strike. Order sync, from level 2, adds her weight when she is beside you. That bonus is ESTIMATE and off unless you ask for it, so the old strike numbers stay put.

Area songs and boss beds are two sections long, about twelve seconds, still synthesized here.

Native full quality **31.2 FPS** at height 360. Balance stayed 12/12 (Ember mean EN 78). Shots: `app/artifacts/vis7-combat.png`.

### Gap list after this pass

| Area | Where it stands | Gap |
| --- | --- | --- |
| Cohesive art | Rim, contact shadow, and torch tint help the sprites sit. | Sprites and rooms are still two styles. Rooms are still blocky. |
| Combat juice | Stop, shake, lunge, squash, sparks, callouts, layered hit. | Recovery and magic still feel lighter than a finished crawler. |
| Grid feel | Steps tween. The lunge sells the attack. | A step does not yet have the snap of a dedicated grid game. |
| Monsters | Roles exist. Death bursts. | Still not a roster of readable, different creatures. |
| Items and forge | Identify, oil, charm, hook upgrade. | The forge is a short menu, not a crafting game. |
| Partner | Sync combo, cover, mark, plus the older orders. | One combo. Little back-and-forth in a long fight. |
| Floor events | Echo, well, kiln, lore, shrine, house, secret. | Many floors still have only one of these. |
| Hub | Dialogue tracks clears. Rest and shop work. | The town layout does not grow. |
| Music | A/B loops and boss beds. | Still short synthesized beds, not themes you would hum. |

Next work: monster readability and a deeper forge, still without redrawing sprites. Music stays thin until those two move.

## Step, readout, and forge pass (2026-11-10)

A step is a 0.12 s smoothstep. A new direction turns Pell first; a held key then steps, and one extra step is buffered so the chain does not hitch. Each step kicks a dust puff. The footstep sound was already on the move. Foes glide in a short stagger after you, so their turns read one after another.

A nearby foe shows HP pips and an intent mark: ! when alert or charging, AIM when a shooter is in range, FLEE, CALL, or ZZZ. Brambles and ashlings shoot, mites call, shardlings flee, and the others chase. Charge and boss windup still use the ! mark.

The forge has two rules, both ESTIMATE. Two matching metals from cleared floors fuse, and the fusion costs 8 coins to add 1 hook bonus up to the gear cap. `forge_look` prints the preview and spends no turn. Metals are cinder chips, prism shards, or kiln scales, by dungeon.

Native full quality **31.8 FPS** at height 360. Web preset on SwiftShader: probe **14.1 FPS**, steady sample **14.6 FPS**, height 96. Save reload still matches. Balance stayed 12/12 (Ember mean EN 78). Self-test is 105 checks. Shot: `app/artifacts/vis8-combat.png`.

### Gap list after this pass

| Area | Where it stands | Gap |
| --- | --- | --- |
| Cohesive art | Rim, shadow, torch tint, staggered brick. | Sprites and rooms are still two styles. Rooms are still blocky. |
| Combat juice | Stop, shake, lunge, sparks, callouts. | Magic and recovery are still light. |
| Grid feel | 0.12 s step, face-then-move, buffer, dust. | Closer. A long hold can still feel like a queue, not a run. |
| Monsters | Intent marks, pips, roles by kind. | One body per dungeon on screen. The roles are text, not a performance. |
| Items and forge | Identify, oil, charm, two-metal fusion, preview. | One fusion rule pair. No tree of results. |
| Partner | Sync, cover, mark. | Still one shared blow, not a fight you plan together. |
| Floor events | Echo, well, kiln, lore, shrine, house, secret. | Many floors still have only one. |
| Hub | Dialogue tracks clears. Metals wait for the stove. | The town layout does not grow. |
| Music | A/B loops and boss beds. | Still short synthesized beds. |

Next work: make each monster's role visible in how it moves, and give the forge a second result, still without redrawing sprites.

## Roles, forge, floors, and menus (2026-11-10)

Chargers lean back while the charge builds, then dash in. Shooters hold a step farther out and, when they are adjacent, spend the action stepping back instead of biting. Fleers jitter in place. Callers pulse. A sleeping foe breathes a pale mote. None of this redraws a sprite.

The smith in town (F) lists four ESTIMATE fusions, each two matching metals and 8 coins: sharpness (hook +1, still the old `forge_fuse`), guard (coat +1), an element affix taken from the metal, and a hunger ward of 8 softer steps. The pack is an eight-slot grid with a short description. O opens a status card (HP, energy, hook, affix, ward, curse, Wren, metals).

Each floor plants one secret wall that opens when bumped, and a vault that pays 15 coins and lamp oil. From floor 2 on, Lantern dims (−1 HP), Crystal slips (−1 EN), and Ember scorches (−2 EN). Those numbers are ESTIMATE and land after the Ember heat-break.

Area music is an original 48 s bed (4 s intro, then A and B) with a different wave per place: sine in town, triangle in Lantern, sine up high in Crystal, square in Ember. Deeper floors use a 52 s cousin. Boss beds are 46 s with an extra low pulse.

Native full quality **32.1 FPS** at height 360 on llvmpipe (a first sample read 28.9, the repeat read 32.1). Web preset on SwiftShader: probe **15.3 FPS**, autotune **15.6 FPS**, height 96. The campaign fingerprint still matches. Balance stayed 12/12. Ember mean EN is 75 (was 78) after the scorch. Self-test is 112 checks. Shots: `app/artifacts/vis9-combat.png`, `vis9-pack.png`, `vis9-smith.png`, `vis9-status.png`, `vis9-ember.png`.

### Gap list after this pass

| Area | Where it stands | Gap |
| --- | --- | --- |
| Cohesive art | Rim, shadow, torch tint, staggered brick. | Sprites and rooms are still two styles. Rooms are still blocky. Ember is still very red. |
| Combat juice | Stop, shake, lunge, sparks, callouts. | Magic and recovery are still light. |
| Grid feel | 0.12 s step, face-then-move, buffer, dust. | A long hold can still feel like a queue, not a run. |
| Monsters | Lean, dash, back-off, scurry, pulse, snore. | One body per dungeon. The motion is an offset, not a new pose. |
| Items and forge | Four fusions, smith list, pack grid, status card. | No upgrade tree, and unidentified play is still one stove step. |
| Partner | Sync, cover, mark. | Still one shared blow, not a fight you plan together. |
| Floor events | Secret wall, vault, and one curse per dungeon, plus the older rooms. | The curse is a small tax, not a floor that plays differently. |
| Hub | Smith panel, dialogue that tracks clears. | The town layout does not grow. |
| Music | 46–52 s original beds, per-area waves, boss pulse. | Still simple synthesis. No melody you would hum twice. |

Next work: give the partner a second planned beat in a fight, and let a curse change how a floor is walked, still without redrawing sprites.

## Link, curses, grade, and the gallery (2026-11-10)

Wren's second beat is a link meter. From level 2, a hit beside her adds 20, and J spends a full meter on a linked blow of 10 (ESTIMATE, separate from a normal strike). If Pell is at 6 HP or under, she spends 40 of the meter to give back 4 HP. If Pell is cornered, she braces for one blow. A fresh level-1 run does not do either, so the old damage checks stay put.

Curses now change the walk. Lantern darkness shows four tiles, hides the rest of the minimap, and foes outside that light wait. Crystal ice, off the main road, slides you one open tile. Ember fire, also off the road, spreads up to six tiles and costs 1 energy if you stand in it. The old entry taxes remain.

Each area has a three-stop grade in the post pass, and the existing sprites take that area's tint plus a warmer rim when a torch is close. Pixel snap was already the viewport grid. Music is the same 46–52 s shape, now with a chord, a bass line, a drum pattern per area, and two short reverb taps. Still original synthesis.

The ash gallery is endless. A warden holds every fourth landing. The best floor is written to `user://ashlantern_board.json` and remembered on the next launch.

Native full quality **31.4 FPS** at height 360 (a first sample read 27.2). Web preset on SwiftShader: probe **14.7 FPS**, autotune **15.3 FPS**, height 96. The campaign fingerprint still matches. Balance stayed 12/12. Ember mean EN is 73. Self-test is 120 checks, render checks 31. Shots: `app/artifacts/vis10-dim.png`, `vis10-ice.png`, `vis10-fire.png`, `vis10-status.png`.

### Gap list after this pass

| Area | Where it stands | Gap |
| --- | --- | --- |
| Cohesive art | Area grade, sprite tint, shared pixel snap. | Sprites and rooms are closer, and still two styles. Rooms are blocky. |
| Combat juice | Stop, shake, lunge, sparks, callouts, the link. | Recovery is one small heal from the meter. |
| Grid feel | 0.12 s step, face-then-move, buffer, dust. | A long hold can still feel like a queue. |
| Monsters | Lean, dash, back-off, scurry, pulse, snore. Foes wait in the dark. | One body per dungeon. Motion is an offset. |
| Items and forge | Four fusions, smith, pack, status. | No upgrade tree. One save slot. |
| Partner | Sync, cover, mark, and a charged link with two reactions. | The link is one button, not a plan across a long fight. |
| Floor events | Darkness, ice, and spreading fire, plus the older rooms. | Ice and fire stay off the road so the sweep can finish. |
| Hub | Smith, dialogue, and a board for the gallery. | The town layout does not grow. |
| Music | Chords, bass, drums, a short reverb, per area. | Still simple synthesis. |

Next work, from the definition of done: more than one save slot, and a tutorial that teaches the smith and the link. The web frame rate is the other large open item.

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
