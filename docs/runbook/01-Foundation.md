# 01 | Access, persistence and verified foundations
**Prerequisite:** Read START-HERE. IDs are stable. Record status outside this source document in a living ledger; present checks below are acceptance instructions, not claims of completion.

### 0.01 · Freeze source and audit surfaces
1. Record pinned base, current branch/commit, clean status, package checksums, web publish root and current remote deployment ID if visible. Compare 001/002 trees using normalized path plus byte hash; reject symlink traversal and mixed-base patches.
2. List the owner-controlled repository, preview/production URLs, branch aliases, deploy integration and any other surfaces with the same material. On public surfaces inspect only what the owner already authorized to audit, without bulk-copying reference assets. Distinguish index access, direct asset access, cached copy risk and source visibility.
3. Reproduce the four Node suites and list confirmed vs reported issues in the checkpoint. Fail closed on malformed archives, unknown base or rights contamination.
**Accept:** One identified baseline, additive patch checked against the right commit, reproducible command output and a table of which surfaces are currently protected or unknown.

### 0.02 · Prepare the controlled release tree and permissions plan
1. Build a preview archive using an explicit `web-psx/` allowlist. Enumerate **all** outputs: file path, type, byte count, digest and asset ledger ID. Include only required runtime/data and licenses; keep internal test fixtures, tools and source art in the source/QA packages. Scan HTML/JS/CSS and manifests for external references, and manually inspect binary provenance rather than relying on filenames alone.
2. Reject missing credits/asset provenance or a packaged reference, Godot build, legacy music override, hidden personal data or credentials. Document the previous preview reference and rollback procedure without changing it yet.
3. Prepare four discrete approval requests if needed: GitHub visibility, Cloudflare access policy, main branch integration, and any licensed legacy archive move. State what remains publicly reachable after each, CI/delivery effects and whether prior copies remain. Keep third-party files out of the new preview regardless of the visibility decision.
4. After explicit approval only, make the agreed reversible changes via the authorized service; verify authenticated owner access plus signed-out denial for the URL, branch aliases, JS assets and direct old preview routes within scope. If any useful page remains public or a protection option is unavailable, revert an unsafe new change if appropriate and block delivery of that preview.
**Accept:** Rights inventory complete; no unauthorized changes. Closing the access ticket needs positive **and** negative access evidence. Commit/merge and deployment are not synonymous.

### 1.01 · Lock reset behavior and state ownership
1. Confirm reset/disposal fixes from 002 exist in the working tree. Run smoke tests and `foundation-browser.py` with disposable storage. Capture reset, intro, active next frame and saved tutorial object. Do not remake the fix unless it fails.
2. Inventory all mutable sim fields and write a state ownership table. Include map/tile data, run/floor/turn, hero/Lumi, hunger, fog, items, enemies including timers/intent, run allocation IDs, RNG state, tutorial and story. Classify settled state, reconstructible derived caches and presentation-only state.
3. Locate every write site, especially battle XP, floor transitions, escape, faint, boss death, inventory, shop, bedroom and dialog commits. Use pure sim code for game meaning, not CSS or renderer flags.
**Accept:** Baseline reset fixture passes; table identifies which fields must persist, which can be regenerated and why.

### 1.02 · Deterministic sim state and RNG
1. Write a fixed-seed trace for wait, move, attack, enemy summon, item pickup and transition. Record event list and state after each action.
2. Expose current RNG word and constructor restore without adding a random advance on resume. Move future entity allocation into run-owned state or serialize and restore its independent counter; test simultaneous games don't share counters. Ensure renderer-only randomness cannot be called by sim rules.
3. Define a JSON-compatible snapshot data model. Encode typed arrays with bounded lengths, preserve enemy/item ordering and finite integer positions and validate map bounds, floor, unique IDs, known item IDs, supported fields and next-ID invariants. Keep live objects, Web Audio, renderer, callbacks, pending menus and CSS out.
4. Create and restore snapshots via pure functions. Make a control corrupt RNG/ID counters and show the fixture detects the divergent next action.
**Accept:** On multiple seeds, original and restored snapshots produce identical next N actions, canonical digests and events; specific RNG/ID mismatch fails the test instead of being silently repaired.

### 1.03 · Versioned saves, rolling backup and migration
1. Define an envelope with format version, generation counter, profile, optional run, compatibility/build identifier and canonical integrity digest. Commit each complete snapshot in one slot. Use alternating slots or a verified backup; do not rely on multiple key writes being transactional. After write, re-read and validate before considering it newest. Recover by highest valid generation, ignoring torn or corrupt records. Never overwrite both slots in one logical commit.
2. Migrate old profile-only records with explicit defaults and no invented dungeon state. Unknown higher version remains untouched; offer compatible New Game only after deliberate consent. Preserve reset semantics without silently reviving a previous run from the backup.
3. Provide private save export/import with explicit preview of version/floor/turn before replacement, validated size limits and backup of the old record. No remote sync. On disabled storage or quota errors, keep current play possible and show **not saved**, with export where available. Do not fake recovery when neither slot is valid.
4. Test valid primary, corrupt primary with good backup, corrupt both, interrupted writes, stale generation, old format, unknown version, invalid inventory and quota errors. Run existing save/story tests with the new reader.
**Accept:** Every fixture selects the intended valid generation or presents a recovery path. Neither corrupt data nor migration overwrites the user's last valid record.

### 1.04 · Continue and transition ordering
1. Connect snapshots to the action boundary: after sim settles, before renderer depends on future callbacks. Preserve the distinction between already-applied action and pending transition. Save a resolvable transition intent or commit transition atomically; never replay loot, gold loss, boss rewards or an Orrin choice merely because animation/dialogue was interrupted.
2. Boot into Continue/New Game when applicable. Continue renders a restored dungeon without replaying introduction or sighted-boss cutscenes. New Game requires explicit reset. If no run, Continue restores the profile and presents town intentionally.
3. Persist the last settled state when the page is hidden; pause audio while backgrounded and respect Music Off on return. Give JS errors and WebGL context loss a small recovery screen with Retry/Reload and a clear save status. Test context restoration via a supported browser test mechanism, not a crash claim.
4. Browser test via real touch actions: enter Floor 1, move, pick up an item, use gear/item, reload, then compare exact state and run another action. Add variants for a boss windup, stairs to next floor, retreat and faint. Exercise closing/reopening the same storage origin separately. Do not require a resume state when the rules explicitly ended a run.
5. Record any storage limitations that remain under iOS eviction. Browser private mode, origin changes, or clearing site data may invalidate local-only saves; document manual export.
**Accept:** Floor, position, HP/SP/hunger, bag, enemies, exploration, story state and same next outcome reproduce after reload; deny duplicate grants and cross-slot rollback. Physical Safari gate is separate.

### 1.05 · Resource ownership and module seams
1. Preserve the 002 geometry regression; add a fixed mixed sequence of 20+ transitions across town, interiors, normal floors and boss rooms. Compare stationary plateaus for revisited identical scenes; count textures/materials/instance buffers alongside geometry and monitor frame-time spikes. Where hardware memory isn't observable, say so.
2. Assign shared vs level-owned textures/materials explicitly; dispose only owned buffers, remove orphaned item/enemy views, cancel timers and release audio/graphics references on rebuild. Verify shared assets still render after revisiting a location. Simulate context loss with a test fixture and verify the fallback screen restores a valid save.
3. Extract save/score modules first, then level builders, menus, input and story presentation behind small interfaces. Move balance/item/enemy definitions into data with schema validation and unique IDs. Do this in reviewable patches and keep compatibility adapters if needed. Do not refactor the entire game before a playable fix.
4. Add optional debug readout (frame time, mode/floor/turn, median FPS and active resources) off by default; never display personal save/path details.
**Accept:** Equal scene returns to its documented resource band with no upward trend in the fixed test, rendering still works, no network or frame errors. This is not proof of an absolute GPU memory cap.

### 1.06 · Continuous regression and device baseline
1. Add a runner for Node suites and browser tests in fresh storage, bound test times and preserve failure logs/captures. CI workflow on the private branch or a documented local runner if CI changes need approval. Pin dependencies/tool versions; no new paid CI spend.
2. Add bounded bots for all ten current floors. Use at least one cautious policy with inventory/Lumi/retreat and one simple policy for adverse cases. Define success, death, timeout and softlock; record distribution and failing seeds. Do not tune on all seeds: reserve a fixed holdout list and never silently change it.
3. Once an owner-only preview is authorized, run physical iPhone baseline with device, iOS, orientation, default graphics, safe-area height, audio, 10-minute play and 30-minute soak as separate observations. A viewport test on software WebKit doesn't certify actual frame rate.
**Accept:** A new checkout can run the suite; failures are replayable from IDs/seeds; phone evidence recorded or explicitly blocked. Phase 1 private gate is exact restore plus clean mixed-transition behavior before expansion.
