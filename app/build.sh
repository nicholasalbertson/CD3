#!/bin/sh
# Build and verify with the installed Godot; no Python or npm is needed.
set -eu
app_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
godot_bin=$(sh "$app_dir/engine-path.sh")
cd "$app_dir"
mkdir -p artifacts .runtime/data .runtime/config .runtime/cache
export XDG_DATA_HOME="$app_dir/.runtime/data"
export XDG_CONFIG_HOME="$app_dir/.runtime/config"
export XDG_CACHE_HOME="$app_dir/.runtime/cache"
export LIBGL_ALWAYS_SOFTWARE=1
export LP_NUM_THREADS=${LP_NUM_THREADS:-2}

case "${1:-}" in
    ''|--tests-only) ;;
    *) printf 'Usage: sh build.sh [--tests-only]\n' >&2; exit 2 ;;
esac

run_check() {
    check_name=$1
    shift
    if timeout 60s "$@" > "artifacts/$check_name.log" 2>&1; then
        :
    else
        cat "artifacts/$check_name.log" >&2
        return 1
    fi
    if grep -E 'SCRIPT ERROR:|Parse Error:|^ERROR:|ObjectDB instances leaked' "artifacts/$check_name.log"; then
        return 1
    fi
    printf 'PASS %s\n' "$check_name"
}

run_check import "$godot_bin" --headless --path "$app_dir" --editor --import
run_check self-test "$godot_bin" --headless --path "$app_dir" -- --self-test "$app_dir/artifacts/self-test.json"
test -s artifacts/self-test.json
# A fast end-to-end acceptance smoke (full-loop win on several seeds) within the
# 60s per-check budget. Run the full 20-seed sweep manually with:
#   godot --headless --path app --script res://e2e_playthrough.gd -- --seeds 20
run_check e2e "$godot_bin" --headless --path "$app_dir" --script res://e2e_playthrough.gd -- --seeds 6 --out "$app_dir/artifacts/e2e.json"
test -s artifacts/e2e.json
# Exercise the normal shutdown path so AudioServer can release queued streams.
run_check smoke "$godot_bin" --headless --path "$app_dir" -- --town --benchmark 0.2 "$app_dir/artifacts/smoke-benchmark.json"

# NOTE: render_regressions.gd and shader_verification.gd are retired from the
# default build. They exercise the prototype rendering chain
# (reference_world.gd / visual_world.gd) and the old single-enemy simulation
# schema (sim.enemy_hp), both of which the V1 core replaced with world_view.gd
# and a multi-enemy simulation. Rendering of the V1 core is covered by the
# host-scene checks in tests.gd (world_view_built_for_floor,
# hud_outside_low_resolution_world). The legacy scripts remain in the tree for
# reference until the reference_world chain is removed.

if [ "${1:-}" != --tests-only ]; then
    if [ -z "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then
        printf 'Tests passed. A display is required to render the screenshot; use --tests-only on a headless machine.\n' >&2
        exit 2
    fi
    run_check screenshot "$godot_bin" --path "$app_dir" --rendering-method gl_compatibility --audio-driver Dummy -- --seed 42 --screenshot "$app_dir/artifacts/prototype.png"
    test -s artifacts/prototype.png
fi
printf 'BUILD PASS\n'
