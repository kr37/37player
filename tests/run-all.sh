#!/bin/bash
# Runs every test, each against a fresh shared library, and prints a summary.
#   CHROME=/usr/bin/google-chrome ./run-all.sh          (all of them; over an hour)
#   ./run-all.sh miss play stoplock                      (just these)
cd "$(dirname "$0")"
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
(cd engine && python3 extract-engine.py > /dev/null && for t in filled-test rev-test part-test part2 keepers-test hist-test brake-test doc-test; do printf "%-10s " "$t"; node $t.js | tail -1; done)
TESTS=${@:-e2e convresume checkwave m4apieces morepieces convpieces fold rev part dup ipad miss miss2 play bridge3 silclock stoplock ph pausesync noloop awk2 pk2 crash retry2 wav long stop af big413 twowin conv conv2 conv3 conv4 conv5 conv6 convbroken convbytes zipwebkit libs welcome setup share choose drive moved emptyshared webkitstore damaged starter openwith openshell exportfile allsettings table folderpl samename dropfolder plmiss stopimport quota full notloaded interrupted dlcrash pieces piecesup reconcile diskblob bigfile rejoin copied leave dialogq desktoplibs inplace switchplaying silencemp3 libdel bkkeep filestore readnames extfix typedpath carry missreplace convask convkeep folderlib desktop place phonecols manualbk logs bkcheck split splitter dbl hist rollback undohist undofiles changes bringback undo delplaying deltidy switchsend swfallback p37 restore copylib playloud levelwatch hookin edtree splreplay mp3crc feedback sharedlogs id3read savefast analyzebar pldetails volume lazyconv shellupd denied stuckpause wakeplay wrapalbum shellzoom leaveunsent fileshttp firstplay clocklead helpabout tagdisk watchlog piecesdisk desktopmem nextready samefile names sizecheck editdel missdel notmod slowroute closeseen saveslow convstall startwatch silenceshell appendtwice netlimits pageprogress shellupdprog soundinterrupt playablehere playaddr endwatch libpreviewcalm browsefill thumbs redrawgate keepplace importlog mp3turnup mp3turnshell latestgone relink receivepace presslog hiddenwave previewwait fpkept rvopen undosync brake wentback sendyield libmerge lockguard pageerrorlog restoreview startwaits pickerhold readagain opbar presscoming chooseorder artnothere chkart stuckstart printapp retagplaying earlyend watchdog absentrace stopbk bkmanual bklog waveforms swipeback retagsame failline outlimits sleptwatch playread rounddead printopts scanevents nativerate idleimport startjobs bigsize webkitbig housekeeping bglog twolog board railhide phonetab mainmenu rowmenu cleanrow tabletouch fmtpage chksteps moveempty movetrash putbackgone choosefiles placefetch copymissing moreformats byteshttp saveout busy}
for t in $TESTS; do
  printf "%-10s " "$t"
  case " $SKIP " in *" $t "*) echo "skipped (Chrome only)"; continue;; esac
  timeout 600 node $t.js "$(./new-library.sh)" "$(./new-library.sh)" > "shots/$t.out" 2>&1
  r=$(grep -E "ALL OK|FAILED" "shots/$t.out" | tail -1)
  echo "${r:-no result (see tests/shots/$t.out)}"
done
