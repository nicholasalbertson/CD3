#!/bin/sh
# Cloudflare Pages build for Ashlantern web-psx (three.js).
#   Build command:     sh tools/cloudflare/build.sh
#   Output directory:  web-psx
#
# The older Godot export in web-dist/ is kept in-repo for comparison only.
# Do not publish web-dist: it is large and is not the shipping web path.
set -eu
cd "$(dirname "$0")/../.."

# Optional CC BY music (credited in-game). Failure is fine — game has original beds.
mkdir -p web-psx/assets/music
curl -fsSL --max-time 60 \
  -o web-psx/assets/music/local_forecast_elevator.mp3 \
  'https://incompetech.com/music/royalty-free/mp3-royaltyfree/Local%20Forecast%20-%20Elevator.mp3' \
  || rm -f web-psx/assets/music/local_forecast_elevator.mp3

# Cache headers for static assets on Pages.
cp tools/cloudflare/web-psx-headers web-psx/_headers

ls -la web-psx
echo "Publish directory: web-psx"
