# Ashlantern (web, three.js)

A turn-based mystery dungeon for phones. Static files, no bundler: open `index.html` from any static server, or deploy this folder as the Cloudflare Pages publish root (`sh tools/cloudflare/build.sh`).

**Brand:** one-word **ASHLANTERN**. Tagline: *a lantern-lit mystery dungeon*. Cast: **Ember** (soot finch) and **Lumi** (paper-lantern spirit). Hub: **Ashvale**. Smith: **Bram**.

- `src/sim.js`: rules (map generation, turns, combat, hunger, items, Lumi's skills, town). No rendering; runs in node.
- `src/models.js` / `models2.js`: every model is built in code.
- `src/game.js`: renderer, camera, HUD, minimap, menus, touch pad, keyboard and audio.
- `assets/`: original procedural textures and synthesized audio (see `LICENSE_LEDGER.md`).
- `vendor/three.module.min.js`: three.js 0.162.0 (MIT).
- `PHONE_ACCEPTANCE.md`: device QA checklist (iPhone Safari NOT RUN until logged).
- `test/sim-smoke.mjs`: headless rules smoke (`node web-psx/test/sim-smoke.mjs`).

All characters, names, text, art and sound in this publish tree are original to this project. No Chocobo's Dungeon 2 / Square Enix assets.

## Music

"Local Forecast - Elevator" Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 License (http://creativecommons.org/licenses/by/4.0/). Host builds may download it into `assets/music/`; the game credits it under Credits and falls back to original beds if missing.

## Verify

```sh
node web-psx/test/sim-smoke.mjs
# local play:
python3 -m http.server 8080 --directory web-psx
```
