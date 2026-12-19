#!/bin/sh
# Run one automated plan in headless Chrome (GPU via ANGLE/Metal), wait for the page to report done, then quit.
# Usage: tools/headless.sh <plan> [port] [extra-query]
#   MODE=window   -> visible window with normal vsync (real presentation)
#   MODE=uncapped -> visible window, vsync and frame-rate limit off
MODE=${MODE:-headless}
PLAN=${1:-all}; PORT=${2:-4371}; EXTRA=${3:-}
OUT=$(cd "$(dirname "$0")/../../../../outputs/koyoi-2.0-frontend/layer-proto" && pwd)
PROFILE=$(mktemp -d /tmp/layer-proto-chrome.XXXXXX)
rm -f "$OUT/raw/done-$PLAN.json"
LOGNAME_=$PLAN-$MODE
case $MODE in
  headless) FLAGS="--headless=new --disable-gpu-vsync --disable-frame-rate-limit";;
  window) FLAGS="";;
  uncapped) FLAGS="--disable-gpu-vsync --disable-frame-rate-limit";;
esac
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" $FLAGS --no-first-run --no-default-browser-check \
  --user-data-dir="$PROFILE" --window-size=1600,1000 --window-position=0,0 --force-device-scale-factor=1 \
  --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling \
  --use-angle=metal --enable-gpu --ignore-gpu-blocklist \
  --enable-logging=stderr --v=0 \
  "http://127.0.0.1:$PORT/layer-proto/index.html?auto=$PLAN$EXTRA" > "$OUT/raw/chrome-$LOGNAME_.log" 2>&1 &
PID=$!
i=0
while [ ! -f "$OUT/raw/done-$PLAN.json" ] && [ $i -lt 360 ]; do sleep 1; i=$((i+1)); done
kill $PID 2>/dev/null; sleep 1; kill -9 $PID 2>/dev/null
rm -rf "$PROFILE"
echo "plan $PLAN finished after ${i}s"
grep -i -E "CONSOLE|error|warn" "$OUT/raw/chrome-$LOGNAME_.log" | grep -v -i -E "dbus|crashpad|DEPRECATED_ENDPOINT|google_apis|registration|gcm|sandbox|fontconfig" | head -30
