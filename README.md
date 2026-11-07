# CD3 — playable hybrid PSX prototype

The current tested Godot project is **app/project.godot**. It combines an authored 3D dungeon and articulated Chocobo/Mog/goblin models with vertex snapping, affine textures, a dithered low-resolution world and sharp modern UI.

![Current playable preview](app/artifacts/prototype.png)

## Run and verify

Use Godot **4.7.2**. Open `app/project.godot`, or:

```sh
sh app/run.sh
sh app/build.sh --tests-only
sh app/build.sh             # Also renders a preview and checks actual GPU shader output; needs a display
```

The launcher finds the local Godot installation or `godot4`/`godot` on PATH. Set `GODOT_BIN=/absolute/path/to/godot` to choose an executable. No npm/Python installation or external asset download is required.

WASD/arrows move, Shift + direction faces, Space strikes, H heals, period waits, E descends on stairs, R retries, N changes the seed, scroll zooms and F1 toggles classic/detail rendering. Idle does not advance enemy ATB.

## What is verified

- 28 gameplay/live-UI checks, including the complete three-floor loop.
- 26 renderer checks, including saved texture loading, batching, particle/limb fixes and aspect-ratio handling.
- 8 actual GPU image checks for snapping, affine warping, color preservation, RGB555/RGB565 and 4 × 4 dithering.
- A 1680 × 720 ultrawide capture with a 933 × 400 world and a separate sharp HUD.

Reports in `app/artifacts/` record local Godot/Mesa execution, not GitHub CI. The 120-frame software-rendering benchmark averages **6.08 FPS**, with 202 draw calls. **60+ FPS is still outstanding**; no hardware-GPU benchmark is available. Current assets remain authored approximations, and all numerical gameplay values remain estimates.

## Project and source material

- [Renderer setup and shader controls](app/HYBRID-RENDERING.md)
- [Validation and limitations](app/VALIDATION.md)
- [Mechanics and estimated values](app/MECHANICS.md)
- [Current asset library](app/assets/README.md)
- [ZIP integration record](reference/cd3-integration.md)
- [Live repository asset audit](reference/github-assets.md)

The existing `artifacts/` and `attachments/` directories preserve the earlier prototype, handoff and visual references. The earlier `artifacts/app/` project is historical; the current tested game is the root **app/** project. Existing source images are preserved.

The live repository's newer character concept images contain painted checkerboards and JPEG data under `.png` filenames. They are useful references but are not ready-made transparent directional animation sprites. No original disc, executable, BIOS or extracted asset collection is included in the app.
