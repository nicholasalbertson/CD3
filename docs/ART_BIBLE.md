# Ashlantern art bible (ticket 5.01 — pilot gate)

**Status:** Direction draft after Phase 2 room pilot is approved. Not final production sign-off.

## Palette
- Ashvale day: cool sky `#4a88e0`, warm lantern `#ffa650`
- Hollow: stone greys `#c9bca8` / fog `#0b0a0e`
- Crystal: blue-grey `#a8b8d8` / fog `#070c18`
- Ember: scorched reds `#9a7a6a` / fog `#120705`

## Silhouette rules
- Ember: compact soot-finch, readable side profile
- Lumi: vertical lantern body + soft glow (gameplay light)
- Roles: charge = lean mass; ranged = thin stalk; flee = jittery shard; sleep = round huddled

## Camera / affordances
- 3/4 view; stairs and traps high-contrast; HUD never pixelated
- Lantern darkness must not hide HP / intent / dialog

## Pipeline
- Authoring → glTF/GLB meter scale, clips: idle/walk/attack/hurt/down (+ boss windup/recovery)
- Runtime quality: Low / Default / High (shadows, bloom, particles)
- Every asset needs LICENSE_LEDGER row + hash before preview package

## Pilot acceptance
One Crystal chamber before/after capture with idle/walk/attack; owner aesthetic OK; mid-range phone median ≥30 FPS at Default.
