#!/usr/bin/env bash
# Build a private static preview ZIP from web-psx/ (ticket 6.02 / D1 artifact).
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-$ROOT/artifacts/ashlantern-preview.zip}"
mkdir -p "$(dirname "$OUT")"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/web-psx"
cp -a "$ROOT/web-psx/." "$TMP/web-psx/"
rm -rf "$TMP/web-psx/test"
# Keep license ledger; drop other markdown from runtime package.
find "$TMP/web-psx" -name '*.md' ! -name 'LICENSE_LEDGER.md' -delete
(
  cd "$TMP"
  find web-psx -type f | sort | while read -r f; do
    printf '%s  %s\n' "$(sha256sum "$f" | awk '{print $1}')" "$f"
  done > SHA256SUMS
  echo "build $(git -C "$ROOT" rev-parse HEAD 2>/dev/null || echo unknown)" > BUILD.txt
  zip -qr "$OUT" web-psx SHA256SUMS BUILD.txt
)
echo "Wrote $OUT"
wc -c "$OUT"
