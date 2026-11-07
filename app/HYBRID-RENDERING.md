# Hybrid PSX rendering

Implemented from `../supplied-material/hybrid-psx-architecture.txt`. The complete reusable shaders are `shaders/psx_material.gdshader` and `shaders/psx_post_process.gdshader`.

## Runtime scene

```text
Main (Node2D, main.gd)
├── Retro3D (SubViewportContainer, hybrid_viewport.gd, nearest filtering)
│   └── LowResolutionWorld (SubViewport, own World3D, no MSAA)
│       ├── VisualWorld (Node3D, visual_world.gd)
│       │   ├── WorldEnvironment (black background)
│       │   ├── Camera3D (perspective)
│       │   ├── scenery / MultiMeshes
│       │   └── articulated characters
│       └── LowResolutionPostLayer (CanvasLayer, layer 128)
│           └── PSXPostProcess (ColorRect, reads low-resolution screen)
└── HighResolutionUI (CanvasLayer, layer 2, main viewport)
    └── SharpHUD (text, buttons, bars, map, floating enemy UI)
```

The post-process rectangle is inside the nested viewport, which is itself inside the container. This processes the low-resolution framebuffer once, before nearest scaling. It avoids an expensive full-window shader pass and avoids sampling a viewport texture while writing to that same viewport. The HUD draws in the parent viewport and is never included in the post-process screen copy.

## Configure or reuse

`hybrid_viewport.gd` is an `@tool` script with an exported target height. Runtime setup is explicit:

```gdscript
const HybridViewport = preload("res://hybrid_viewport.gd")
var surface = HybridViewport.new()
surface.target_height = 400
add_child(surface)
surface.configure(get_viewport_rect().size)
surface.world_viewport.add_child(your_world)
# On parent resize, call surface.resize_surface(get_viewport_rect().size).
# Add your HUD to a separate CanvasLayer in the parent viewport.
```

At 1280 × 800, detail mode renders 640 × 400; classic mode renders 320 × 200. The integer shrink factor is `ceil(display_height / target_height)`. Height stays at or below the target; width follows the display aspect. For example classic mode measures 320 × 180 at 1920 × 1080 and 420 × 180 at 2520 × 1080. Dimensions can differ by less than one internal pixel due to integer rounding. Increasing desktop resolution does not force the world to render at desktop resolution. Non-divisible window dimensions may yield a one-pixel difference in scaled pixel widths.

The master UI uses its own centered 1280 × 800 safe area. Godot renders its text and vector controls at the window resolution. World-to-UI markers convert from internal camera coordinates to the parent UI coordinates. Input goes directly to the simulation; neither resolution nor jitter quantizes movement, collision or camera transforms.

## Material controls

Assign `psx_material.gdshader` to a ShaderMaterial. Bind `albedo_texture` and enable `use_texture`, or set `albedo_color`. `use_vertex_color` supports merged meshes and MultiMesh tinting. The current app converts its shared StandardMaterial3D source descriptions to cached shader materials; active 3D assets use the PSX shader rather than PBR lighting.

| Parameter | Purpose / default |
| --- | --- |
| `snap_resolution` | Internal viewport dimensions, synchronized on resize |
| `jitter_strength` | 0 disables snapping; 1 fully snaps final clip-space XY; default 0.65 |
| `affine_strength` | 0 perspective-correct; 1 affine; default 1 |
| `vertex_lit` | Basic ambient, directional and up to five local lights; false is unshaded |
| `alpha_cutoff` | Cutout textures; opaque shader avoids ALPHA entirely |
| `emission_color/strength` | Torches, crystals and motes |
| `fog_start/end` | Black distance fade, default 21 / 42 world units |

The UV×clip-W varying divided by its interpolated W cancels perspective correction. It needs a perspective camera to produce visible warping; orthographic projection has constant W. Screen snapping changes only `POSITION`, after model/view transforms. Normals provide vertex lighting, without specular highlights or tangent-space PBR normal mapping. A cached transparent shader variant handles the portal/effects. Character vertex-color baking accounts for the Compatibility backend's sRGB output.

## Post-process controls

The ColorRect covers the internal viewport. `render_resolution` matches its dimensions. The shader reads screen-pixel centers with nearest sampling, applies a 4 × 4 Bayer matrix and quantizes to RGB555 (32 values per channel) or RGB565 (64 green values). `rgb565` selects the latter. `dither_strength` defaults to 0.7, `scanline_strength` to 0.025, and `vignette_strength` to 0.12. Set the last two to zero for a clean quantized image. These are a stylized approximation, not cycle-accurate PlayStation hardware emulation.

F1 toggles the viewport detail level. Command-line options `--render-height`, `--psx-jitter` and `--psx-affine` make comparisons reproducible. Screenshot animation advances with a fixed 1/60 presentation step; normal play uses real elapsed time. Enemy ATB still advances only on simulation actions.

## Verification

`build.sh` checks the live HUD's viewport ancestry, independent world resolution, 4:3/16:9/21:9 resizing, mesh winding, limb orientation, restored-state effects, particle gravity, texture/material sharing and safe torch placement over 150 maps.

With a display, `shader_verification.gd` renders an oblique checker plane through the actual shaders. Affine mapping changes 10,775 pixels; full snapping changes 457 pixels in the 256 × 192 probe. Fractional camera translation changes the snapped output without modifying model transforms. The probe also checks baked color equivalence, 5/6-bit quantization and the four-pixel repeating Bayer pattern. Its images and JSON report are saved under `artifacts/`.

The 60+ FPS target needs a hardware-GPU benchmark. This host currently uses Mesa llvmpipe software rendering and runs well below 60 FPS. See `VALIDATION.md`; shader correctness is verified independently of that performance target.
