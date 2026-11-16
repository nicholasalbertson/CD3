# Legacy / alternate scripts

The **canonical playable path** is:

- `res://main.tscn` → `main.gd`
- `reference_world.gd` (presentation)
- `simulation.gd` (authoritative rules)
- `hybrid_viewport.gd` (low-res SubViewport)

Files in this folder (`scripts/main.gd`, `scripts/sim_state.gd`) are **legacy experiments**.
Do not extend them for new roadmap slices (see `../UPGRADE_ROADMAP.md`). Prefer deleting
or merging after S0 once no tooling references them.
