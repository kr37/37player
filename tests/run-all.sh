#!/bin/bash
# Runs tests, each against fresh shared libraries, and prints one line each.
#   CHROME=/usr/bin/google-chrome ./run-all.sh          (the full run: over an hour; ask kr37 first)
#   ./run-all.sh --quick                                 (the quick set, about 15 minutes)
#   ./run-all.sh --topic sync                            (one topic's batch; several: --topic sync,playback)
#   ./run-all.sh miss play stoplock                      (just these)
# Which tests there are, each one's topic and the quick set: topics.txt.
cd "$(dirname "$0")"

# The list from topics.txt: name, topic, marks; comments and "apart" left out.
listed() { grep -v -E '^\s*(#|$)' topics.txt | awk '$3 != "apart" && $4 != "apart"'; }
case "$1" in
  --quick) TESTS=$(listed | awk '$3 == "quick" || $4 == "quick" {print $1}') ;;
  --topic)
    [ -n "$2" ] || { echo "usage: $0 --topic <topic>[,<topic>…]"; exit 2; }
    TESTS=$(listed | awk -v want=",$2," 'index(want, "," $2 ",") {print $1}')
    [ -n "$TESTS" ] || { echo "no tests for topic \"$2\" in topics.txt"; exit 2; } ;;
  --*) echo "usage: $0 [--quick | --topic <topic>[,<topic>…] | test …]"; exit 2 ;;
  "") TESTS=$(listed | awk '{print $1}') ;;
  *) TESTS="$*" ;;
esac
# A test file topics.txt doesn't name would be left out of every run unseen.
for f in *.js; do
  n=${f%.js}
  case " debug-hooks fake-google fake-shell quiet " in *" $n "*) continue;; esac
  grep -q -E "^$n\s" topics.txt || echo "! $n.js isn't in topics.txt, so no run has it"
done

[ -f www/ten.mp3 ] || ./make-fixtures.sh || exit 1
mkdir -p shots syncdata
python3 make-debug-copy.py || exit 1
rm -f www/libraries/starter.mp3 # only starter.js serves the starter track; other tests' new libraries start without it
SYNC37_DATA_DIR="$PWD/syncdata" php -S 127.0.0.1:8870 -t .. > php.log 2>&1 &
PHP=$!
(cd www && exec python3 -m http.server 8861 > ../http.log 2>&1) &
HTTP=$!
trap "kill $PHP $HTTP 2>/dev/null" EXIT
sleep 1.5
# The merge engine's tests, in plain Node: a few seconds, so every run has them.
(cd engine && python3 extract-engine.py > /dev/null && for t in filled-test rev-test part-test part2 keepers-test hist-test brake-test doc-test; do printf "%-10s " "$t"; node $t.js | tail -1; done)
# In Chrome, a navigation that waits for the network to go quiet doesn't wait
# on a paused player's audio request, which Chrome may leave open for good
# (quiet.js). The other engines have their adapter (run-engines.sh).
[ -n "$ENGINE" ] || export NODE_OPTIONS="--require $PWD/quiet.js${NODE_OPTIONS:+ $NODE_OPTIONS}"
START=$SECONDS
for t in $TESTS; do
  printf "%-10s " "$t"
  case " $SKIP " in *" $t "*) echo "skipped (not for this browser: topics.txt)"; continue;; esac
  T0=$SECONDS
  timeout 600 node $t.js "$(./new-library.sh)" "$(./new-library.sh)" > "shots/$t.out" 2>&1
  r=$(grep -E "ALL OK|FAILED" "shots/$t.out" | tail -1)
  echo "${r:-no result (see tests/shots/$t.out)}  ($((SECONDS - T0)) s)"
done
echo "($(( (SECONDS - START) / 60 )) min $(( (SECONDS - START) % 60 )) s)"
