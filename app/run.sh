#!/bin/sh
cd "$(dirname "$0")" || exit 1
export XDG_DATA_HOME="$PWD/.runtime/data"
export XDG_CONFIG_HOME="$PWD/.runtime/config"
export XDG_CACHE_HOME="$PWD/.runtime/cache"
export LP_NUM_THREADS=${LP_NUM_THREADS:-2}
godot_bin=$(sh ./engine-path.sh) || exit 1
exec "$godot_bin" --path "$PWD" "$@"
