# 04 | Receipts, checkpoints and handoff templates

## Agent operating prompt
Read START-HERE.md and determine the newest verified private baseline. Consult the checkpoint and ticket ledger. Work the first feasible unchecked ticket in dependency order. Make one bounded private change, add an acceptance test, run baseline and ticket tests, preserve failures and output a receipt. Continue subsequent authorized and unblocked tickets; stop only at a blocker that prevents all remaining useful work, an explicit stop, or final acceptance. Do not alter access, release publicly, spend, discard saves or merge without matching approval. Record facts, proposed work and unknowns separately. Never claim physical iPhone or human validation from automated viewport runs. Do not interpret this runbook as permission to perform external actions.

## Status vocabulary
- READY: hard preconditions satisfied; no work performed.
- IN PROGRESS: implementation/verification has started.
- VERIFIED: tests or checks passed in expressly named scope.
- NEEDS HUMAN: acceptance requires named device, playtest, review or explicit decision.
- BLOCKED: exact gate and unblocking condition documented.
- FAILED: measured failure with repro and attempted solution; preserve last good state.
- Done: all exit conditions for this ticket passed. Do not mark a phase done on a single ticket. Waived scope requires explicit owner sign-off and cannot be reported as verified.

## Ticket receipt (one copy per run)
    Ticket ID / title:
    Status / timestamp UTC:
    Baseline commit / input ZIP hash:
    Branch / output commit / artifact link:
    Product change (one sentence):
    Files added / edited / removed:
    Setup and exact commands:
    Fixed input seeds, profile, modes and settings:
    Unit checks / count / output:
    Browser result and fixture scope:
    Physical device or human result, if actually performed:
    Negative control / expected failure verified:
    Save migration and rollback:
    Rights and privacy checks:
    Measured before → after, units and trial counts:
    Known limits / failing seeds / exception handling:
    Decisions needed, what cannot proceed yet:
    Next eligible ticket:

## Checkpoint header
    Current private build:
    Source baseline and overlay lineage:
    Completed tickets with receipts:
    Open regressions and blockers:
    Approved account/deployment actions, exact scope (or none):
    Last known good build and save versions:
    Next action and its acceptance test:
    One owner/runtime for this work; no duplicate job:

## Physical iPhone acceptance worksheet
1. Record test date, iPhone model, iOS/Safari version, graphics preset, build ID, connection, battery/thermal conditions and portrait viewport (game canvas height divided by currently usable browser height). Confirm link access signed out separately.
2. Open from a fresh authorized Safari tab. Time first playable frame; verify title and touch input without stale cache or version mixing. Check Music Off and On, actual speaker output and return from background. Repeat from a retained save.
3. Play across two different floors including a boss. Try short tap, held direction, rapid cancel, special skill, contextual Stairs and back. Use an intentional invalid move and check the documented turn outcome. Record wrong taps, duplicate turns and accidental zoom.
4. Take a save receipt on a steady dungeon turn. Note floor/turn, hero position/HP, bag, Lumi, enemy positions/status and first intended action. Background, fully close the tab and reopen. Compare restored state, then run the same action from the reference snapshot and compare outcome. Repeat at a Warden warning, after quest decision, at stairs and after a run has intentionally ended. Do not manually force-save before the reopen test unless checking export separately.
5. Run 10 minutes of touch acceptance and a 30-minute session covering town, dungeon, boss, save and outdoor travel. Record default-setting median FPS, plus slower tail (e.g. frame-time p95 or 1% low with defined calculation), reported freezes/crashes, scene resource counters and meaningful device warnings. Mark frame interval transport and warmup rules; report fallback settings separately. Target ≥30 median FPS, ≥60% screen height portrait, zero observed freeze/crash in 30 minutes. One pass does not establish universal reliability.
6. Test accessible path with enlarged text, reduced motion, muted audio, color-independent marks and Back while in a modal. Verify all inputs stay usable after rotation. Save 2–3 frames/video snippets only if useful; sanitize the test account and personal/device metadata in review exports.
7. Mark PASS / FAIL / NOT RUN per line and include the transcript or screenshot where it supports the claim. Phone user can own physical sign-off; a cloud worker can prepare evidence without that access.

## Minimum QA matrix
| Test class | Required cases | Proof |
|---|---|---|
| Core regression | reset, tutorial, all starter seeds, items, escape/faint, cap/invalid actions | Exact command and deterministic Node output |
| Persistence | legacy/corrupt/unsupported saves, quota failure, backup, exact reload and same next turn | Serialized state/event comparison and browser reload receipt |
| Rules | each role, Lumi order/spend, boss phases, forge conservation, hazard order | Sim fixtures plus negative controls |
| Story | archive, vigil, unresolved fallback, skip/return, retry, duplicate triggers, ending and Gallery | State graph tests plus human narrative/play evidence |
| Visual/audio | all kits, default/low, event animation mapping, area/boss music, interruption | Comparisons, playback evidence, native device checks |
| Delivery | manifest, dependency audit, fresh checkout, unauthorized visitor/asset denial, rollback | Hashes, signed-in/out observations, previous-artifact rehearsal |
| Outdoor | streaming boundaries, three entrances, restart after discovery, repeat route | Transition state trace and performance log |

## Rights ledger and acceptance record
    Asset ID / exported path / hash:
    Source/creator, exact version and creation date:
    License or ownership evidence / redistribution rights:
    Required attribution / source files carried separately:
    Provenance check (original vs third party; no prohibited material):
    Reviewer and disposition: cleared / quarantine / replace

Keep the raw ledger with the build. Never use “free” as a substitute for a license. Keep user-provided copies of reference files out of public trees and all release packages.

## Final D1–D6 sign-off form
    D1 Protected preview + static artifact: PASS / BLOCKED (evidence)
    D2 Campaign completed + depth comparison: PASS / BLOCKED (evidence)
    D3 Mechanics and balance acceptance: PASS / BLOCKED (evidence)
    D4 Art, animation, sound and rights: PASS / BLOCKED (evidence)
    D5 Outdoor first region and discovery: PASS / BLOCKED (evidence)
    D6 Verification, recovery and rollback: PASS / BLOCKED (evidence)
    Physical iPhone, real sessions and accessibility:
    Approved scope exceptions and who approved:
    Remaining serious failures (must be empty for release):
    Permissions for public distribution / merging (default none):
