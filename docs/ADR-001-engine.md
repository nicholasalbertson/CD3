# ADR 001 — Keep one game, in Godot

**Status:** working hypothesis, 2026-11-10. Not a release acceptance.

The playable rules live in Godot (`app/simulation.gd`). A second TypeScript/PixiJS game is not started. Godot is the candidate for a later web or native export, but that export has not been built or opened in iPhone Safari. Until that run exists, browser and iOS V1 stay NOT RUN. Local saves are Godot `user://` JSON, schema version 2.
