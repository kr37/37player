#!/bin/bash
# joinprobe.js, a number of times (3 unless said), each in a fresh library:
# how often Chrome ends the page just after a join. Needs what run.sh needs.
#   CHROME=/usr/bin/google-chrome ./joinprobe.sh 5
cd "$(dirname "$0")"
WORK="$(mktemp -d)"; mkdir -p "$WORK/syncdata"
newcode(){ local name="m$(date +%s%N | tail -c 7)"; SYNC37_DATA_DIR="$WORK/syncdata" php ../../sync.php create "$name" "Measure" "measure passphrase number $name" > /dev/null && echo "$name measure passphrase number $name"; }
python3 build.py "$WORK" $STORE > /dev/null || exit 1
SYNC37_DATA_DIR="$WORK/syncdata" php -S 127.0.0.1:8871 -t ../.. > "$WORK/php.log" 2>&1 &
PHP=$!
(cd "$WORK/www" && exec python3 -m http.server 8862 > "$WORK/http.log" 2>&1) &
HTTP=$!
trap 'kill $PHP $HTTP 2>/dev/null; rm -rf "$WORK"' EXIT
sleep 1
for i in $(seq 1 "${1:-3}"); do
  node joinprobe.js "$(newcode)" 2> "$WORK/chrome.log"
  grep -h 'bad Mojo message\|bad IPC message' "$WORK/chrome.log" | sed 's/^\[[^]]*\] /   Chrome: /' | head -2
done
