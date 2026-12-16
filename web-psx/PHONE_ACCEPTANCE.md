# Ashlantern web-psx — phone acceptance checklist

Run against a deployed `web-psx/` build (Cloudflare Pages or any static host). Record phone model, OS, browser, build commit, and observed FPS.

## Always record

| Field | Value |
| --- | --- |
| Device | |
| OS | |
| Browser | |
| Commit / deploy URL | |
| Date (UTC) | |
| Median FPS (hub / floor 1) | |
| Result | PASS / FAIL / NOT RUN |

## Checklist

1. **Load over cellular** — first paint under a usable wait; title shows ASHLANTERN + tagline.
2. **Tap to start** — unlocks audio; intro or hub begins; no stuck black screen.
3. **Safe areas** — notch / home indicator do not cover HUD, stick, or ATTACK/LUMI.
4. **Touch cancel** — lift finger off stick stops movement; opening BAG/HELP does not spend dungeon turns.
5. **Audio** — music/SFX start after the title tap; mute toggles in settings work.
6. **Save interrupt** — force-close mid-dungeon; reopen; same floor/HP/bag fingerprint.
7. **Faint path** — die once; return to Ashvale; bag cleared and ~half gold lost; dialog explains stakes.
8. **Home Screen (optional)** — Add to Home Screen via `manifest.webmanifest`; launches full screen.
9. **Ten-minute play** — no tab crash; memory remains usable.
10. **Orientation** — portrait and landscape pads remain hittable.

## This environment

Physical iPhone Safari was **NOT RUN** in the agent VM that authored this checklist. Desktop / headless smoke covers `sim.js` only. Mark device rows NOT RUN until a real phone log exists.
