# ADR 001 — Godot for desktop now, web export as the browser path

**Status:** accepted for this branch, 2026-11-10. iPhone remains untested.

The rules stay in Godot (`app/simulation.gd`). A second TypeScript game is not started.

Godot 4.7.2 can export this project to the web. The preset is `app/export_presets.cfg` (`Web`, threads off). Release export on this machine wrote `app/build/web/` (about 38 MB wasm, 2 MB pck, `index.html`). That folder is gitignored. Rebuild with:

```sh
godot --headless --export-release "Web" app/build/web/index.html
```

Templates used: Godot 4.7.2 stable `web_nothreads_release.zip`. Serve the folder with COOP/COEP headers if a threaded build is used later. This export is single-threaded so a normal static server is enough for loading.

Headless Chrome on this host loaded the web export, drew a frame (about 7.5 FPS on llvmpipe), and printed `WEB_SAVE_RELOAD_OK` after a reload of the probe file. That is not a full campaign save. Desktop save/load is covered by the self-test. iPhone Safari was **not run**.

Performance recorded here is the export size and the desktop llvmpipe suite, not a browser FPS sample.
