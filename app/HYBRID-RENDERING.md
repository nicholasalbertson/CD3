# Reference-art hybrid rendering

## Scene and responsibilities

`main.gd` owns the classic white HUD, optional blue Mog panel, keyboard controls and capture commands. The authoritative simulation remains in `simulation.gd`. The active `reference_world.gd` presentation derives from `visual_world.gd` to reuse geometry, material caches and effects; it replaces the geometric characters with explicit supplied artwork and builds brown cave geometry from the logical walls.

```text
Main (Node2D)
├── Retro3D (SubViewportContainer, nearest scaling)
│   └── LowResolutionWorld (SubViewport, own World3D, no MSAA)
│       ├── ReferenceWorld (camera, cave, pickups, artwork quads)
│       └── CanvasLayer 128 → screen-reading PSXPostProcess ColorRect
└── HighResolutionUI (CanvasLayer 2 in the parent viewport)
    ├── Classic white status text
    ├── Optional map and action messages
    └── Blue Mog panel
```

The screen-reading pass runs inside the low-resolution viewport before scaling, so the HUD never enters its screen copy. At 1280 × 720, detail mode uses 640 × 360 and classic mode uses 320 × 180. F1 switches between them. Width follows the window aspect; text remains in the parent viewport. The exported target height and integer shrink behavior are implemented in `hybrid_viewport.gd`.

The HUD anchors to the top and the dialogue panel to the bottom, including 4:3 windows. A centered safe width protects text at ultrawide sizes. M toggles the map; Tab opens the panel without spending a simulation action.

## Spatial shader

`shaders/psx_material.gdshader` provides diffuse textures, basic vertex lighting, raster-only vertex snapping, affine interpolation, cutout transparency and optional top-face texturing. Current defaults are jitter 0.35 and affine 0.65 for the cave. The checker-plane GPU probe still tests the full 0-to-1 effect ranges.

`POSITION` is snapped only after precise model/view transforms. Texture UV×clip-W divided by its interpolated W cancels perspective correction. Ordinary meshes keep high-precision gameplay positions and the perspective camera gives the affine effect a nonconstant W.

For character quads, `billboard=true` builds the visible XY coordinates in view space while keeping the model origin at the simulation's ground position. `QuadMesh.center_offset` places its bottom vertices 0.025 world units above that origin. The original image width/height ratio sets the quad proportions. This avoids the partial Update.zip conversion's overwritten height offsets and dummy limb animation nodes.

Artwork is already shaded, so it uses `vertex_lit=false`, full color and cutout alpha. Transparent pixels discard before depth output; opaque sprites do not enter an unnecessary blended pass. `flip_h` can mirror horizontal facing. Artwork receives only subtle snapping and no affine distortion. One supplied pose per character is available; moving/bobbing it is not a claim of directional animation.

The cave's contiguous floor uses one MultiMesh without artificial tile gaps. Greedy rectangle runs cover every blocked simulation cell, creating continuous beveled walls rather than repeated rounded pillars. Wall UVs repeat horizontally in world units, map vertically once, and use the supplied floor crop on top faces. Later floors reuse the reference brown art rather than the previous crystal/ember styling.

## Post-process shader

`shaders/psx_post_process.gdshader` reads the low-resolution screen with nearest sampling, applies RGB555/RGB565 quantization and a 4 × 4 Bayer pattern. It supports optional subtle scanlines and vignette. RGB555 has 32 channel values; RGB565 has 64 green values. No PBR specular highlights are introduced.

## Capture and verification

```sh
sh build.sh
sh run.sh -- --visual-floor 2 --visual-combat --screenshot artifacts/reference-combat.png
sh run.sh -- --visual-dialogue --screenshot artifacts/reference-dialogue.png
sh run.sh --resolution 960x720 -- --screenshot artifacts/reference-4x3.png
sh run.sh -- --benchmark-frames 120 --screenshot artifacts/reference-benchmark.png
```

`--psx-jitter`, `--psx-affine` and `--render-height` override presentation settings. Screenshot animation uses a fixed 1/60 step for reproducibility; normal play uses elapsed time, while enemy ATB advances only on simulation actions.

Renderer checks cover the real supplied alpha channels, original artwork proportions, ground anchors, continuous floor, complete wall coverage, precise transforms, caches, effects and aspect ratios. The actual GPU checks compare affine/snapped output and verify palette/dither behavior. The full local build and images are documented in VALIDATION.md.
