# Lantern Hollow manual checklist

Rules below are ESTIMATE. Mark a row only after you play it. Automated coverage is named where a self-test exists.

| Step | How to see it | Auto check | Played |
| --- | --- | --- | --- |
| Start in Pip's Rest with Pell and Wren | Launch with no args | `town_hub` | |
| Enter Lantern Hollow | `1` or touch Down | `enter` via floor 1 theme `lantern_hollow` | |
| Hunger ticks, and floors 2–3 tick harder | Watch EN | `energy_starvation`, `deeper_floor_hunger` | |
| A nearby trap shows before you step on it | Orange marker and TRAP cue | `trap_revealed_before_step`, `trap_spike` | |
| A den leaves a way out | Step on the marked room | `monster_house_leaves_exit` | |
| Hollow Warden warns before the blast | Final floor, wait | `boss_telegraph_before_blast` | |
| Clear the boss and return | Stairs after the warden falls | `victory_returns_town` | |
| Death drops the bag and keeps half the money | Lose all HP | `defeat_terminal` | |
| Hearth token returns you | `U` | action `hearth_token` | |
| Save, reload, and reject junk | `K` / `L` | `local_save_roundtrip`, `corrupt_save_rejected`, `save_v1_migrates_names` | |

150 seeds × 3 floors keep a walking path to the stairs (`lantern_150_seeds_reach_stairs`). That does not replace playing the floor.
