# Validation

**2026-11-10:** Fresh `sh app/build.sh --tests-only` on Godot 4.7.2 passed import, 75 self-test checks, 31 render checks, and smoke. A native llvmpipe sample was about 50 FPS. Headless Chrome loaded the web export at about 7.5 FPS and printed `WEB_SAVE_RELOAD_OK`. Older FPS sentences below are historical notes. See `docs/CONTINUATION_STATUS.md`.

## Executed checks

The current `sh build.sh` passed with Godot 4.7.2.stable.official.ed1daf0bf on ARM Linux. The script rejects logged script/parse errors even if the engine exits successfully.

| Check | Result / evidence |
| --- | --- |
| Editor import | Passed; artifacts/import.log |
| Gameplay and live UI | 31 assertions passed; artifacts/self-test.json |
| Renderer and framing | 29 assertions passed; artifacts/render-regressions.json |
| Actual GPU shader output | 8 assertions passed; artifacts/shader-verification.json |
| Headless startup | Passed; artifacts/smoke.log |
| Current preview | Passed; artifacts/prototype.png and prototype.json |

The three-floor walkthrough runs through production action functions. The classic HUD is checked against actual HP, Energy and floor changes. Dialogue uses the parent viewport and does not spend an action. The renderer checks real image transparency, source aspect ratios, ground anchors, precise transforms, continuous floor coverage and wall geometry matching collision on 150 seeded maps. Camera framing is checked at 4:3, 16:9 and 21:9 so the narrow view does not clip Mog at the starting position.

The 256 × 192 GPU probe compares perspective and affine output (10,775 changed pixels), unsnapped and fully snapped output (457 changed pixels), fractional camera translation, baked color equivalence and RGB555/RGB565/Bayer behavior. Default billboard and wall-top uniforms are disabled in this independent shader probe; the actual game captures verify their integrated output.

## Visual review

The following fresh Godot images were opened and reviewed:

- prototype.png: default 1280 × 720 dungeon, 640 × 360 world.
- reference-combat.png: floor 2 combat framing with supplied art.
- reference-dialogue.png: cream-bordered blue Mog panel and white text.
- reference-4x3.png: 960 × 720 output, 426 × 320 world; full character framing, HUD at top and dialogue at bottom.
- reference-wide.png: 1680 × 720 output, 840 × 360 world; expanded field without stretched sprites.

The active character and floor/wall files match the supplied PNGs byte-for-byte; their hashes are in ../reference/visual-match.md. Source artwork is not rescaled or repainted on disk. The camera-facing shader preserves aspect and anchors the bottom vertices. It avoids Update.zip's oversized sprites and overwritten height offsets. Continuous wall rectangles avoid a row of repeated rounded pillars, and the floor has no added black grid gaps.

The supplied photos guide the palette, camera and UI style. This is not a pixel-perfect reconstruction of their map layout, town scene, fonts or character animation. The available art is one pose per character. Mirroring/bobbing does not create missing directional frames. The HUD shows prototype numbers; Lv1 is a display placeholder.

## Performance

The current host reports Mesa llvmpipe (LLVM 19.1.7, 128-bit) software rendering. The final 120-frame report is artifacts/reference-benchmark.json: 7,288 ms, averaging **16.47 FPS including capture**, 23 draw calls, last engine sample 17 FPS. Output is 1280 × 720 and world resolution 640 × 360. The earlier geometric presentation measured 6.08 FPS and 202 draw calls at 1280 × 800 / 640 × 400, so the figures also reflect the changed resolution and content; they are not an isolated shader benchmark.

This host still does not achieve 60 FPS. No hardware-GPU benchmark is available. Short 12-frame captures include startup/compilation and are less representative than the 120-frame report. Older hybrid-detail / hybrid-ember reports in artifacts/ are retained historical evidence, not the current presentation benchmark.

## Source and integration status

Character artwork and cave crops are supplied reference assets; their original provenance/usage notes are retained in assets/ASSETS_PROVENANCE.md. Original disc files, executables, BIOS and music are not included. Numeric gameplay rules remain estimates. No source files in the user's uploaded archives were changed.

The existing draft PR contains the current root app/ project. Historical repository artifacts/ and attachments/ remain available. This validation describes local execution, not GitHub CI. Craft Anything's separate historical engine-discovery check still selects an obsolete x86 Godot path; the app's working launcher/build use the installed ARM engine or GODOT_BIN.
