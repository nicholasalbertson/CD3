# Validation — depth pass

## Source baseline

PR #9 latest head `fbbf7968baf9a1acf5474c8ed29d8ab39f97e388` passed GitHub CI (run `43796940441`) before merge. Merge commit: `8f3a95392f921c5d91daeb48c3ff82e2d2fdcb46`.

The supplied ZIP had a truncated central directory. All 465 local file payloads were recovered and checked against their ZIP CRC/length. The base `app/main.gd` Git blob SHA matched GitHub exactly (`c45ebcdddb68ce1573e49ddb1f082fc49c1ce386`); PR #9 text patches then applied without rejected hunks. Remote writes use the merged Git tree as base, preserving every existing binary and asset.

## Local checks

The available local engine is Godot 4.6.3; CI targets the repository's Godot 4.7.2. Local results are compatibility evidence, not a claim to have run 4.7.2 here.

- Baseline: 140/140 checks.
- Final `sh app/build.sh --tests-only`: PASS import, self-test, six-seed playthrough and normal-shutdown smoke; no ObjectDB warning. Evidence: `artifacts/depth-build.log`, `artifacts/depth-shutdown.log`.
- Expanded suite: 167/167 checks, including current scene, new services, dialogue, command/save state, loot, statuses, menu suppression and safe-area bounds.
- Red/green cases recorded for missing services/catalogue, Goblin/Tonberry telegraphs, NPCs, touch controls behind menus, same-turn burn resurrection and lost town positions.
- Verbose exit probe: audio playback/WAV references leaked before shutdown handling; no ObjectDB leak warning after explicit stream cleanup and queued AudioServer flush.
- Import and shell syntax checks run separately from gameplay. Smoke uses the normal timed-benchmark shutdown instead of Godot’s forced `--quit-after` termination.
- Careful scripted player: 20/20 complete the full game, mean 0.70 deaths and 2,830 actions; report `artifacts/depth-e2e-20.json`. This is not evidence of human difficulty or frame rate.
- Casual scripted player: 12/12 complete, mean 7.25 deaths and 4,569 actions; report `artifacts/depth-naive-12.json`. The higher death count warrants human balance testing.

## Repeatable commands

```sh
sh app/build.sh --tests-only
godot --headless --path app --script res://e2e_playthrough.gd -- --seeds 20 --out "$PWD/app/artifacts/depth-e2e-20.json"
godot --verbose --headless --path app -- --self-test "$PWD/app/artifacts/depth-self-test.json"
sh app/release.sh --all-platforms
```

Build checks now reject `ObjectDB instances leaked`. Full exports require matching engine export templates. Windows/macOS presets and CI export steps are prepared; a preset alone is not evidence of a successful build. Web sidecars must be served with their correct Content-Encoding and MIME type.

## Unverified

Actual iPhone Safari, native iOS signing/building, human playthrough, sound checked by ear, screenshot comparisons and native execution of Windows/macOS packages. This environment has no physical iPhone. No new screenshots or phone-performance claims were fabricated.
