# Chocobo Dungeon visual prototype

A playable Godot 4.7.2 dungeon slice with authored Chocobo, Moogle and blue goblin models, three stone-dungeon themes, textured beveled geometry, torches, animated feathers, pickups and combat effects. The supplied hybrid PSX architecture is integrated: raster-only vertex snapping, affine textures, vertex lighting, RGB555/RGB565 dithering and a separate sharp HUD.

## Run

Open `project.godot` in Godot, or run `sh run.sh`. The launcher uses the installed ARM Godot. No package installation is required.

- WASD / arrows move; bump the goblin to strike.
- Shift + direction faces. Space strikes. H heals. Period waits.
- E / Enter descends while on stairs. R retries; N changes the seed.
- Scroll zooms. F1 toggles classic/detail rendering. The buttons also control gameplay.
- Default output is 1280 × 800, with a 640 × 400 world and full-resolution UI. Classic mode uses 320 × 200. Widescreen changes world width without stretching characters.

Enemy ATB advances only when the player acts. HP, Energy and bottles persist across three floors. All combat numbers remain estimates; the shaders do not change the simulation.

## Build and inspect

```sh
sh build.sh                 # Import, gameplay/render tests, smoke, screenshot, GPU shader checks
sh build.sh --tests-only    # Checks that do not require a graphics display
sh run.sh -- --seed 71
sh run.sh -- --render-height 200 --psx-jitter 1 --psx-affine 1
sh run.sh -- --visual-floor 2 --visual-combat --screenshot artifacts/crystal.png
```

The full build needs a display. It uses Mesa software rendering on this computer and checks logs for script errors even if Godot exits successfully.

- `artifacts/prototype.png`: current rendered preview; `before-graphics.png`: original flat presentation.
- `artifacts/self-test.json`: 28 gameplay/live-UI assertions.
- `artifacts/render-regressions.json`: 26 renderer, cache, batching and aspect-ratio assertions.
- `artifacts/shader-verification.json`: 8 actual GPU output checks, including affine/snapping comparisons and palette verification.
- `HYBRID-RENDERING.md`: scene structure, shader parameters and reuse instructions.
- `VALIDATION.md`: measured results, performance limitations and Craft integration status.

This remains a small reconstruction prototype. Models and textures are authored here; original disc assets have not been recovered into the app. Equipment, towns, story, the full item/enemy catalog and original numeric mechanics remain outstanding. The original-or-better visual target and 60 FPS target are not claimed as achieved.
