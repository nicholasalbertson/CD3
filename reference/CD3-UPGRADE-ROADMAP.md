# CD3 — Curated upgrade inventory and execution roadmap

> **Status: BACKLOG (not implemented).** Based on the uploaded **CD3 Essential Upgrade Inventory.pdf** (2026-11-08, SHA-256 `db90fa45d8afa2f8d1198c010b289cb502c036030b2e17094cfda077d1bd80fe`) and code/doc cross-check against `nicholasalbertson/CD3` main. Original-game measurements and present-day test runs have **not** been performed for this curation.

## Source precedence and scope

The document enumerates exactly **41** issues across P0 (6), P1 (11), P2 (10), P3 (10), and KNOWN (4). PDF pages 8–11 are essentially blank. This inventory is planning input, **not evidence that an upgrade exists**. The active project is `app/project.godot`, `app/main.gd`, `app/simulation.gd`, and `app/reference_world.gd`; older `artifacts/app/` and `app/scripts/` are not the current implementation. See `AGENTS.md`, `app/MECHANICS.md`, and `app/VALIDATION.md`.

## Recommended dependency order (execution-ready, no mock acceptance)

1. **Baseline + governance:** freeze a revision, run `sh app/build.sh --tests-only` and `sh app/build.sh` when a display exists; record captures at desktop and phone aspect ratios, explicit environment and results. Preserve action-dependent ATB, deterministic seed replay, collision, gameplay/render separation, and original-asset provenance.
2. **Immediate P0 UX/feedback slice:** implement **CD3-P0-05** (HUD from simulation state) and **CD3-P0-04** (event-driven combat feedback) as separate bounded nodes. These are useful without guessing original formulas. Run simulation and visual regressions; record screenshots, never infer passes.
3. **Source/art gate:** audit **CD3-P0-06** assets then plan **CD3-P0-03**. Do not ship sprites, music, fonts, textures, UI crops, or game-brand assets without recorded rights. A fan-reference build is not automatically distributable.
4. **Mechanics research gate:** **CD3-P0-01**, **CD3-P0-02** and KNOWN items require actual measured/source-attributed game behavior. Prototype mechanics may improve under an explicit **ESTIMATE** label; don't present them as recovered original mechanics.
5. **Depth vertical slice:** deterministic multiple enemies (**P1-01**), actionable inventory (**P1-03**) and partner behavior (**P1-06**), then generation (**P1-05**), progression (**P1-02**) and themed floors (**P1-10**) in independent reviewed nodes.
6. **Mobile/quality gate:** prioritize **P2-09**, **P3-03**, **P3-04**, **P3-05**, then device benchmarks (**P3-06**) and iOS/Android actual export gates. Rendering on llvmpipe is not hardware acceptance.
7. **Commercial rights gate:** `P3-09` blocks commercial/public distribution using unlicensed rights-holder content. A monetizable standalone game requires original/licensed assets, branding and independently reviewed rights.

## Agent evaluation contract

For each ID: establish baseline (hash/commit + current visible behavior), define a bounded change with owner paths, choose unit/renderer/device evaluator, implement, run actual checks, capture artifacts under `app/artifacts/` or the appropriate evidence folder, document outcome (`VERIFIED`, `FAILED`, `BLOCKED`), and only then advance. Keep an optional root `graph.md` for multi-node tasks. A backlog row at `BACKLOG` never means complete.

## Entire 41-item inventory

## P0 — Blocking a believable CD2 slice (6)

| ID | Gap / category | Acceptance gate | Source |
|---|---|---|---|
| CD3-P0-01 | **Replace estimated combat numbers with measured/sourced formulas** (MECHANICS) | Keep current estimates marked ESTIMATE until a reproducible original-game measurement or authoritative source independently verifies each formula; add locked regression vectors | PDF p. 1 |
| CD3-P0-02 | **Relative speed and multi-rate ATB** (MECHANICS) | Model scheduler abstraction and speed fixtures without changing action-dependent-ATB invariant; demonstrate actor ordering and overflow in deterministic tests | PDF p. 1 |
| CD3-P0-03 | **Authentic directional and combat sprite sheets** (VISUAL) | Evaluate lawful authentic reference sheets; do not label derived poses as original; if no licensed frames exist, retain provenance-labeled derivatives and report gaps | PDF p. 1 |
| CD3-P0-04 | **Combat feedback: strike, hit, death** (VISUAL) | On real simulation combat events render visible hit/strike/death cues; animation must never add simulation actions; capture attack/KO frames | PDF p. 1 |
| CD3-P0-05 | **Real HUD for bottles and enemy ATB; remove fake Lv1** (UI) | Expose bottles and ATB values from authoritative simulation; hide level until progression exists; verify visible labels track changed state and do not spend turns | PDF p. 2 |
| CD3-P0-06 | **Audit and integrate unused art already in repository** (CONTENT) | Create inventory with SHA, license/source, dimensions, alpha, animation readiness and approved integration targets; integrate only compatible lawful assets | PDF p. 2 |

## P1 — Gameplay depth (11)

| ID | Gap / category | Acceptance gate | Source |
|---|---|---|---|
| CD3-P1-01 | **Multiple enemies per floor and enemy variety** (MECHANICS) | Use deterministic enemy collection with spawn rules, collision/ATB isolation, independent defeats and seeded replay tests | PDF p. 2 |
| CD3-P1-02 | **Experience, level and stat growth** (MECHANICS) | Define prototype-only XP curve with explicit ESTIMATE provenance; verify carry-over and HUD from real state | PDF p. 2 |
| CD3-P1-03 | **Inventory beyond dew bottles** (MECHANICS) | Add bounded inventory model and pickup/use/drop operations with invalid-action ATB invariants and UI coverage | PDF p. 2 |
| CD3-P1-04 | **Equipment, feathers, identification** (MECHANICS) | Implement modular item metadata and testable equip/durability/identification actions using documented estimates, never claiming original formulas | PDF p. 2 |
| CD3-P1-05 | **Room-and-corridor map generation** (MECHANICS) | Replace reserved corridor only after deterministic tests demonstrate 100% traversable spawn/stairs/items, collision integrity and repeatability across seeds | PDF p. 3 |
| CD3-P1-06 | **Partner behavior beyond tile-follow** (MECHANICS) | Separate follow/assist/attack controller, occupancy and turn budgets; prove no extra actions on idle and no ally overlap | PDF p. 3 |
| CD3-P1-07 | **Energy/starvation behavior** (MECHANICS) | Preserve current documented estimate until measured; add reproducible depletion, replenishment and terminal fixtures before adjusting formulas | PDF p. 3 |
| CD3-P1-08 | **Floor count, bosses, dungeon structure** (MECHANICS) | Replace hard-coded three-floor terminal with data-driven dungeon config; pass transition/victory/boss-state tests | PDF p. 3 |
| CD3-P1-09 | **Traps, statuses, misses, criticals and facing** (MECHANICS) | Introduce deterministic status/action resolution with seeded random fixtures and a written rule/provenance table | PDF p. 3 |
| CD3-P1-10 | **Per-floor tile themes** (VISUAL) | Prove theme selection per floor using existing rights-vetted art, correct collision coverage and reference captures | PDF p. 3 |
| CD3-P1-11 | **Town/hub scene** (VISUAL) | Build a legally safe hub transition and interaction slice; avoid claiming the original town map is recovered | PDF p. 3 |

## P2 — Presentation fidelity (10)

| ID | Gap / category | Acceptance gate | Source |
|---|---|---|---|
| CD3-P2-01 | **Match reference-photo camera and framing** (VISUAL) | Capture same-seed views at 4:3, 16:9, 21:9 and portrait with anchor and clipping assertions | PDF p. 4 |
| CD3-P2-02 | **Screenshot-derived HUD and dialogue chrome** (VISUAL) | Audit art rights; use or recreate safe UI chrome at native readable resolution and verify contrast and safe areas | PDF p. 4 |
| CD3-P2-03 | **Period-appropriate fonts** (VISUAL) | Select fonts with verified redistribution license, preserve license notices and test glyph legibility on phones | PDF p. 4 |
| CD3-P2-04 | **Stairs, dew bottle and portal props** (VISUAL) | Replace or refine placeholders with provenance-tracked artwork without changing item/stairs collision | PDF p. 4 |
| CD3-P2-05 | **Lighting, fog and point lights** (VISUAL) | Benchmark changes on matching render conditions; enforce sprite visibility, alpha correctness and scene readability | PDF p. 4 |
| CD3-P2-06 | **Minimap visual language** (VISUAL) | Design readable map chrome, player/enemy/stairs clarity, touch toggling and no-ATB UI open behavior | PDF p. 4 |
| CD3-P2-07 | **Walk timing and transition authenticity** (VISUAL) | Keep frame timings labeled ESTIMATE until video/frame measurement; visually check interpolation at multiple framerates | PDF p. 4 |
| CD3-P2-08 | **Wall and floor reconstruction quality** (VISUAL) | Maintain continuous covered floor, complete wall/collision correspondence and source image proportions across seeded layouts | PDF p. 4 |
| CD3-P2-09 | **Portrait/mobile framing of 3D world** (UX) | Reduce portrait dead space without clipping or obscuring playfield; capture safe-area and touch-hit-target evidence | PDF p. 5 |
| CD3-P2-10 | **Music, sound effects, UI clicks** (AUDIO) | Add audio bus/controls using original-owned or correctly licensed sound; do not ship disc tracks or unverifiable rips | PDF p. 5 |

## P3 — Platform / UX / engineering (10)

| ID | Gap / category | Acceptance gate | Source |
|---|---|---|---|
| CD3-P3-01 | **Finish iOS export readiness** (PLATFORM) | Replace placeholder bundle/signing only with owner-supplied credentials; provide icons and successful signed iOS device install report before READY | PDF p. 5 |
| CD3-P3-02 | **Android and gamepad export** (PLATFORM) | Establish Android preset and gamepad map; require real build and device input smoke tests for VERIFIED | PDF p. 5 |
| CD3-P3-03 | **In-game settings: quality/touch/render height** (UX) | Offer usable touch/keyboard settings with reversible defaults and persistence; validate FPS/legibility changes | PDF p. 5 |
| CD3-P3-04 | **Pause, retry/new seed and win/lose menus** (UX) | Render structured end-state and pause UI with phone targets; paused UI must not advance simulation | PDF p. 5 |
| CD3-P3-05 | **Onboarding and first-run tutorial** (UX) | Teach move, face, strike, heal, stairs and ATB with dismissible prompts that do not consume turns | PDF p. 5 |
| CD3-P3-06 | **Hardware-GPU quality ladder** (PERFORMANCE) | Record renderer/device/resolution/frames/conditions on actual target hardware for Low/Balanced/High; no inferred 60 FPS claim | PDF p. 6 |
| CD3-P3-07 | **Collapse dual entrypoints safely** (ENGINEERING) | Prove no live references, preserve history/required helpers, and remove obsolete code only with diff/test evidence | PDF p. 6 |
| CD3-P3-08 | **Resolve engine-version drift** (ENGINEERING) | Align stated minimum/tested Godot versions and import behavior; verify with actual chosen engine rather than feature label alone | PDF p. 6 |
| CD3-P3-09 | **Clarify redistribution and shipping rights** (LEGAL) | Maintain license ledger per shipped asset; no public commercial binaries with unlicensed game IP/music/assets | PDF p. 6 |
| CD3-P3-10 | **Save/continue/options persistence** (PERSISTENCE) | Version saved seed/floor/turn/state/inventory/settings; validate corruption rejection, forward migration and ATB invariants | PDF p. 6 |

## KNOWN — Original-game unknowns (4)

| ID | Gap / category | Acceptance gate | Source |
|---|---|---|---|
| CD3-KNOWN-01 | **Original ATB increments/overflow/ties/ordering** (RESEARCH) | Capture original behavior with source/version/frame or memory trace; promote each field to VERIFIED independently | PDF p. 6 |
| CD3-KNOWN-02 | **Original map generation/collision/partner/stairs semantics** (RESEARCH) | Obtain reproducible original-game observations or traced routines; keep prototype rules separate until then | PDF p. 7 |
| CD3-KNOWN-03 | **Original combat/energy/item/defeat formulas** (RESEARCH) | Record measured input-output fixtures and executable variant; no adoption based solely on AI summaries/wiki estimates | PDF p. 7 |
| CD3-KNOWN-04 | **Original multi-angle sprite timings** (RESEARCH) | Verify source animation sheets/recorded timing and lawful rights; retain derivative labeling until confirmed | PDF p. 7 |

## Evidence qualifiers and cross-document conflicts

- `app/simulation.gd` uses **estimated** numeric mechanics. A manual-derived qualitative rule (enemy ATB pauses while idle, advances on player action) is not a verified cost/speed formula. Research evidence lives in `supplied-material/mechanics-reference.md`.
- `Lv1` in the presentational HUD is a placeholder, not a progression system; the actual simulation holds bottles/ATB. Relative speed, inventory depth, active source sprite sets, and GPU-verified iPhone performance remain open gates.
- The companion PDF **Chocobos Dungeon 2 Reverse Engineering.pdf** includes AI-generated, incompletely sourced hypotheses and material contradictions with recorded disc metadata; use `reference/PSX-RESEARCH-EVIDENCE.md` before promoting any of its claims to engineering requirements.
- PDF priority is **not equivalent to safe implementation order**: research/rights gates and real regression tests take precedence over speculative fidelity claims.

**Machine-readable companion:** `reference/cd3-upgrade-backlog.json` (41 stable IDs; source page, candidate path, acceptance, gate, initial status).