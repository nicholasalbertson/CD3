# Ashlantern — V1 scope

**Status:** Private repository, confirmed 2026-11-10. Working title **Ashlantern**.  
**Cast:** Pell (player) and Wren (partner). Hale and Ivo are debug-only.  
**Save:** schema version 3. See `docs/CONTINUATION_STATUS.md` for the 2026-11-10 test counts.  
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
| Own art direction + original-style music | Wiki/screenshot reference art (research) |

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
Goblin, Skeleton, Bomb, Tonberry — plus dungeon boss forms.

### Items / gear
- Food: dew, nut  
- Claws / saddles (durability + forge)  
- Books: spark, chill (ESTIMATE specials)  
- Feathers: escape (return to town)  
- Unidentified `???` → identify at town/stove  

### Partner
Single production partner: **Wren**. Hale and Ivo stay off the journey unless a debug id is forced.

## Done definition (from brief)

1. Start in town → prepare → clear all three dungeons + bosses → return.  
2. Hunger, traps, monster houses, and gear matter in every dungeon.  
3. Playable on phone browser with touch; saves survive reload.  
4. No v2 item required for completeness.

## Gap vs prototype (2026-11-08)

| V1 need | Prototype | Status |
| --- | --- | --- |
| Town hub | `status=town` Pip's Rest; keys 1–3 / touch DOWN | In Godot (ESTIMATE) |
| 3 dungeons | `DUNGEONS` table + themes | In Godot (ESTIMATE floors) |
| Traps | spike / hunger / alarm | In Godot (ESTIMATE) |
| Monster houses | `house` room tag + ambush | In Godot (ESTIMATE) |
| Bosses | Final-floor gate before stairs clear | In Godot (ESTIMATE HP) |
| Books / feathers | spark / chill / escape | In Godot (ESTIMATE) |
| Local save | `user://cd2_v1_save.json` (K/L) | In Godot |
| Touch-first | Present + stairs_or_enter | Keep / extend |
| Web/TS/Pixi | Not started | After feel lock |
| Own music | Missing | Stub bus; no ripped audio |

## Build order (brief § Next steps)

1. ~~Fold disc study into brief~~ (this doc)  
2. ~~Lock content lists~~ (above)  
3. ~~Godot loop: town → 3 dungeons → traps/houses/bosses/books/save~~ (this branch)  
4. Tune Lantern Hollow feel; then TS/Pixi follow-on  
5. Private L0 Ghidra lab when disc available (not in this env)  
