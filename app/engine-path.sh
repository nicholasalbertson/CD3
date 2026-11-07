#!/bin/sh
# GODOT_BIN takes precedence; otherwise prefer the known local Godot installation.
if [ -n "${GODOT_BIN:-}" ]; then
    printf '%s\n' "$GODOT_BIN"
elif [ -x /config/Applications/Godot/Godot_v4.7.2-stable_linux.arm64 ]; then
    printf '%s\n' /config/Applications/Godot/Godot_v4.7.2-stable_linux.arm64
elif command -v godot4 >/dev/null 2>&1; then
    command -v godot4
elif command -v godot >/dev/null 2>&1; then
    command -v godot
else
    printf 'Install Godot 4.7.2 or set GODOT_BIN to its executable.\n' >&2
    exit 1
fi
