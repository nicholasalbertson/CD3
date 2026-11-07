# Validation — 2026-11-07

## Current execution evidence

The final local `sh build.sh` completed successfully using Godot 4.7.2.stable.official.ed1daf0bf on ARM Linux. The build rejects logged script/parse errors as well as nonzero exit codes.

| Check | Result / saved evidence |
| --- | --- |
| Editor import | Passed; `artifacts/import.log` |
| Gameplay and live UI | 28 assertions passed; `artifacts/self-test.json` |
| Renderer and resizing | 26 assertions passed; `artifacts/render-regressions.json` |
| Actual GPU shader output | 8 assertions passed; `artifacts/shader-verification.json` |
| Headless startup | Passed; `artifacts/smoke.log` |
| Rendered screenshot | Passed; `artifacts/prototype.png`, `.json`, `screenshot.log` |

The walkthrough reaches victory through production action functions across all three floors. Idle animation does not advance the simulation. Renderer checks cover particle integration, vertical/degenerate limbs, mesh winding, restoration flashes, effect cleanup, texture caching, saved texture loading, character/static batching, shared materials and torch clearance over 150 seeded maps.

The actual 256 × 192 GPU probe compares perspective and affine renders: 10,775 pixels change. Full screen-space snapping changes 457 pixels, and fractional camera translation changes the snapped output while precise transforms remain intact. Baked character vertex colors match equivalent material albedo with zero differing pixels on this backend. RGB555, RGB565's separate green precision, and the repeating 4 × 4 Bayer dither pass image-based checks. Probe images are saved beside the JSON report.

## Resolution and visual review

The current preview was opened and visually reviewed. Default world resolution is 640 × 400, displayed at 1280 × 800 with a separate sharp HUD. Classic mode uses 320 × 200. Measured resize tests preserve aspect at 4:3, 16:9 and 21:9; classic mode uses 240 × 180, 320 × 180 and 420 × 180 for 1080-pixel-high logical displays respectively. Project stretch aspect is set to expand. An actual 1680 × 720 capture shows a 933 × 400 world and sharp parent HUD; the 933-pixel width comes from the logical canvas size before window scaling. The live HUD ancestry test verifies that it draws in the parent viewport, outside the low-resolution post-process.

Cd3.zip references were reviewed. Mog now uses shorter ears, a golden pom and red scarf/wings; the first dungeon uses a darker slate palette. The authored bird/goblin and beveled masonry still differ from the original's models, animation and irregular cave surfaces. The archive also contains presentation studies and a soundtrack-cover image; these are not treated as original gameplay or directional animation sheets. A full original-or-better fidelity claim would be premature.

## Performance

This computer reports Mesa llvmpipe (LLVM 19.1.7, 128-bit), a software renderer. The 120-frame detail benchmark is recorded in `artifacts/hybrid-detail.json` and `benchmark-detail.log`; it measures the 640 × 400 world at a 1280 × 800 output. The final run took 19,732 ms, averaging 6.08 FPS including capture, with 202 draw calls. Its last engine FPS sample was 7. This is far below the requested 60+ FPS target; no hardware-GPU result is available.

The previous unbatched PBR presentation required roughly 709 draw calls. The current renderer batches all 143 floor tiles into one colored MultiMesh, groups static masonry, merges colored character parts, caches textures/materials and runs post-processing at internal resolution. These changes reduce work but do not prove 60 FPS on other hardware. Startup/import work and software-driver shader compilation can also dominate short captures; a 120-frame report is more useful than the 12-frame build screenshot.

## Source and Craft status

The source disc was inspected read-only. No recovered original gameplay formula or usable original model/tileset collection has been integrated. All application art is authored here. Cd3.zip was extracted into the separate source-study folder; its alternate prototype was compared, not substituted for the tested authoritative simulation. See `../reference/cd3-integration.md`.

Craft Anything's historical `rebuild_check` selected the obsolete `Godot_v4.4.1-stable_linux.x86_64` path and failed to launch it. That checker is separate from this app's working ARM launcher and build script. The Craft automatic refinement loop remains stopped. No approval policy was weakened, and the Craft check is not claimed as passed.

Reproduce with `sh build.sh`, or `sh build.sh --tests-only` without a graphics display. Numerical combat/ATB values remain estimates documented in `MECHANICS.md` and `mechanics.json`.
