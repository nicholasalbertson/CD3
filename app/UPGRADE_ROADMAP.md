# Remaining work after the depth pass

The merged V1 loop now has an expanded economy, seven regular enemy types, twelve consumables, ten gear definitions, more status rules, three town conversations, companion commands and an optional guided first floor. These are implemented systems, not proof of a finished commercial game.

## Release gates

1. Replace or obtain rights for the inherited reference artwork and names before public distribution.
2. Test an actual iPhone: Safari and Home Screen, touch cancellation, safe areas, loading over mobile data, sound unlocked by a gesture, save interruption/reload, ten-minute play and memory pressure. Record the phone, OS, build hash and observed frame rate.

## Highest remaining game work

- Authored attack, hurt and defeat frames. Current actors still rely on directional idle/walk billboards and procedural motion/flash.
- Unique boss art; Warden and Sentinel still use regular enemy art.
- Additional partners and deeper dialogue/quest branching.
- Distinct effect shapes and animation, beyond the new per-family colours.
- Human difficulty testing; careful and casual bots are yardsticks, not players.

## Engineering and packaging

- Remove the inherited prototype renderer chain and retire its unused test scripts after covering the replacement.
- Add approved image baselines and screenshot comparison on a real renderer.
- Move the remaining combat/trap formulas out of code where useful.
- Validate native exports on Windows/macOS hardware; unsigned cross-exports are not native acceptance.
- Complete iOS team/signing/provisioning and native packaging. The bundle identifier is `com.fullstackassets.cd3`; no account credentials were invented.
- Measure mobile download size from deployed headers. Gzip sidecars reduce transfer when served correctly; they do not shrink the in-memory engine or prove mobile load performance.
