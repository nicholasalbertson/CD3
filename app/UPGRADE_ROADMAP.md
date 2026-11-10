# Ashlantern upgrade roadmap (iterated plan)

**2026-11-10:** Working title is Ashlantern. Pell and Wren are the current cast. Older rows that name a previous cast are historical.

Living execution plan derived from the Essential Upgrade Inventory and the
uploaded CD2 reverse-engineering PDF (AI synthesis — secondary until measured).

**Rules**
- Label every new numeric rule `ESTIMATE` or `VERIFIED` in `mechanics.json`.
- Do not ship disc/BIOS/music or claim wiki/screenshot redistribution rights.
- Prefer thin vertical slices that keep self-test green.
- RE PDF raises priorities; it does **not** clear unknowns by itself.

## Confidence gates

| Gate | Meaning | Cleared by |
| --- | --- | --- |
| G0 Prototype | Playable estimated rules | Existing tests |
| G1 Presented | HUD/art/feedback match slice goals; numbers still ESTIMATE OK | Screenshots + tests |
| G2 Sourced | Values cited to manual/wiki/FAQ with provenance | `mechanics.json` + docs |
| G3 Measured | Values confirmed via emulator/debug-room/binary | Private lab notes + VERIFIED |

Do not mark combat formulas `VERIFIED` without G3 (or strong G2 with dual sources).

## Dependency graph (execution order)

```text
S0 Eng hygiene ─────────────────────────────────────┐
S1 Presentation truth (HUD, wire art, feedback) ────┼─► believable slice
S2 Cardinal→8-dir + multi-enemy stub ───────────────┤
S3 Equipment/hunger/death loop (ESTIMATE) ──────────┤
S4 Room/corridor generator (ESTIMATE, RE-shaped) ───┤
S5 Partner variants + deeper floors ────────────────┘
   └─ parallel: L0 private measurement lab (optional) ─► promote ESTIMATE→VERIFIED
```

S1 can land without RE. S3–S5 stay ESTIMATE until L0 promotes them.

---

## Slice S0 — Engineering hygiene (unblocks everything)

**Goal:** One clear entrypoint and version truth so later slices do not fork.

| Work | Files | Acceptance |
| --- | --- | --- |
| Pin Godot version in README to match `project.godot` features (or bump project) | `README.md`, `project.godot` | Single stated version; `sh build.sh --tests-only` passes |
| Document hybrid path as canonical; mark `app/scripts/` legacy | `HYBRID-RENDERING.md`, `scripts/README.md` | No ambiguity which `main` runs |
| Keep mobile overlay behind existing `--touch` / touchscreen heuristics | `touch_controls.gd`, `main.gd` | Desktop keyboard path unchanged |

**Out of scope:** deleting `visual_world.gd` helpers still used by `reference_world.gd`.

---

## Slice S1 — Presentation truth (first player-visible win)

**Goal:** Stop lying in the HUD and show art/feedback already almost available.

| ID | Work | Depends | Acceptance |
| --- | --- | --- | --- |
| S1.1 | HUD shows floor, HP, energy/hunger, bottles/items, enemy ATB; remove fake `Lv1` or wire real level only when XP exists | — | `presentation_hud_text` matches sim; self-test HUD assertion updated |
| S1.2 | Combat feedback: flash / bob / brief attack frame swap / floating damage from existing poses | S1.1 | Attack/hit produce visible cue within 200ms; ATB still action-only |
| S1.3 | Wire unused primaries: Cid or Shiroma as selectable follower skin; 1–2 extra enemy skins as palette swaps of goblin AI | — | Art loads without new formulas; provenance unchanged |
| S1.4 | Optional: use `assets/ui/*_screenshot.png` as chrome reference or nine-slice | — | Dialogue/HUD still readable at 4:3 and 16:9 |

**Exit:** G1 for HUD + combat readability. Numbers remain ESTIMATE.

---

## Slice S2 — Grid combat breadth

**Goal:** Move from one cardinal goblin to a small multi-actor arena.

| ID | Work | Depends | Acceptance |
| --- | --- | --- | --- |
| S2.1 | Support 8 facing directions in sim + input (diag move/attack) | S0 | Tests for diag bump-attack and blocked diag |
| S2.2 | `enemies: Array` with shared act loop; spawn 1–3 on floor | S2.1 | Self-test multi-enemy chase/attack; one-goblin tests still pass via fixture |
| S2.3 | Enemy `speed` multiplier on ATB gain (ESTIMATE table) | S2.2 | Two speeds diverge under same player actions; labeled ESTIMATE |
| S2.4 | Minimal state: `chase` / `attack` / `wait`; stub `charge` flag for UI | S2.3 | Charge does not act until threshold; visible on HUD |

**Exit:** G0/G1 multi-enemy. Still not per-family CD2 AI.

---

## Slice S3 — CD2 identity loop (still ESTIMATE)

**Goal:** Equipment + hunger + failure cost — the loop players recognize.

| ID | Work | Depends | Acceptance |
| --- | --- | --- | --- |
| S3.1 | Claw + saddle slots, durability decrement on strike/hit (ESTIMATE) | S1.1 | Break at 0 disables slot; messages + HUD |
| S3.2 | Inventory list (heal nut/dew, stub unidentified flag) | S3.1 | Pickup/use/drop; capacity constant ESTIMATE |
| S3.3 | Hunger drain separate from legacy energy or remap energy→hunger with docs | S1.1 | Nuts restore hunger; 0 hunger damages; MECHANICS.md updated |
| S3.4 | Stove tile: combine two claws OR claw+material (ESTIMATE recipes) | S3.1–S3.2 | One forge recipe tested |
| S3.5 | Death → eject / lose inventory / keep half money (money stub OK) | S3.2 | Status `ejected`; retry from hub stub or floor-1 without gear |

**Exit:** G1 identity loop. Promote to G2/G3 only after L0.

---

## Slice S4 — Dungeon shape

**Goal:** Replace random-wall proto map with room/corridor generator shaped like RE claims, explicitly ESTIMATE.

| ID | Work | Depends | Acceptance |
| --- | --- | --- | --- |
| S4.1 | Grid resize knobs; room placer (rects + corridors) | S2.2 | Connectivity test ≥150 seeds; stairs reachable |
| S4.2 | Room tags: corridor / junction / terminator; place item/stairs/enemy in terminators | S4.1 | No fixed (10,8) stairs; seed stable |
| S4.3 | Hidden/secret room stub (optional reveal) | S4.2 | Flag on map when revealed; excluded from cheap map by default |
| S4.4 | Depth-scaled room count table (ESTIMATE; validate vs community later) | S4.1 | Table in `mechanics.json` with ESTIMATE |

**Caution:** Do not hardcode RE “9×6” as floor size without measurement — treat as candidate room bound.

---

## Slice S5 — Partners, depth, themes

| ID | Work | Depends | Acceptance |
| --- | --- | --- | --- |
| S5.1 | Partner AI: follow / attack adjacent / wait; Cid “loose follow” flag | S2, S1.3 | Unit tests for distance>1 step-toward |
| S5.2 | Partner select Mog/Cid/Shiroma (art + name); 2P deferred | S5.1 | Selection persists for run |
| S5.3 | Floor count config (e.g. 5–10 ESTIMATE) + boss stub floor | S4 | Win condition configurable |
| S5.4 | Theme floors: mysterious / crystal / ember textures by depth band | S4, S1 | Visual only; collision unchanged |

---

## Track L0 — Private measurement lab (parallel, non-shipping)

Only if a legal disc image is available **outside** this repo.

1. Emulator + debugger; TCRF debug room for warps.
2. Locate ALLBIN read path in EXE; splitter scripts live in a private lab repo.
3. Dump monster/item tables; cross-check wiki HP/EXP.
4. Breakpoint map writer; log grid size and room placement order.
5. VRAM dumps for true 8-dir sheets + CLUT; AKAO only if audio planned.
6. Feed VERIFIED rows into `mechanics.json`; re-run CD3 tests against new constants.

**Never** commit ISO, BIOS, raw ALLBIN, or ripped audio to CD3.

---

## Explicit non-goals (unchanged)

- Pixel-perfect reconstruction of every screenshot map
- Inventing AI frames presented as authentic rips
- Dynamic PBR lighting as a fidelity target (prefer baked/palette)
- One-click community “CD2 editor” before tables exist

## Next actions (autonomous queue)

1. **Do S0** — version pin + legacy scripts note.
2. **Do S1.1** — honest HUD (highest leverage, no RE).
3. **Do S1.2 + S1.3** — combat cue + wire one unused character/enemy.
4. Open S2.1 design (8-dir) behind tests.
5. Keep L0 parked until disc lab exists; continue labeling ESTIMATE.

Progress is recorded by updating the checklist below and `mechanics.json` confidence fields.

### Checklist

- [x] S0 Eng hygiene (version pin + legacy `scripts/` note) — 2026-11-08
- [x] S1.1 Honest HUD (drop fake Lv1; show EN / DEW / ATB) — 2026-11-08
- [x] S1.2 Combat feedback (damage pops + strike/hit scale; bursts already existed) — 2026-11-08
- [x] S1.3 Wire unused art (Cid companion + skeleton foe on floor 2+) — 2026-11-08
- [x] S2.1 Eight-direction grid (QE/ZC + chebyshev adjacency) — 2026-11-08
- [x] S2.2 Multi-enemy array (`enemies[]`, floor 2+ packs) — 2026-11-08
- [x] S2.3 Speed multipliers + S2.4 charge stub UI (`*` on HUD) — 2026-11-08
- [x] S3 Equipment/hunger/death (claws/saddle, forge, inventory wipe) — 2026-11-08
- [x] S4 Room/corridor generator (rooms, spine, tags, secret stub) — 2026-11-08
- [x] S5 Partners/depth/themes (mog/cid/shiroma, max_floors=5, tile bands) — 2026-11-08
- [x] L0 Measurement promotions — **BLOCKED** (no private disc/lab in this environment); track remains documented only — 2026-11-08

**Roadmap implementation status:** S0–S5 complete at G0/G1 with ESTIMATE labels. G2/G3 require L0.

---

## Slice S6 — Post-roadmap polish (no disc required)

| ID | Work | Acceptance |
| --- | --- | --- |
| S6.1 | Deeper spawn table: tonberry / malboro / behemoth art | Floor 3+ kinds appear; billboards retarget |
| S6.2 | Nuts + unidentified `???` + stove identify | Pickup/ID tests |
| S6.3 | Pause (Esc) + F1 quality while paused + touch toggle | Pause blocks actions |
| S6.4 | Touch FORGE / ALLY / pause; richer minimap | Controls emit; map shows stove/nut/foes/secrets |
| S6.5 | Real Lv from XP stub on kills | HUD shows live `LvN` |

- [x] S6 polish — 2026-11-08

---

## V1 rebuild brief (approved scope fold-in)

See `app/V1_REBUILD.md`. Godot remains the feel/loop prototype; TS+Pixi is the brief target platform (follow-on).

| ID | Work | Acceptance |
| --- | --- | --- |
| V1.1 | Town hub Pip's Rest (`status=town`, enter 1–3, chest, save/load) | Self-test town + save roundtrip |
| V1.2 | Three dungeons + themes + per-dungeon floor counts | `DUNGEONS` table; theme_id per dungeon |
| V1.3 | Traps + monster houses | Spike/hunger/alarm; house ambush |
| V1.4 | Boss gate on final floor before clear → town | Stairs blocked while boss alive |
| V1.5 | Books (spark/chill) + escape feather | Inventory actions; feather → town |
| V1.6 | One partner role (Mog); local `user://` saves | Partner lock + K/L save |

- [x] V1 Godot loop (ESTIMATE numbers) — 2026-11-08
- [ ] TS/Pixi + Capacitor port — parked until feel lock
- [ ] L0 Ghidra/ALLBIN private lab — **BLOCKED** (no disc here)

**Roadmap + V1 status:** S0–S6 and V1 Godot loop complete at G0/G1 ESTIMATE. L0 still blocked.
