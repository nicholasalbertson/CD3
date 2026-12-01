# Ashlantern (web, three.js)

A turn-based mystery-dungeon game for phones. Static files, no build step: open `index.html` from any static server.

- `src/sim.js`: rules (map generation, turns, combat, hunger, items, Lumi's skills, town). No rendering; runs in node.
- `src/models.js`: every model is built in code: Ember (a soot finch in a rust scarf), Lumi (a paper-lantern spirit), the foes, the town and items.
- `src/game.js`: renderer, camera, HUD, minimap, menus, touch pad, keyboard and audio.
- `assets/`: textures and audio taken from Ashlantern's own generated assets in `app/assets/` (see `app/assets/ASSETS_PROVENANCE.md`). Music is compressed to mp3.
- `vendor/three.module.min.js`: three.js 0.162.0 (MIT, see `vendor/THREE_LICENSE.txt`).

All characters, names, text, art and sound here are original to this project.

## Music

"Local Forecast - Elevator" Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 License (http://creativecommons.org/licenses/by/4.0/). The Netlify build downloads it into `assets/music/`; the game credits it under Menu > Credits and falls back to its own generated tracks if the file is missing.
