# Ashlantern — V1 scope

**Status:** Private repository, confirmed 2026-11-10. Working title **Ashlantern**.  
**Cast:** Pell (player) and Wren (partner). Hale and Ivo are debug-only.  
**Save:** schema version 4. See `docs/CONTINUATION_STATUS.md` for the 2026-11-10 test counts.  
**Rooms:** painted floors and wall caps, torch brackets, and a denser Pip's Rest. Character sprites are unchanged.  
The loop is town, three dungeons, hunger, traps, one partner, local saves. Shop prices, gear affixes, and boss HP stay ESTIMATE.

## Decision

V1 is the **smallest complete game** that still feels like CD2:

- Turn-based grid crawl + hunger + traps + monster houses + bosses
- **1 town hub + 3 dungeons**
- Progression = **claws, saddles, books, feathers** (no jobs)
- **One partner role**
- Touch-first; web + iOS; **local saves only**
- Cleaner widescreen presentation; one original-style music set (not ripped)

Nothing else. Parked for v2: extra content, partner roster, expanded town, dailies, NG+, QoL.

## Platform note (brief vs this repo)

| Brief target | Current CD3 prototype |
| --- | --- |
| TypeScript + PixiJS, Capacitor iOS | Godot 4 hybrid GL |
| Own art direction + original-style music | Procedural original sprites and synthesized audio. Do not redraw them toward the old reference. |

**Working rule:** Keep proving the **loop and feel** in this Godot prototype (fast iteration). Treat a TS/Pixi migration as a follow-on once one dungeon is end-to-end fun. Do not ship publicly without a Square Enix license.

## Disc study (fold-in)

Craft Anything Deep-mode (2026-11-06) **cannot** ingest the PS1 bin/cue. Disc facts from standard tooling:

- ISO 9660 PLAYSTATION, 1999-02-19, 15 files, ~387 MB payload
- Boot `SLUS_008.14` (PS-X EXE, entry `0x800864f8`)
- `ALLBIN.BIN` ~123.9 MB + 12 `.STR` FMVs

**Consequence:** Measurement (former L0) uses **Ghidra MIPS** on SLUS/ALLBIN in a **private lab**, not Craft Anything. V1 is not blocked on that study.

## Locked v1 content lists (draft names — remake, not rips)

### Town
**Pip's Rest** — prepare, equip, store chest, enter one of three dungeons, save.

### Dungeons
| # | Name | Theme asset | Floors (ESTIMATE) | Boss |
| --- | --- | --- | --- | --- |
| 1 | Lantern Hollow | lantern_hollow | 3 | Hollow Warden |
| 2 | Crystal Depths | crystal_depths | 4 | Crystal Sentinel |
| 3 | Ember Sanctuary | ember_sanctuary | 5 | Ember Ashhorn |

### Enemies (tight set)
Cinderling, glint, ashling, shardling, bramble (ranged), mite (caller), and the three bosses: warden, sentinel, ashhorn.

### Items / gear
- Food: dew, nut  
- Hook and coat (durability + forge). The forge can upgrade the hook or set a bright affix (ESTIMATE).  
- Books: spark, chill, mend, ward (ESTIMATE specials)  
- Hearth token: return to town  
- Unidentified `???` → identify at the stove  

### Partner
Single production partner: **Wren**. Hale and Ivo stay off the journey unless a debug id is forced.

## Done definition (from brief)

1. Start in town → prepare → clear all three dungeons + bosses → return.  
2. Hunger, traps, monster houses, and gear matter in every dungeon.  
3. Playable on phone browser with touch; saves survive reload.  
4. No v2 item required for completeness.

## Gap vs prototype (2026-11-10)

Counts and the web save check are in `docs/CONTINUATION_STATUS.md`.

| V1 need | Prototype | Status |
| --- | --- | --- |
| Town hub | Pip's Rest shop, chest, rest, keys 1–3 | In Godot (prices ESTIMATE) |
| 3 dungeons | Lantern Hollow, Crystal Depths, Ember Sanctuary | In Godot (floors ESTIMATE) |
| Traps | spike / hunger / alarm | In Godot (ESTIMATE) |
| Monster houses | `house` room tag + ambush | In Godot. Floor 1 rushes one, later floors two, and a crowded floor does not gain another pack (ESTIMATE). |
| Bosses | Final-floor gate, half-health telegraph | In Godot. Ember boss HP is 40 (ESTIMATE). |
| Books / hearth | spark, chill, mend, ward, sleep, purge, hearth token | In Godot (ESTIMATE) |
| Local save | schema v4, `user://ashlantern_save.json` | v1–v3 migrate. Headless Chrome matched a campaign save after reload, rejected corrupt JSON, and migrated a v1 file. |
| Touch-first | Large icon pad, portrait and landscape | In Godot. iPhone Safari NOT RUN. |
| Web | Godot Web export, threads off | Built. Low quality about 24.8 FPS, full quality about 15.3 FPS, on llvmpipe in headless Chrome. Native full quality about 71–73 FPS. |
| Own music | Synthesized loops per dungeon and town, plus ambience | In Godot. No ripped audio. |

## Build order (brief § Next steps)

1. ~~Fold disc study into brief~~ (this doc)  
2. ~~Lock content lists~~ (above)  
3. ~~Godot loop: town → 3 dungeons → traps/houses/bosses/books/save~~ (this branch)  
4. Tune Lantern Hollow feel; then TS/Pixi follow-on  
5. Private L0 Ghidra lab when disc available (not in this env)  
