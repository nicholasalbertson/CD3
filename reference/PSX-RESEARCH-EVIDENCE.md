# CD3 — PSX reverse-engineering evidence ledger and research plan

> Research-only. This file curates the user-supplied **Chocobos Dungeon 2 Reverse Engineering.pdf** (20-page AI-generated conversation; SHA-256 `f0adc603adf75339a25d2b46ae5df936559ef42f65ce92958a62f06452e8a069`). It is **not** direct disc disassembly, measured gameplay data, or proof that identified community claims are true.

## Purpose and authority hierarchy

Use the PDF as a **hypothesis and toolchain catalog**, not a recovered specification. Verify against (1) source disc/EXE hash and variant, (2) actual inspected files and trace captures, (3) reproductions in a debugger/emulator and independent manual observations, and only then (4) secondary community descriptions. Repository `supplied-material/source-inspection/` contains **read-only inventory/header artifacts**, not the source BIN/CUE/EXE itself. Do not assume a working local disc is accessible to future agents.

The active **Godot** game is separate: `app/project.godot` + `app/simulation.gd` represent an estimated 13×11, three-floor prototype; no assertion here changes that model automatically. Keep `app/mechanics.json` provenance truthful.

## Documented conflicts and research assertions

| ID | PDF assertion and page | Inspected CD3 evidence | Decision / verification requirement |
|---|---|---|---|
| RE-01 | US executable is `SLUS_008.94` (p. 10) | `supplied-material/source-inspection/SYSTEM.CNF` and `boot-header.json` both name **`SLUS_008.14;1`** | **CONFLICT.** Use inspected variant. Before any offset/address claim, record disc revision and executable hash. |
| RE-02 | `ALLBIN.bin` is approximately **150 MB** (pp. 3, 13) | `disc-inventory.json` reports **`ALLBIN.BIN;1` = 123,893,760 bytes** | **CONFLICT/APPROXIMATION.** Use the measured inventory size for this disc; don't derive offsets from PDF size. |
| RE-03 | Five `.STR` files (pp. 3, 13) | `disc-inventory.json` lists **12**: `MOVIE000.STR;1` through `MOVIE011.STR;1` | **CONFLICT.** Reproduce count from a fresh read of the same revision if binary becomes available. |
| RE-04 | Container has no conventional index; block offsets follow `0x000b * 0x800` and final chunk at `0x07616000` (pp. 3, 13) | Repository confirms only disc entries and structural file/header inspection; no extracted original index or executable trace | **UNVERIFIED HYPOTHESES.** Test sample offsets against authenticated container bytes; build a defensible offset map before coding a splitter. |
| RE-05 | A `9×6` area limit and special/secret-room algorithm (pp. 12, 14, 19) | Current Godot prototype has **13×11** `SIZE` and a reserved passage; original generator not mapped | **UNVERIFIED ORIGINAL-GAME RULE.** Neither reuse the PDF's number as a game-wide grid size nor confuse it with the prototype grid. |
| RE-06 | Enemy families, HP/EXP tables, pathing, AI jump table (pp. 5–6, 15–16) | Prototype has one enemy actor, estimated **12 HP**, fixed damage and simple pursuit; no original monster tables | **COMMUNITY-DERIVED/INFERRED.** Record exact variant, enemy, floor and observation; do not import as recovered stats. |
| RE-07 | Default partner behavior, 2P controller switch, character-specific AI (pp. 4, 6, 16) | Prototype stores a single follower and simple tile following/swapping | **UNVERIFIED ORIGINAL BEHAVIOR.** Build controlled observation sequences for each partner before asserting branch logic. |
| RE-08 | Original directional sheets and animation tables have eight directions (pp. 6–7, 17) | `app/assets/ASSETS_PROVENANCE.md` documents current N/S/E/W derivatives of single primary images | **NOT RECOVERED.** Separate source sheets from geometric derivatives; require lawful, attributable frame extraction and timing evidence. |
| RE-09 | Lighting is entirely baked/no dynamic system; CLUT swaps power effects (pp. 7, 17) | Current Godot implementation uses a hybrid shader; no original GPU command-stream capture is recorded | **INFERRED.** Test actual emulator GPU commands/VRAM and color changes instead of turning an aesthetic description into engine truth. |
| RE-10 | Third-generation AKAO, 32-byte headers, game-specific ADPCM shift quirks (pp. 9, 17–18) | No audio files or parsed AKAO chunks are present in the active app | **NOT VERIFIED FOR DISC.** Require file signatures, known-good samples, offsets and decoder round-trips. |
| RE-11 | US/JP GameShark debug-room codes and map/cheat effects (pp. 9, 18) | No corresponding emulator captures/verification artifacts in CD3 | **UNVERIFIED/VARIANT-SENSITIVE.** Confirm only in a legally obtained test environment; never treat pasted codes as tested automation. |
| RE-12 | Specific anti-emulation/CPU-bug check (pp. 13, 19) | No matching disassembly or trace in `source-inspection/` | **UNVERIFIED.** Document as a hypothesis, not a necessary prerequisite or established behavior. |
| RE-13 | Floor counts, equipment/durability, forging, hunger, defeat penalty (pp. 4–5) | Prototype deliberately implements a different three-floor estimated subset | **GAMEPLAY RESEARCH TARGET.** Record manual citations and repeatable observations before claiming original behavior. |
| RE-14 | Enemy ATB pauses when idle and player actions advance ATB (pp. 3–4) | `supplied-material/mechanics-reference.md` cites original manual p. 12 for this **qualitative** behavior; `app/tests.gd` checks its prototype interpretation | **DOCUMENTED QUALITATIVE ONLY.** Exact increments, speed ratios, overflow, ties and order remain UNKNOWN. |

**Confidence terms:** `OBSERVED_REPO_METADATA` means verified against a committed local report, **not** independently reread from the disc this session; `DOCUMENTED_QUALITATIVE` refers to attributed manual language; `CANDIDATE` / `INFERRED` / `UNVERIFIED` are not original-game facts; `MEASURED` requires primary measurement, variant/hash, reproducible trace and independent check.

## Focused research workstream (bounded graph)

Each node has a stop condition and an evidence artifact; work may continue on prototype features while these research nodes remain `BLOCKED`.

### R0 — Source and revision attestation

**Inputs:** rights-authorized local US/JP disc supplied by owner, `SYSTEM.CNF`, PS-X EXE header, cue/bin sector mode. **Output:** manifest with title, region, serial, file hashes, byte lengths, sector counts, read method, and non-sensitive tool versions. **Evaluator:** independently recompute checksums, parse ISO directory, compare expected `SLUS_008.14;1`, 12 STR files, and 123,893,760-byte container for the inspected US revision. **Blocker:** original bytes not present in current repository; a metadata report is not enough to execute a parser.

### R1 — Read-only ALLBIN structure mapping

**Goal:** discover real block/index rules. Use Ghidra or equivalent MIPS-capable analyzer for the EXE, debugger-enabled PSX emulator for file-I/O tracing, and an inspected hex tool. **Method:** identify read/seek call sites, record caller PC/registers and requested offsets/sizes, correlate with file boundaries, validate candidate table or formula on multiple independent chunks and seeds. **Output:** `reference/reverse-engineering/offsets.csv` with offset, length, codec/signature, pointer origin, confidence and trace IDs; parser unit tests against legal short fixture samples. **Evaluator:** parsed offsets stay within bounds, do not overlap without evidence, and reproduce runtime read ranges. **Stop:** no blanket "indexless" conclusion from a failed signature scan.

### R2 — Scheduler, combat and dungeon measurements

**Goal:** produce reproducible original-game input/output fixtures. Record specific game revision, emulator, player action, enemy type, relative speed/equipment, observed ATB bar, turn counters, HP/energy, and result frame/trace. For dungeon generation log start seed if observable, room boundaries/tiles, collisions, exits, map shapes and special-room frequency. **Output:** measurement CSV/JSON + visual/frame/trace IDs + confirmed/uncertain distinctions. **Evaluator:** repeat trials and reconcile disagreements; do not elevate estimated Godot parameters to `VERIFIED` by similarity.

### R3 — Enemy and companion behavior

**Goal:** separately observe chase, flee, charge, range, status, target selection, path ties, and partner controller modes. **Output:** per-entity state transition table: `pre_state -> condition -> action -> post_state`, disassembly address or frame/trace and version. **Evaluator:** state model predicts held-out encounters. Use published monster lists only to generate test candidates, not to fill in unobserved branches.

### R4 — Graphics and audio catalog

**Goal:** correlate actual renderer/VRAM captures and audio signatures with attributable container offsets. For graphics: CLUT/tile format, dimensions, transparency key/alpha, frame atlas, source direction and timing; separate original captures from derivative/restored art. For sound: header fingerprints, offsets, channel semantics and small test vectors before a codec assumption. **Output:** rights-tracked format registry and **metadata-only** manifests, plus locally retained legal research evidence. **Evaluator:** independent decode/re-encode/render comparisons, no invented frames or unsupported "original soundtrack" designation.

### R5 — Prototype integration gate

Promote a result into Godot **only if** it has (1) reproducible source/version evidence, (2) a reviewed rights/provenance record, (3) explicit impact on `app/mechanics.json`/`app/MECHANICS.md`, (4) deterministic production-simulation regression tests, and (5) visual/device verification when relevant. A new claim must specify `ORIGINAL_MEASURED`, `MANUAL_DOCUMENTED`, `COMMUNITY_CLAIM`, or `PROTOTYPE_ESTIMATE`; never overwrite existing estimates without documenting the transition.

## Toolchain research candidates (not tool-availability or compatibility guarantees)

Static: **Ghidra**, ps2dis; runtime: **PCSX-Redux** or emulator with suitable debugger; binary inspection: **010 Editor** or equivalent; visual data: **PSXPrev**, **jPSXdec**, palette inspection and a small local parser; audio candidates: documented **AKAO** references, vgmstream subject to verifying format support; ISO packaging research: mkpsxiso. None is a one-click editor for this title. Do not install paid tools, fetch/distribute original assets, bypass protection, patch game binaries, or publish modified disc images as part of this document-curation task.

## Provenance and shipping posture

Original *Chocobo's Dungeon 2* assets/code/music remain subject to third-party rights. Do not commit ROMs, BIOS files, original discs, extracted music or unlicensed sprites. Keep disassembly findings limited to independently authored analyses, short necessary non-infringing facts, and proof-of-work records. Any commercial release needs a separate original/licensed identity and rights review; "on a wiki" does **not** grant permission to redistribute.

## Reference notes

- Uploaded PDF pp. 2–19: AI-generated answers; numerical footnotes refer to sources in the original conversation but the PDF does not provide a complete machine-verifiable primary evidence chain. Treat bibliographic references as **leads**.
- CD3 files examined: `supplied-material/source-inspection/{SYSTEM.CNF,boot-header.json,disc-inventory.json}`, `supplied-material/mechanics-reference.md`, `app/simulation.gd`, `app/MECHANICS.md`, `app/assets/ASSETS_PROVENANCE.md`, and root `README.md`.
- See `reference/CD3-UPGRADE-ROADMAP.md` and `reference/cd3-upgrade-backlog.json` for implementation priorities and 41 verifiable acceptance gates.
