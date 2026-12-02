#!/bin/bash
# The timing audit's measurements (desktop/AUDIT-timing.md), all of them:
# about 25 minutes. Needs what the tests need (../README.md: npm install in
# tests/, PHP, Python 3, Chrome). Nothing is written in the repo: the
# measuring copy and the test shared libraries go in a temporary folder.
#   CHROME=/usr/bin/google-chrome ./run.sh
# Run it again after a fix to see what changed. The numbers are this
# computer's, in Chrome; "x4" is Chrome slowing the page's processor fourfold,
# a rough stand-in for a slow device, not a model of an iPad or an old Mac.
cd "$(dirname "$0")"
WORK="$(mktemp -d)"; mkdir -p "$WORK/syncdata"
newcode(){ local name="m$(date +%s%N | tail -c 7)"; SYNC37_DATA_DIR="$WORK/syncdata" php ../../sync.php create "$name" "Measure" "measure passphrase number $name" > /dev/null && echo "$name measure passphrase number $name"; }
python3 build.py "$WORK" || exit 1
SYNC37_DATA_DIR="$WORK/syncdata" php -S 127.0.0.1:8871 -t ../.. > "$WORK/php.log" 2>&1 &
PHP=$!
(cd "$WORK/www" && exec python3 -m http.server 8862 > "$WORK/http.log" 2>&1) &
HTTP=$!
trap 'kill $PHP $HTTP 2>/dev/null; rm -rf "$WORK"' EXIT
sleep 1
echo "#### 1. Not in a shared library (the library in IndexedDB)"
node idle.js
echo; echo "#### 2. In a shared library (the library in IndexedDB)"
node joined.js "$(newcode)"
echo; echo "#### 3. In a shared library (the library kept as files)"
python3 build.py "$WORK" opfs > /dev/null
IDLE=130 node joined.js "$(newcode)"
