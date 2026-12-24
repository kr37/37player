#!/bin/bash
# The Wi-Fi share's audit (desktop/AUDIT-wifi-share.md, F1): which reads of a
# big stored recording this Mac's WebKit refuses. A copy of the page in a
# plain WebKit window receives a made-up file of each size in 16 MB pieces,
# stores it as a recording and reads it back, whole and 32 MB at a time,
# three times a size. Since 2.13.005 the page reads on in slices where one
# read is refused, so every size should say "stored" and "all … bytes"
# though the raw reads beside them are still refused. About 2 minutes. Needs a Mac with Xcode's Swift, node
# and python3; nothing is written in the repo, and what the window stored
# is removed at the end.
#   ./run.sh                  (sizes in MB: 48 96 100 104 112 120 131.6)
#   ./run.sh 100 102 104
cd "$(dirname "$0")"
WORK="$(mktemp -d)"; PORT=8866; TOTAL=138002852
SIZES="${*:-48 96 100 104 112 120 131.6}"
python3 build.py "$WORK" || exit 1
head -c $TOTAL /dev/urandom > "$WORK/www/big.bin"
swiftc -O -o "$WORK/p37wkbig" window.swift || exit 1
node server.js "$WORK" $PORT & SERVER=$!
trap 'kill $SERVER $WINDOW 2>/dev/null; wait 2>/dev/null; rm -rf "$WORK" "$HOME/Library/WebKit/p37wkbig" "$HOME/Library/Caches/p37wkbig"' EXIT
sleep 1
"$WORK/p37wkbig" "http://localhost:$PORT/37-player.html#sizes=$(echo $SIZES | tr ' ' ',')&total=$TOTAL" 600 & WINDOW=$!
for i in $(seq 1 300); do grep -q '"done":true' "$WORK/report.log" 2>/dev/null && break; kill -0 $WINDOW 2>/dev/null || break; sleep 2; done
node -e '
const rows = require("fs").readFileSync(process.argv[1], "utf8").trim().split("\n").map(l=> JSON.parse(l));
for(const o of rows){
  if(o.engine) console.log("page " + o.page + " in " + o.engine + (o.webkit ? "" : "  (NOT taken as WebKit)"));
  if(o.mb && o.rep != null){
    console.log(o.mb.padStart(6) + " MB, run " + (o.rep + 1) + ": " + (o.threw || o.stored));
    for(const k of ["pieces", "back"]) if(o[k]) console.log("        " + (k === "pieces" ? "put together from its pieces: " : "stored and read back:         ") + Object.entries(o[k]).map(([a, b])=> a + " " + b).join("; "));
    if(o.check) console.log("        the check the page itself makes after storing: " + o.check + "; holding " + o.same);
  }
}
if(!rows.some(o=> o.done)) console.log("(it stopped before it had finished; the last step reached: " + JSON.stringify(rows.filter(o=> o.step).pop() || null).slice(0, 200) + ")");
' "$WORK/report.log"
