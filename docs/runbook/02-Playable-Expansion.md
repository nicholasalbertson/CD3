# 02 | Phone feel, story chapter and dungeon campaign
Work in order, except that reversible paper design and art studies can proceed while a foundation check is running. Freeze neither balance nor story parity based on prototypes.

### 2.01 · Portrait layout and input
1. Measure current game canvas/visual viewport ratio on 320, 390 and 430 CSS px portrait fixtures. Record the actual height after safe areas and optional browser toolbar changes; do not measure against a screenshot crop. Give canvas ≥60% at supported portrait targets; keep critical HUD and touch controls unobscured. Reserve adequate touch targets and avoid accidental overlap with swipe areas.
2. Consolidate OK/Stairs into one contextual control computed from sim state. Prioritize modal selection over world input; then explicit exit/interact/stairs; keep attack, wait and back discoverable. Use one input owner at a time. Clear stick and repeats on pointer cancellation, menu, blur or background. No action replay from a second pointer.
3. Exercise thumb movement, repeated cancel, rotate during a menu, rapid step/attack, keyboard and touch, combined with transitions. Confirm that one accepted action advances exactly one turn and that blocked actions follow documented sim cost.
**Accept:** ≥60% portrait viewport plus no overlap or doubled actions in harness; 10-minute real phone session without observed wrong taps is the device gate.

### 2.02 · Turn readability and regular enemies
1. Record an unchanged seeded encounter as a baseline. Add interpolation only after sim state settles. Use pose, icon/text and sound for windup, impact, miss, heal and down. Headless sim emits semantic events; visual effects cannot spend turns or deal damage. Reduced motion keeps the warning but removes shake or flashes.
2. Define deterministic enemy states: chase, charge (locked target plus recovery), ranged/backstep (line of sight and minimum distance), flee (low-HP escape, no infinite running), summon (caps and cooldown), sleep (wake trigger). Write table for range, awareness, action priority, tie-break, counterplay and telegraph.
3. Introduce one behavior at a time. Test obstruction/corners, enemy down before resolve, multiple actors sharing a tile, same-tile impossible moves and exact replay after saving mid-windup. Test audio-less and color-independent play.
**Accept:** Node fixtures prove six distinct choices; in five unprompted demonstrations a tester can identify charge versus ranged and dodge at least one telegraph. Document any diagnostic miss; do not convert it into a universal usability claim.

### 2.03 · One-room modern presentation pilot
1. Select one Crystal chamber as the repeatable benchmark. Produce three style frames (normal, lit, warning) and an original Ember or Lumi rig study. Use original silhouettes and floor-level lighting cues; do not use a CD2 screenshot as an asset.
2. Add one authored material/mesh set and idle/walk/attack/hurt/down animation pass with an event-to-animation map. Preserve physics/grid, turn timing and high-contrast objectives. Compare matched camera frames and 20–30 seconds of play capture.
3. Log payload, draw calls, frame time, animated actor counts, transparency and light budgets on agreed target device. If original pilot fails legibility/performance, simplify before copying the look across areas.
**Accept:** Owner can judge an actual before/after and approve a repeatable visual direction. This is one room, not an approved visual overhaul.

### 3.01 · Lock Crystal chapter contract
1. Write an original beat sheet: Ashvale aftermath, Lumi's motive and disagreement with Ember, a Crystal discovery, a tactical encounter and a changed homecoming. Separate mission critical beats vs optional dialogue. Give the player a visible question, answer and consequence, not a text dump.
2. Define `watch.archive`, `watch.vigil` and `watch.unresolved` state routes. Proposed archive arc: recover a survey and reveal a safer maintenance path. Proposed vigil arc: a witness shows a relay signal and enables a different approach to the same chamber. Unresolved route must remain winnable and offer a way back. Do not lock the player out because UI text was skipped.
3. Record each branch's effect on map/encounter, what clue teaches it, trigger, rollback, convergence, and changed NPC response. Use explicit IDs, one-time flags and no unwinnable resource requirement. Design for two viable choices, not an obviously correct one.
**Accept:** Branch matrix and paper walkthrough cover all three starts, backtracking, retry, older saves and post-clear state; chapter objective is playable in under an agreed session budget.

### 3.02 · Interactive story implementation
1. Add story graph and journal entries for the chapter: activity, clue, decision, combat, reward and return. Validators check unique IDs, valid edges, no dead ends and no optional line blocking a transition. Persist substantive decisions at a sim boundary, not when animation finishes.
2. Implement Archive and Vigil as distinct mechanical routes through the chamber, plus unresolved fallback. Show the resulting access or tactic in game. Add a short changed return scene and change at least one NPC/world detail after completion.
3. Replay each route clean, including skip, cancel, revisit, defeat, reload, branch convergence and repeated reward claims. Use fixtures for coverage and full human walkthroughs for pacing.
**Accept:** Both choices change what the player can do, not merely dialogue. Rewards are granted once; ending/return and the exact chosen branch survive reload.

### 3.03 · Lumi commands and Link
1. Add Follow and Guard first. Then implement Lure and Stay using bounded behavior. Show target/range and one obvious way to cancel. Define town behavior and how commands interact with silence/down, obstacles, blocked targets, stairs and floor changes.
2. Establish Link events for specific joint actions, maximum/spend costs and policy on retreat/faint. Implement one joint attack first. Add rescue heal and brace only after distinct use cases are visible. Verify action cost, empty-meter rejection, cap, no infinite refill loop, save/restore and mutually exclusive spends.
3. Write one Crystal encounter each where positioning, guarding and a link spend are useful but not required to avoid unavoidable damage. Use tutorial prompts only on first relevant opportunity; let experienced players skip without losing state.
**Accept:** Player can deliberately use Lumi for a tactical result and explain why; sim has deterministic coverage of all four orders and three spends before phase completion.

### 3.04 · Boss encounters and expansion controls
1. Preserve Warden's tested targeted tile strike. Add a second Warden pattern with different response. Design Crystal Sentinel around spacing and cover, and Ember Ashhorn around area denial or recovery windows. For every pattern write prerequisite, warning duration in turns, affected tiles, escape routes, interaction with Lumi, cooldown and interrupted response.
2. Implement patterns as data and sim state, one boss per unit. Require at least two distinct actionable telegraphs per boss. Verify reachable safe tiles even at corners, stairs reward exactly once, all non-boss kills remain independent and no unavoidable loop from overlapping attacks.
3. Expand roster toward ~14 only after encounter playtests show a functional gap. A palette swap may support readability, but it does not count as distinct gameplay. Enforce spawn limits and deterministic seeded placement.
**Accept:** A playable Crystal chapter includes at least two Sentinel patterns and an actionable branch; scripted coverage also proves fail/retry and both watch selections. Warden/Ashhorn full pattern certification may land before Phase 4 completion.

### 4.01 · Equipment, rewards, identification and forge
1. Add weapon/coat slots and versioned data. Define which stats change, what is shown before equipping, deterministic inventory limits, no lost swap at capacity and migration for legacy items. Balance values remain ESTIMATE.
2. Add unidentified finds with evidence hints; identify at a known NPC or usable service. Implement Bram forge recipes as a preview followed by an atomic consume/grant transaction. Begin with guard, damage, elemental and hunger tradeoffs; test incompatible recipes, duplicates, insufficient materials and save between preview and commit.
3. Decide durability and death loss using side-by-side playtests, not punishment by default. Verify faint, retreat, charm, storage, relief and forge interactions. Never allow a save reload to duplicate a grant.
**Accept:** Complete find→identify→preview→forge→equip→encounter loop. At least two reasonable loadouts clear the comparison route, and all economic transactions conserve expected items and gold.

### 4.02 · Hazards and area identities
1. Prototype Hollow limited sight, Crystal ice movement and Ember spread tiles one at a time. Specify same-turn order relative to enemies and Lumi, safe starting tiles and predictable counterplay. Existing dark lighting should not remove critical HUD cues.
2. Add visible traps and a Lumi warning or reveal path. Add poison, slow, blind and bind with duration, stacking policy and visual/sound indicators. Make long-turn sequences finite and keep a recoverable route.
3. Validate boundary/corner interactions, blocked movement, state after reload, path generation with hazards, fallbacks if a region cannot generate and no repeated forced damage on arrival.
**Accept:** Each area changes how a tester plans movement, not just how much health they lose; status and trap tests pass on seeded controls.

### 4.03 · Full campaign and world-state continuity
1. Build a floor grid for the currently approved count: intended path length, gameplay hook, unique or optional discovery, expected supplies, teaching beat, exit and author. Use existing 3/3/4 until deliberately changed. Review every floor card for repetition and alternative paths.
2. Thread three original arcs with a setup, reveal and payoff: Lantern Hollow reveals the cost of the failed Watch; Crystal tests what Ember and Lumi do with that history; Ember Sanctuary resolves their disagreement and shows a changed Ashvale. Add at least one optional character scene per chapter, meaningful town/shop states at milestones, and an ending that pays off the early story.
3. Add Ash Gallery as a working post-clear activity with deterministic entry/exit, milestone rewards or a local best outcome, and safe reload independent of the completed story. Implement Standard and Explorer only after a complete run can be evaluated. Add clearer accessibility options where difficulty does not substitute for accessibility.
4. Reproduce a comparable CD2-depth assessment from lawful reference material: narrative payoff and character development, secrets/optional progression, distinct dungeon mechanics, replay incentive, return/hub consequence and paced onboarding. Review actual comparable play paths, score each from 0 absent / 1 partial / 2 works / 3 strong with notes. Before claiming parity, show comparable evidence for each dimension and no critical area below reference; treat unresolved comparisons honestly. No fan asset/code imports.
**Accept:** Complete new-player campaign on both choice routes, one reloaded run, ending and Gallery. Two structured private playtests are the initial target; preserve their experience notes. Story-depth and pacing claims require reviewer sign-off, not more lines or total floors.
