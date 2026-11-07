# Hybrid PSX-Style Setup Notes (Godot 4)

## Scene Structure
```
Main (Node3D or Control)
├── CanvasLayer (layer = 10 or higher)          ← High-res modern UI
│   └── (Labels, Buttons, etc. — stay sharp)
└── SubViewportContainer (stretch = true, stretch_shrink = 1)
    └── SubViewport
        │   size = 320x240 (or 640x480)
        │   size_2d_override = true
        │   transparent_bg = false
        │   render_target_update_mode = UPDATE_ALWAYS
        └── WorldEnvironment + Level + Characters
```

## Material Usage
1. Create a ShaderMaterial.
2. Assign `psx_material.gdshader`.
3. Set `albedo` texture (nearest filtering is forced).
4. Recommended starting values:
   - `snap_resolution` = (320, 240)
   - `jitter_amount` = 0.2–0.4
   - `enable_affine` = true
   - `affine_strength` = 0.6–1.0 (lower on floors)

## Post-Process
1. Inside the SubViewportContainer, add a ColorRect that fills the parent.
2. Create a ShaderMaterial with `psx_post_process.gdshader`.
3. The ColorRect must be set to Mouse Filter = Ignore.
4. Set SubViewportContainer stretch mode so the low-res buffer is upscaled with nearest filtering.

## Key Architectural Points
- 3D math (movement, physics) stays high-precision.
- Only the final vertex positions are snapped in screen space.
- UI lives on a separate CanvasLayer outside the SubViewport → remains perfectly sharp.
- Framerate can run unlocked (60+ FPS); the jitter is visual only.

## Verification
- Vertices should visibly snap/wobble during camera movement.
- Textures should warp (affine) on steep angles / large triangles.
- UI text and vectors stay pixel-perfect.
- No blur on the 3D layer when stretched.
