# Chocobo's Dungeon 2 with Craft Anything

Exploration performed 2026-11-07. This is a workflow and build brief; no recreation build has been started.

## Finding

Use Craft Anything to organize evidence, direct a Godot implementation, and check each build. Plan a separate disc preparation and PlayStation analysis step. The installed application is not a demonstrated ZIP-to-PS1-remake converter.

The source ZIP has not been inspected. Drive metadata identifies `Chocobos Dungeon 2 (USA).zip`, 325,276,126 bytes. The connected download failed because its limit is 268,435,456 bytes; the public download route returned a sign-in page. A local upload is pending.

## Verified on this computer

- Craft Anything CLI 0.5.0: `/config/craft-anything/squashfs-root/usr/bin/craft-anything-cli`.
- Godot runs headlessly and reports `4.7.2.stable.official.ed1daf0bf`: `/config/Applications/Godot/Godot_v4.7.2-stable_linux.arm64`.
- Ghidra and bundled Java are detected by Craft Anything's doctor. Ghidra's installed processor definitions include `MIPS:LE:32:default`.
- Codex is an enabled builder backend and answered the doctor's probe. This establishes availability, not a successful recreation run.
- Current mode is Clean room. No settings were changed.
- A synthetic, non-game PS-X EXE header/payload was opened as `unknown`. `native-functions-list` on that sample returned `Unknown file magic`, with remediation naming ELF, PE, Mach-O, and DOS. This is a format probe, not a test of the uploaded game.

Source inspection explains the limitation: native function listing and pseudocode first call Craft Anything's built-in native parser. A Ghidra processor override therefore does not, by itself, establish PS-X EXE support. Ghidra processor availability and a functioning PS1 loader are separate requirements.

## Workflow

### 1. Inventory the uploaded ZIP

Use per-command Deep mode for file inspection; leave the global setting alone. These are prepared commands, not completed actions:

```bash
craft_cli=/config/craft-anything/squashfs-root/usr/bin/craft-anything-cli
archive='/absolute/path/to/Chocobos Dungeon 2 (USA).zip'

"$craft_cli" --deep core-archive-show \
  --path "$archive" --max-depth 0 --limit 100 \
  --max-total-bytes 1073741824

"$craft_cli" --deep core-archive-extract \
  --path "$archive" --max-bytes 1073741824 --max-files 2000
```

Extraction returns a new temporary directory. Record it and copy the research inputs to a stable project reference location before depending on them. Keep all disc tracks and the CUE together if those formats are present. Record file sizes and hashes, and distinguish actual file contents from filename assumptions.

### 2. Prepare a reference package

If the ZIP contains a disc image, identify its track/sector layout before choosing a reader. Extract the disc filesystem with a compatible external reader when Craft Anything cannot do it. Locate the boot configuration and executable; inventory other data containers without assuming their formats.

Do not give the automatic builder the ZIP or an emulator executable as its main target and expect it to understand the game. The ZIP can be catalogued, but an emulator executable describes the emulator. For code research, use a PS1-capable Ghidra loader or a separate PS1 analysis tool, then export addressed findings into the evidence package. Verify loading, memory mapping, and executable interpretation before trusting decompilation. No PS1 loader integration has been verified here.

Collect representative screenshots and short input/action observations from actual gameplay. Native UI control is unavailable in this chat, so automated emulator capture has not been demonstrated. Suggested observations: idle, movement, facing, attacks, item use, menus, a companion, and a floor transition. Use the same scene/state for comparisons.

### 3. Write the behavior specification

Use the original game's manual and observed play as the baseline. The manual describes action-dependent enemy ATB bars: idling does not advance them, actions add progress, and a full bar gives the enemy an action. Do not implement an ordinary real-time timer. Preserve this as a sourced rule, while leaving unmeasured increments and speed formulas unresolved.

Other research areas are procedural floors, Energy/HP, companions, item identification, equipment durability/combining, feathers, and defeat recovery. These are a research checklist, not a claim that their formulas have been recovered.

For every rule or value, record its source, confidence, an observation or executable address where available, and a way to check it. Use `core-unknown-add` for gaps. Keep code findings separate from estimates.

### 4. Build a small Godot slice

Start with one short dungeon loop, simple original placeholder visuals, a player, one enemy type, one companion, an item, and stairs. Use a seedable simulation so bugs and observations can be reproduced. Treat the initial scope as a proposed milestone, not the complete game.

Use the adjacent `chocobo-builder-prompt.txt` as the starting request. First assemble `reference/`, then use an explicit Godot stack and backend. Example command, to run only when the inputs are ready:

```bash
craft_cli=/config/craft-anything/squashfs-root/usr/bin/craft-anything-cli
project='/absolute/path/to/chocobo-prototype'
request=$(cat '/absolute/path/to/chocobo-builder-prompt.txt')

"$craft_cli" rebuild - "$request" \
  --clean-room --backend Codex --build-with godot \
  --project-folder "$project" --existing start-from --rounds 1
```

Here the project folder must already contain the reference material. A `-` target builds from the request; it does not inspect the disc. Clean room avoids the incompatible binary-analysis path while the prototype uses observations and documentation. Keep Deep code investigation in a separate research workspace. Verify that the selected builder can read the intended reference files and that Craft Anything resolves the installed Godot executable before the first build. No paid asset generation flag is included.

### 5. Check behavior, then expand

Craft Anything's game workflow expects `app/MECHANICS.md`, `app/mechanics.json`, a screenshot output path, and `--self-test <file.json>`. Its basic self-test requires `move`, `act`, and `hud` results. Extend that test with actual state assertions for this project; a build passing those three labels alone does not prove fidelity to the original.

Recommended checks: idle leaves enemy progress unchanged; the observed action schedule is reproducible; movement respects occupied cells; item use changes state; the companion follows the expected rules; transitions preserve the intended state. Resolve unknown behavior against reference play before calling it matched. Render a comparable screenshot and review it separately from simulation tests.

Only expand the content after the first loop works. Add more enemies/items, progression, town systems, equipment, and presentation in separate milestones. Treat original assets as a separate conversion and provenance task; Craft Anything's Unity/Unreal extractors do not establish support for this game's files.

## Sources and practical limits

- [Installed-version target detection](https://github.com/storytold/craft-anything/blob/v0.5.0/crates/engine/src/target.rs) and [native parser gate](https://github.com/storytold/craft-anything/blob/v0.5.0/crates/engine/src/tools/native_common.rs).
- [Study behavior](https://github.com/storytold/craft-anything/blob/v0.5.0/crates/ai/src/rebuild/study.rs), [game checks](https://github.com/storytold/craft-anything/blob/v0.5.0/crates/ai/src/rebuild/kinds/game.rs), and [self-test contract](https://github.com/storytold/craft-anything/blob/v0.5.0/crates/ai/src/rebuild/kinds/self_test.rs).
- [Mechanics sheet checking](https://github.com/storytold/craft-anything/blob/v0.5.0/crates/ai/src/rebuild/kinds/mechanics.rs): source labels and numeric presence checks are useful, but do not independently validate game semantics.
- [Square's original manual, mirrored scan](https://dlf.emu-land.net/manuals/psx/Chocobo%27s%20Magical%20Dungeon%202%20%28U%29.pdf), especially printed pages 8–12 and 16–25.
- [Release status](https://github.com/storytold/craft-anything/blob/v0.5.0/docs/STATUS.md): the project remains alpha; successful builder probes and installed engines are not an end-to-end game-rebuild test.

Next dependency: the uploaded archive's local path. Next concrete action: inventory it and determine whether it contains BIN/CUE, another disc format, or already extracted files.
