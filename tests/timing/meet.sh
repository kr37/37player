#!/bin/bash
# The Wi-Fi share's audit, the idle measurement (desktop/AUDIT-wifi-share.md,
# Part 2): about an hour. Needs what run.sh needs; nothing is written in
# the repo. FROZEN=1 runs meet-frozen.js instead (5 minutes): two connected
# pages, one frozen in the middle of a transfer.
#   CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" ./meet.sh
cd "$(dirname "$0")"
WORK="$(mktemp -d)"; mkdir -p "$WORK/syncdata"
newcode(){ local name="m$(date +%s)$RANDOM"; SYNC37_DATA_DIR="$WORK/syncdata" php ../../sync.php create "$name" "Measure" "measure passphrase number $name" > /dev/null && echo "$name measure passphrase number $name"; }
python3 build.py "$WORK" || exit 1
# (Ports of its own, so it can run beside run.sh or the tests' servers.)
export SYNC_URL="http://127.0.0.1:8873/sync.php" PAGE_URL="http://localhost:8863/37-player.html"
SYNC37_DATA_DIR="$WORK/syncdata" php -S 127.0.0.1:8873 -t ../.. > "$WORK/php.log" 2>&1 &
PHP=$!
(cd "$WORK/www" && exec python3 -m http.server 8863 > "$WORK/http.log" 2>&1) &
HTTP=$!
trap 'kill $PHP $HTTP 2>/dev/null; rm -rf "$WORK"' EXIT
sleep 1
if [ -n "$FROZEN" ]; then node meet-frozen.js "$(newcode)"; exit; fi
echo "#### The switch off, on, and on with another device in (2,800 tracks)"
node meet.js "$(newcode)"
echo; echo "#### The same, and connected and idle (a small library: the connection's own cost)"
N=200 CONNECT=1 node meet.js "$(newcode)"
