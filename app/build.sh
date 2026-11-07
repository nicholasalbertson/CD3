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
    if grep -E 'SCRIPT ERROR:|Parse Error:|^ERROR:' "artifacts/$check_name.log"; then
        return 1
    fi
    printf 'PASS %s\n' "$check_name"
}

run_check import "$godot_bin" --headless --path "$app_dir" --editor --import
run_check self-test "$godot_bin" --headless --path "$app_dir" -- --self-test "$app_dir/artifacts/self-test.json"
test -s artifacts/self-test.json
run_check render-regressions "$godot_bin" --headless --path "$app_dir" --script res://render_regressions.gd
run_check smoke "$godot_bin" --headless --path "$app_dir" --quit-after 10

if [ "${1:-}" != --tests-only ]; then
    if [ -z "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then
        printf 'Tests passed. A display is required to render the screenshot; use --tests-only on a headless machine.\n' >&2
        exit 2
    fi
    run_check screenshot "$godot_bin" --path "$app_dir" --rendering-method gl_compatibility --audio-driver Dummy -- --seed 42 --screenshot "$app_dir/artifacts/prototype.png"
    test -s artifacts/prototype.png
    run_check shader-verification "$godot_bin" --path "$app_dir" --resolution 640x480 --rendering-method gl_compatibility --audio-driver Dummy --script res://shader_verification.gd
fi
printf 'BUILD PASS\n'
