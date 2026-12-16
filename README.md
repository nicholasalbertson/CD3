# Ashlantern

**ASHLANTERN** — a lantern-lit mystery dungeon.

## Shipping web build (KEEP)

Playable phone build: **`web-psx/`** (three.js, ~2 MB). Cast is **Ember** + **Lumi**. Hub is **Ashvale**. Smith is **Bram**.

```sh
node web-psx/test/sim-smoke.mjs
python3 -m http.server 8080 --directory web-psx
# Cloudflare Pages: build `sh tools/cloudflare/build.sh`, publish `web-psx`
```

- [Web README](web-psx/README.md)
- [License ledger (publish quarantine)](web-psx/LICENSE_LEDGER.md)
- [Phone acceptance checklist](web-psx/PHONE_ACCEPTANCE.md)

Live transitional URL may still be the Netlify title screen; prefer Cloudflare Pages pointed at `web-psx/`.

## Godot campaign (QUEUE)

`app/project.godot` (Godot 4.7.2) holds a deeper campaign fork. On this branch the Godot cast docs may still say Pell/Wren — **public brand for shipping is Ember/Lumi** from `web-psx/`. Do not merge unlicensed Chocobo's Dungeon 2 presentation art into any public artifact.

```sh
sh app/run.sh
sh app/build.sh --tests-only
```

## Do not publish

- `web-dist/` — legacy heavy Godot web export (comparison only)
- `main`-line CD2 reference character/tile rips if present in history — not licensed for redistribution

Numbers in the rules are **ESTIMATE** unless a test in this repo measured them.
