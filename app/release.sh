#!/bin/sh
# Export the Web and Linux builds and write dist/MANIFEST.json (version, commit,
# engine, sha256 of every file). Needs the Godot 4.7.2 export templates installed
# (web_nothreads_release.zip and linux_release.x86_64). Private builds only: the
# bundled art is not licensed for distribution.
set -eu
app_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
repo_dir=$(dirname "$app_dir")
godot_bin=$(sh "$app_dir/engine-path.sh")
all_platforms=0
case "${1:-}" in
  '') ;;
  --all-platforms) all_platforms=1 ;;
  *) printf 'Usage: release.sh [--all-platforms]\n' >&2; exit 2 ;;
esac
dist="$repo_dir/dist"
rm -rf "$dist"
mkdir -p "$dist/web" "$dist/linux"
cd "$app_dir"
"$godot_bin" --headless --path "$app_dir" --export-release Web "$dist/web/index.html" > "$dist/export-web.log" 2>&1
"$godot_bin" --headless --path "$app_dir" --export-release Linux "$dist/linux/cd3.x86_64" > "$dist/export-linux.log" 2>&1
test -s "$dist/web/index.wasm"
test -s "$dist/web/index.pck"
test -x "$dist/linux/cd3.x86_64"
if [ "$all_platforms" -eq 1 ]; then
    mkdir -p "$dist/windows" "$dist/macos"
    "$godot_bin" --headless --path "$app_dir" --export-release Windows "$dist/windows/cd3.exe" > "$dist/export-windows.log" 2>&1
    "$godot_bin" --headless --path "$app_dir" --export-release macOS "$dist/macos/cd3.zip" > "$dist/export-macos.log" 2>&1
    test -s "$dist/windows/cd3.exe"
    test -s "$dist/macos/cd3.zip"
fi
# Static hosts may serve these with Content-Encoding: gzip. Original files stay
# available; sidecars reduce transfer, not the uncompressed engine's memory use.
find "$dist/web" -type f \( -name '*.wasm' -o -name '*.pck' -o -name '*.js' \) -exec gzip -9 -n -k {} \;
version=$(sed -n 's/^const VERSION := "\(.*\)"/\1/p' main.gd)
commit=$(git -C "$repo_dir" rev-parse HEAD 2>/dev/null || printf unknown)
dirty=$(git -C "$repo_dir" status --porcelain -- app ':!app/artifacts' ':!*.import' 2>/dev/null | grep -c . || true)
engine=$("$godot_bin" --version 2>/dev/null | head -1)
{
    printf '{\n  "version": "%s",\n  "commit": "%s",\n  "uncommitted_source_files": %s,\n  "engine": "%s",\n' "$version" "$commit" "$dirty" "$engine"
    printf '  "built_utc": "%s",\n  "host": "%s",\n  "files": {\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$(uname -sm)"
    first=1
    for f in $(cd "$dist" && find web linux windows macos -type f 2>/dev/null | sort); do
        sum=$(sha256sum "$dist/$f" | cut -d' ' -f1)
        size=$(wc -c < "$dist/$f" | tr -d ' ')
        [ $first -eq 1 ] || printf ',\n'
        first=0
        printf '    "%s": {"sha256": "%s", "bytes": %s}' "$f" "$sum" "$size"
    done
    printf '\n  }\n}\n'
} > "$dist/MANIFEST.json"
printf 'RELEASE %s %s -> %s\n' "$version" "$commit" "$dist"
