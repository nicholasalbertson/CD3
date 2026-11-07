# Chocobo's Dungeon 2 — First Slice (Low-Poly Presentation)

Elevated camera, black background, stone floor + rock walls, low-poly character placeholders (yellow Chocobo body, red companion, blue enemy), top HUD in the original style.

Simulation and action-dependent ATB rules are unchanged. All timing numbers remain ESTIMATES.

## Run
```bash
godot --path app
```

## Headless screenshot
```bash
godot --headless --path app --quit-after 1 -- --screenshot user://screenshot.png
```

## Self-test
```bash
godot --headless --path app -- --self-test results.json
```

## PSX shader
`shaders/psx_material.gdshader` is included. Assign it as a ShaderMaterial on the floor/wall/character meshes for vertex jitter + affine mapping if you want the stronger PS1 look.

## Next
- Replace primitive meshes with proper low-poly models.
- Add torch lights and floor texture detail.
- Measure real ATB increments from reference play.
