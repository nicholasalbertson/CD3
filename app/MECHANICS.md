# Ashlantern prototype mechanics

This is a Godot prototype. Presentation art is generated in-repo. Numeric rules stay estimates. No disc is mounted in this environment, and no gameplay formula was measured from one.

## Documented rule
Source: ../supplied-material/mechanics-reference.md, supplied summary of Square's original manual printed page 12. Enemy ATB stops during idle; player movement, attacks and item use advance it; a full bar gives the enemy an action. Relative speed matters in the documented game, but its formula is unknown. This slice uses one enemy speed.

## Estimated values and rules
Every number below is an unmeasured prototype estimate, not an original-game value. They are enumerated with source labels in mechanics.json.

| Parameter | Estimate |
| --- | --- |
| Grid / floors | 13 × 11, five floors (`max_floors`, ESTIMATE) |
| Random interior wall chance | 0.18; keep a connected route |
| Starting HP / Energy / bottles | 20 / 100 / 1 |
| Dew healing / player damage | 10 / 6 HP |
| Goblin HP / damage | 12 / 3 HP |
| ATB threshold | 100 |
| Move / attack / heal / deliberate wait | +25 / +40 / +50 / +25 |
| Energy cost | 1 per accepted action; at zero, lose 1 HP per action |

Idle, facing, blocked movement, failed healing and invalid stair use cost nothing. An empty strike is an action. Bumping an enemy strikes instead of entering its cell. Enemy ATB retains overflow at threshold; death clears its bar. One full bar gives a cardinal pathfinding step, or an attack when adjacent. No continuously advancing combat timer exists.

Production order: player effect, follower, energy depletion, enemy progress/action, defeat. The follower takes the last vacated cell, or swaps when entered; the enemy cannot enter occupied cells. All these choices, including pathfinding tie order, are estimates.

Moving over the dew bottle collects it. H consumes one bottle and heals up to 10 HP, capped at 20. Full-health use is rejected. E on stairs preserves run HP, Energy, bottles, seed and total turns; positions, enemy and item reset. Transition itself is free. Exit floor three to win; zero HP ends the run. R resets this seed; N increments it. Layout is seedable with a reserved connected route.

## Validation
Gameplay and tests both call simulation.gd::act. The tests assert real positions, HP, counts, terminal states and scheduler thresholds, including idle, overflow, collision, healing, pickup, following, same-seed replay, generation connectivity across 150 floors, floor persistence and victory. The HUD test checks the same formatter used by the visible HUD.

Build: sh build.sh (Godot import, gameplay/renderer tests, smoke, screenshot and GPU shader checks).
Self-test: sh run.sh --headless -- --self-test artifacts/self-test.json.
Screenshot: sh run.sh -- --screenshot artifacts/prototype.png, using the installed ARM Godot. Rendering needs a graphics display; headless Godot alone cannot produce a rendered frame.

The supplied screenshots are useful qualitative visual references. Test success demonstrates this prototype's rules, not original-game fidelity. Exact timing, speeds, original formulas, map generation, companion semantics and transition behavior remain unknown. Equipment, town, story, gameplay feather abilities and identification are outside this slice. Rendering and presentation animation never advance enemy ATB.

The HUD reads floor, HP, Energy, dew, and enemy ATB, and draws HP and EN bars under that line. Opening Wren's help panel or the map does not spend a turn.

Sequenced upgrades: **`UPGRADE_ROADMAP.md`** (S0–S5 implemented at ESTIMATE/G1; L0 measurement lab blocked without a private disc).

### Roadmap systems now in `simulation.gd` (all ESTIMATE)
- 8-direction move/attack; `enemies[]` with speed + optional charge AI
- Claw/saddle durability, inventory, stove forge, death inventory wipe + half money
- Room/corridor generator with room tags; partner ids mog/cid/shiroma; theme bands by floor

## Presentation performance and directional animation
- Default low-resolution hybrid target height is **ESTIMATE** `240` (`main.gd` `render_height`) for soft-GL performance; F1 / `--render-height` can raise detail.
- Play caps at **60 FPS** via `Engine.max_fps`. Soft-GL (llvmpipe) capped FPS is **VERIFIED** at **60.0**; uncapped `--benchmark` headroom is **VERIFIED** separately in `artifacts/fps_benchmark.json`.
- Directional billboards: N/S/E/W idle + 4-frame walk for Chocobo/Mog/Goblin in `reference_world.gd`, with smooth position lerp already present. Walk/facing frames are geometric derivatives of authentic base PNGs (see `assets/ASSETS_PROVENANCE.md`). Attack/hit/down sheets remain out of scope.
- Rendering and presentation animation never advance enemy ATB.
