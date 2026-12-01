#!/bin/sh
# Cloudflare Pages build for Ashlantern.
#   Build command:     sh tools/cloudflare/build.sh
#   Output directory:  web-dist
# No Godot export runs here: web-dist/ is the committed export. Pages refuses
# any file over 25 MiB, so index.wasm ships gzipped and wasm-gz-shim.js unzips
# it in the browser. Safe to run on a fresh export every time.
set -eu
cd "$(dirname "$0")/../../web-dist"
if [ -f index.wasm ]; then
  gzip -9 -n -c index.wasm > index.wasm.gz
  rm index.wasm
fi
cp ../tools/cloudflare/wasm-gz-shim.js wasm-gz-shim.js
cp ../tools/cloudflare/_headers _headers
if ! grep -q 'wasm-gz-shim.js' index.html; then
  sed -i 's#<head>#<head>\n<script src="wasm-gz-shim.js"></script>#' index.html
fi
ls -la
