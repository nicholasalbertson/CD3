# Current implementation architecture

Active project: `app/project.godot`. Version: 0.3.0-depth. PR #9 was merged as `8f3a95392f921c5d91daeb48c3ff82e2d2fdcb46`; this is a continuation of that source.

- `simulation.gd`: deterministic rules and transitions; no render-time advancement.
- `game_data.gd`, `data/balance.json`: runtime tables and schema/reference checks.
- `main.gd`: keyboard/gamepad/touch input, menus, dialogue, HUD and capture/test entry points.
- `world_view.gd`: variable floors, actor pools, original geometric NPC figures, markers, event effects, lighting and camera.
- `reference_world.gd`, `visual_world.gd`: still inherited presentation helpers. Their replacement remains planned; they have not been silently deleted.
- `touch_controls.gd`: explicit gameplay enable/disable, held-direction release and safe-area layout.
- `audio.gd`: original procedural effects, 128-note layered area/boss scores, ambient loops and explicit playback shutdown.
- `tests.gd`, `autoplay.gd`, `e2e_playthrough.gd`: transition, scene and scripted whole-game acceptance checks.

`STATUS.md` records completion limits. `MECHANICS.md` describes the actual rules. `VALIDATION.md` records evidence and its limits. No old prototype document should be treated as a current completion claim.

Public distribution remains blocked by the existing reference-art provenance. This pass adds code and procedural audio/geometry; it does not license or replace the inherited artwork.
