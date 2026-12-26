# Testing and diagnostics

How 37 Player is tested, and how a problem on someone's device reaches us:
the test copy and its servers, the tests by area, the runs in WebKit and
Firefox, the playback and background logs, the watches that write into them, Send
feedback and the reports repository, and what has been tried on real
devices. As of 2.8.011 (30 Nov 2026). The words in brackets say where the
full entry is: a file in docs/history/ and the version or date to search
for; "as-of" is docs/history/as-of-2026-11-30.md, which has what NOTES.md
said about testing until this file was written.

## What this touches

A change here can reach these; read the other file's part first.

- **Every area:** each topic file ends with its own Tests part, the tests
  to run for a change there. This file has how they run and what they
  share, and places the few tests no other file names (below, Tests).
- **The page** (37-player.html): the test copy is built by putting
  `tests/debug-hooks.js` in front of `(async function init(){`, and one
  line into `function sharedTransfersOutstanding(){`
  (`make-debug-copy.py`). Renaming either, or a function a hook names,
  makes the test copy fail to load: fix the hook in the same commit. The
  page also reads a few switches only tests set (`__playableCheckMs`,
  `__p37WebKit`, `__noAutoConverter`, `__startJobsMs`,
  `__housekeepingMs`, `__housekeepingWaitMs`). In the test copy a
  track is the starter prayer only by its id, not by its file's name
  (`libraryIsJustStarter` wrapped in debug-hooks.js, which names the
  switch that undoes it): many
  tests import that file as their one track and then join, and a join
  takes a starter-only library away first (2.12.018).
- **The desktop app** (desktop-app.md): the page's side of the shell is
  tested against a stand-in (`tests/fake-shell.js`). A new shell command,
  or a change in what one answers, needs the stand-in changed too, or the
  tests pass against a shell that no longer exists. The shell's watch
  writes into the playback log, and big files moved into the background
  log; a Mac crash is read with the build's
  symbols (desktop-app.md, "Reading a Mac crash").
- **Sync** (sync.md): the merge engine's tests run on the block between
  `SYNC-MERGE:BEGIN` and `SYNC-MERGE:END`, pulled out of the page by
  `tests/engine/extract-engine.py`, which also names the functions it
  exports: a merge function added or renamed goes into that list. The
  background log is the first thing to ask for about sync; devices' logs travel in the
  shared library (sync.php `op=log`, `op=logs`; a "logs" folder on Drive).
- **Google Drive** (google-drive.md): `tests/fake-google.js` stands in for
  Drive's API and Google's sign-in, and drive.js runs the real `token.php`
  against it. A Drive call the page starts making needs it there too.
- **Playback** (playback.md): the playback log's lines about playing, the
  lock screen and the sound engine are described there; the log itself is
  here.
- **Screens** (screens.md): Settings → About shows the background log.
  The playback log gets a line for a slow background redraw
  (`REDRAW_SLOW_MS`), a slow press (`pressTimed`: Play, Pause, Next,
  Previous and a row's buttons are wrapped), the status bar's jobs at an
  unexpected end (`endWatchNote`), and printing from a browser
  (`printDialogOpened`, 2.9.014); the background log, the start's timings
  ("started: the page ran …"). The feedback form is a dialog like any
  other.
- **Backups** (backups.md): a folder backup writes its own lines into the
  background log (`runFolderBackupHere`, 2.9.014; the playback log until
  2.9.052).
- **Every area that writes a line:** choose the log by what the line is
  about (playing and the page's own life, or work behind it) and tag it
  when it names anything in a library (`playLog(msg, LIBRARY_ID)`, or
  `libOfId(id)` for a track Playing may have from another library;
  `bgLog`); an untagged line goes to every shared library the device is
  in (`bgLogDevice`).
- **Platforms** (platforms.md): the engines workflow's WebKit is Linux's,
  playing through GStreamer, not Apple's. An iPad, a Mac's Safari, the Mac
  app and the Linux app are tried by hand.
- **feedback.php and the droplet:** feedback.php changes take effect only
  when kr37 deploys them, so the page must still work with the one there.
  Reports carry personal details: none of them come into this public
  repository (CLAUDE.md, "Feedback reports").
- **The notes:** `tests/notes.js` checks that every function a topic file
  names is still in the code. Renaming a function means changing the topic
  files that name it (grep `docs/notes/`).

## How it works now

### The test copy and its servers

- **Puppeteer, driving real Chrome or Chromium,** against a test copy of
  the page (`tests/www/37-player.html`), never the shipped file.
  `make-debug-copy.py` builds it: the hooks from `debug-hooks.js`, the
  switch `window.__fakeOut` (it overrides "is there anything to sync?"),
  converting carrying on 6 s after opening instead of a minute,
  `blank.html`, a page that runs nothing (opusgain), and `old.html`, the
  same page claiming version 1.0.000 with the guard off
  (`window.__p37WindowGuard = "off"`): a window from before the guard, for
  twowin. One window at a time is the real guard there, as in the app
  (2.11.018; "warn" from 2.11.015): a test whose second page must open its
  library too sets `window.__p37WindowGuard = "warn"` before it loads
  (copylib, copymissing, twolog, onewindow's own check), and that page
  counts in `__p37WouldStandAside` that it would have stood aside. Top-level
  functions aren't on `window`, so tests reach them through the hooks
  (`window.__dbg`, `__dbg3`, `__conv`, `__st` …).
- **What the hooks turn off,** so tests aren't interrupted by things they
  aren't about: the quiet converter download (`__noAutoConverter`), the
  Heads-up and the daily backup prompt (unless `__headsUpOn`), and the
  welcome's question, answered as "Try it out" (unless `__welcomeOn`).
  welcome.js and setup.js turn them back on. offering.js stands in for
  the apps, where an offering can't be read, with
  `window.__p37NoOfferingTake`, and gives the page its key, Drive and
  link address (`__p37DriveKey`, `__p37DriveApi`, `__p37OfferingBase`).
- **Storage:** `STORE=opfs` builds a test copy whose libraries are files in
  the browser's private file system; `STORE=desktop` runs the page as the
  desktop app against the stand-in shell. Tests that open IndexedDB
  themselves can't run either way. Most desktop tests bring the stand-in
  themselves (`evaluateOnNewDocument` with fake-shell.js), about 30 of them.
- **The stand-in shell** keeps its folders in the browser's private file
  system under `fake-shell/`, reads every file where it lies however small
  (`__diskBlobMin` = 0, so every place that needs a real Blob is found),
  and has a switch for each awkward case a test needs: a command that
  never answers (`__fakeHang`, startwatch), writes held (`__fakeWriteHold`,
  closeseen), what the watch reports (`__fakeWatch`, watchlog), a read-only
  folder (`__fakeReadOnly`, denied), a piece that lands twice
  (`__fakeLandTwice`, appendtwice), a file that can't be read, by command
  or by address (`__fakeReadFail`, unreadimport), the slower route
  (`__fakeSlowRoute`),
  Android's file server for bytes (`__fakeBytesHttp`, byteshttp.js),
  Android's Save to… (`__fakeSaveOut`: 'save', 'cancel' or 'fail'; what
  arrived in `__fakeSavedOut`; saveout.js), the Android app's busy
  notification (`__fakeBusy`; what was said in `__fakeBusySaid`; busy.js),
  a shell that reads offerings (`__fakeShellOffering` = {api, key}: it
  asks the test's fake Google with that key, and writes a recording's
  pieces to the folder; each read in `__fakeOfferingReads`;
  `__fakeOfferingHeld` answers as Google holding back; offering.js), a
  link that opens the app (`__fakeShellLinks`; `__fakeLink(url)` hands
  one over while it runs, sessionStorage `__fakeLinkAtStart` at a start).
- **Servers** (`serve.sh`, or `run-all.sh` itself): the page and the test
  audio on port 8861 (`python3 -m http.server` in tests/www); sync.php on
  8870 with its data in tests/syncdata (`SYNC37_DATA_DIR`). Each test gets
  fresh shared libraries from `new-library.sh` (sync.php's `create` from
  the command line). Tests with their own servers: restore (restore.php on
  8863), drive and offering (the fake Google on 8872, `fake-google.js`:
  Drive's files, uploads and sign-in; since 2.11.037 sharing a file by
  link on and off, and reads with the API key and no sign-in, which get
  only files shared by link, no parents or `appProperties`, and no
  `Content-Range` the page can read; with switches for Google's "slow
  down", a sharing call that fails and the key's reads failing; an
  appProperty set to null is taken away, as Drive does, 2.12.006), feedback (feedback.php on 8874, its mail
  caught by a stand-in sendmail).
- **The test audio** is made by `make-fixtures.sh` with ffmpeg (about
  1.3 GB in tests/www, not in git; nothing copyrighted is kept): sine
  tones whose volume changes (a steady tone has a flat waveform, which the
  tests would take for a stand-in), WAVs of every sample format, a 2-hour
  MP3, a small folder with two playlists, files no browser plays, and the
  converter in `www/ffmpeg/`. Only `fixtures/` (the starter track and a
  tone) is in git. With the converter there, the default setting converts
  imported WAVs: a test that needs one kept sets `when: 'untouched'`.
  On a Mac with Homebrew's ffmpeg the script uses ffmpeg's own Vorbis
  encoder, and one file can't be made (GSM: `moreformats` fails there on
  it); the converter comes from `scripts/get_ffmpeg.sh`'s release, or
  from a desk build's `desktop/dist/ffmpeg/`.
  [1.x · 24 Oct, "Full test run"; 2.13.015]
- **A wait for the network to go quiet doesn't wait on a paused player**
  (`tests/quiet.js`, loaded by run-all.sh in Chrome; 2.13.015). When a
  paused track is put back at a start, Chrome sometimes leaves one
  request for its blob open for good, though the audio element has the
  whole track; Puppeteer's `networkidle0` then never came, and the test
  stopped at its reload after 30 s (three tests in one full run on a
  MacBook; later firstplay seven times in ten). So once the page's load
  has come and only audio requests have been open for a second, the
  navigation counts as settled. Every other navigation ends as Puppeteer
  has it. A test run by hand: `node -r ./quiet.js x.js`.
- **A test says what its browser can't do.** Chrome on a Mac can share
  files (`navigator.share`), Chrome on GitHub's Linux can't: a test of
  "no file sharing here" takes it away itself (logs, bkcheck, saveout).
  A test that starts a server of its own takes a free port (latestgone):
  one left running by a test that stopped answers instead.

### Running them

- `CHROME=<Chrome or Chromium> LANG=C.UTF-8 ./run-all.sh name …` runs the
  named tests; `--topic sync` (or `sync,playback`) one topic's batch;
  `--quick` the quick set; with no names, the whole list (the full run). It builds
  the test copy, starts both servers, runs the merge engine's eight tests
  in plain Node (filled-test, rev-test, part-test, part2, keepers-test,
  hist-test, brake-test, doc-test), then each browser test with two new join codes as
  arguments and a limit of 10 minutes. One line per test: `ALL OK`, `N
  FAILED`, or no result (a crash), and how many seconds it took. Each
  test's output and screenshots go to `tests/shots/<name>.out`.
- **A UTF-8 locale** (`LANG=C.UTF-8`): tests with non-ASCII file names fail
  without it. [1.x · 24 Oct, "Full test run"]
- **Arguments:** every test gets two join codes, so a test that picks
  things by `process.argv` must not; morepieces and convpieces take `ONLY=`
  instead. [as-of]
- **The list is `tests/topics.txt`** (18 Dec 2026): every test, the topic
  it guards (one of docs/notes' topic files) and its marks: `quick`,
  `chrome` (with why) and `apart` (not run by run-all.sh: `notes`,
  `mp3gain`, `opusgain` and `convert-page`, which aren't tests of the app
  in a browser). run-all.sh reads it, in its order, and names any test file
  missing from it, so a new test can't drop out of every run unseen, as
  dlgfast, emptyplay, fullowned, libtrash, artshrink, iosnative and
  placeconv had (all passed alone on 18 Dec and went in). tests/README.md's
  table has every test, by topic.
- **Retired** (kr37's OK for each, from 18 Dec 2026), and why:
  - miss2: miss as it was in November, the new track made in an import's
    order; miss makes it that way now, and has every other check of it.
  - notmod: "not modified" twice, a change from elsewhere still arriving,
    then "not modified" again; earlyend checks all three (counting the
    requests) and more, and took its place in the quick set.
- **The quick set** (the tests marked `quick`): the main paths, one or a
  few per topic, about 15 minutes: run on every pull request to main
  (`.github/workflows/tests-quick.yml`, in Chrome and WebKit: Macs and
  iPads, the first two platforms, run WebKit; Firefox, a minor one, waits
  for the engines run before a merge; kr37 left the choice to the session,
  18 Dec 2026), and the
  thing to run in a session after a change that reaches several areas.
  The full run stays for before a release, asked of kr37 first.
- **Measuring, not testing** (`tests/timing/`, 1 Dec 2026): `run.sh` there
  measures what the page does left alone (timers fired, the main thread's
  time, requests) and how long its library-wide work takes, on a made-up
  library of 2,800 tracks, alone and in a shared library, in IndexedDB and
  as files. It passes or fails nothing; it's run again after a fix from
  desktop/AUDIT-timing.md to see what changed. About 25 minutes; nothing is
  written in the repo. Its section 2 (shared, in IndexedDB) stopped at the
  join when Chrome ended the page there, until 2.9.044. `joinprobe.sh`
  beside it counts how often over a number of tries, and `idbslice.js`
  shows Chrome's fault with no 37 Player code (platforms.md, "A slice of a
  blob read from IndexedDB"). [2.8 · 1 Dec, "The timing audit, done
  again"; 2.9 · 10 Dec, "Chrome ends the page after a join"; 2.9.044]
  `meet.sh` there (23 Dec) is the Wi-Fi share's: the page left idle with
  the switch off, on, with another device in, and connected (about an
  hour); `FROZEN=1 ./meet.sh` connects two pages and freezes one in the
  middle of a transfer (since 2.13.006 the request given up closes the
  connection); `PHONE=1 ./meet.sh` does it with an Android
  phone on USB, whose Chrome is sent from the screen (and ends with the
  phone locked). `wkbig/run.sh` (a Mac only) opens a plain window
  on the system's WebKit and shows which reads of a big stored recording
  it refuses, and that `blobReadThrough` gets through them (2.13.005;
  desktop/AUDIT-wifi-share.md). `bigread` is the same in the suite, with
  the refusal pretended.
- **One file, one name space:** every function in 37-player.html is in the
  same scope, so a new helper with an existing name silently replaces the
  old one. `names` fails if the page declares a top-level name twice
  (2.5.038: 2.5.037's new `sameBytes` had replaced the tag writers', and
  changed artwork stopped being written into M4A and FLAC files; found on
  `dev` before release, renamed `sameFileBytes`). Grep before adding one
  anyway (CLAUDE.md). [1.x · 1.4.123; 2.5 · 2.5.038]

### Phones and tablets, emulated

Touch screens are emulated (Chrome's touch emulation and an iPad user
agent; `"ontouchend" in document` is what the page counts). The app leaving
the screen is simulated by overriding `document.hidden` and sending
`visibilitychange`. This tests 37 Player's logic only: what a phone really
does off screen has to be tried on the phone, with the playback log.
[as-of, "Simulating the screen off"; 2.5 · 2.5.055]

### On a real phone or tablet

- **Android** (kr37's Pixel 6a, since 18 Dec 2026): desktop/android-run.sh
  builds the app and puts it on the phone by USB (desktop-app.md, Builds).
  The page is read and driven from the Mac through the web view's DevTools
  socket: `adb forward tcp:9333 localabstract:<socket>`, the socket being
  the newest `webview_devtools_remote_<n>` in `adb shell cat
  /proc/net/unix`, then Puppeteer's `connect({browserURL:
  "http://127.0.0.1:9333"})` (or chrome://inspect). The page's functions
  aren't on `window` there (the test hooks are only in tests/www's copy):
  press its buttons, read its logs from localStorage
  (`37player.backgroundLog`, `37player.playLog`), and call the shell with
  `window.__TAURI_INTERNALS__.invoke`. `adb logcat` shows the shell's
  plugin (tag `p37`) and what Android does to the app: "Background started
  FGS: Allowed" or "Disallowed" for the busy notification, "freezing <pid>
  com.player37.app" when it's frozen off screen. `adb exec-out screencap
  -p` takes a screenshot. A link is handed to the app with `adb shell am
  start -a android.intent.action.VIEW -d '<the link>' com.player37.app`
  (its own `player37://…`, or an https one; for an https link before the
  site's assetlinks.json is deployed, `adb shell pm
  set-app-links-user-selection --user cur --package com.player37.app true
  37player.com` allows it by hand, and `pm get-app-links
  com.player37.app` shows what Android verified).
- **A shared library on the phone without the droplet** (2.11.010's test):
  a sync server on the Mac, as tests/serve.sh starts one but on its own
  port and data folder, with `PHP_CLI_SERVER_WORKERS=6` (one PHP worker
  failed the phone's parallel uploads, "Failed to fetch"); a library made
  on it by `SYNC37_DATA_DIR=<folder> php sync.php create <name> "<title>"
  "<a passphrase>"`, which prints the join code; `adb reverse tcp:<port>
  tcp:<port>`, so the phone reaches it at 127.0.0.1; and Settings → Shared
  library → Join with a code, its Server address
  `http://127.0.0.1:<port>/sync.php` (a debug build may use plain http). A
  router script given to `php -S` can slow each upload (`sleep`), to make
  sending outlast the 70 s after which Android freezes an app off screen.
- **The iPad:** desktop/ios-run.sh; the playback log and device.json are
  read off it with `xcrun devicectl device copy from --domain-type
  appDataContainer --domain-identifier com.player37.app`. A link is
  handed to the app with `xcrun devicectl device process launch --device
  <id> --payload-url '<the link>' com.player37.app`. [shell · "A bare
  iOS test"]

### In WebKit and Firefox too

- **The adapter** (`tests/engines/adapter.js`): a Puppeteer-shaped wrapper
  over Playwright, as much of it as the tests use; `engines/hook.js` hands
  it out for `puppeteer-core` when `ENGINE` is set. So the same test files
  run in WebKit (Safari's engine) and Firefox:
  `./run-engines.sh webkit|firefox [tests]`; `chromium` runs them through
  the adapter in Chrome, to check the adapter itself.
- **On GitHub** (`.github/workflows/tests-engines.yml`, "Tests in WebKit
  and Firefox"): both engines when asked (Run workflow, with a list of
  tests or none), once a pull request is ready to merge; not on every
  push since 18 Dec 2026 (kr37: each push cancelled the run before, and a
  whole run hit its 2-hour limit). Since then each engine runs in five
  batches of topics, each a job of its own, side by side, about 20–30
  minutes each (sync and google-drive; import-and-files and platforms;
  screens and playback; libraries and desktop-app; backups,
  history-and-undo and testing); tests named by hand run as one job. Free on GitHub's
  standard Linux machines (a public repository). A sound device is made
  first (PulseAudio's null sink): without one, audio never left 0 s. The
  summary shows each test's line, and the log what each failing test said;
  output and screenshots are kept a week as an artifact.
- **What the adapter does for them:**
  - each test's context has a profile on disk
    (`launchPersistentContext`), not a private one: WebKit's private
    sessions can't keep a Blob in IndexedDB;
  - only http(s) is routed: in WebKit a route on everything also caught
    the page's own `blob:` addresses ("Blocked by Web Inspector");
  - DevTools commands the tests send (downloads, a folder for a file
    input) are done Playwright's way (`FakeCDP`); network throttling is
    skipped;
  - `"ontouchend"` is faked for a touch screen, so an emulated iPad gets
    the silent loop;
  - also `waitForFileChooser` (its cancel sends the input "cancel", as a
    browser's chooser does when backed out of), `setOfflineMode` (as
    `context.setOffline`), double clicks (`count: 2`), `mouse.wheel`,
    `emulate`, `goBack`, `emulateMediaType` and `emulateMediaFeatures`.
  [as-of, "In WebKit and Firefox too"; 2.5 · 2.5.055; 2.8 · 2.8.001]
- **Chrome only** (marked `chrome` in topics.txt, which run-engines.sh
  skips): ipad, phonecols and tabletouch, whose touch gestures only
  Chrome's emulation gives a desktop browser (the iPad itself is tried by
  hand); stopbk, bkmanual and bklog, the backup folder, which only Chrome
  and Edge offer (`showDirectoryPicker`); printopts, whose PDFs come from
  Chrome's own printing; webkitbig, which measures memory with Chrome's
  DevTools; rowmenu, whose mouse hover comes from a Blink setting;
  playablehere, which needs a kind the browser can't play (AIFF in Chrome).
  In Firefox, the desktop-app topic too: the apps run in WebKit or
  Chromium, never Firefox (run-engines.sh); and, marked `nofirefox`,
  importlog, pickerhold, missreplace and bkcheck: Playwright's file chooser
  there hands over a file the page takes as nothing chosen, while real
  Firefox imports fine (kr37, 18 Dec 2026). In WebKit, marked
  `nowebkit`, meet: two pages of Playwright's WebKit never connect to
  each other (ICE stays "new"), while Safari and the apps do.
- **Where engines really differ** (the tests allow it, and say so):
  WebKit's MP3 decoder keeps the encoder's ~25 ms delay (splitter); AAC
  pieces decoded at their edges differ by up to ~1.3% (m4apieces, 2%
  allowed outside Chrome); WebKit won't tell the adapter a Blob upload's
  size (e2e's "files still on their way" isn't measured there).
- **Where they stand** (18 Dec 2026, on PR #74, sorted one by one; the
  run of 28–30 Nov is in [2.6-2.7 · 28 Nov, "Released"]). About 30 failed
  in each engine. Fixed: the adapter (requests only watched, Back, media
  emulation, a chooser's cancel), tests out of date in every browser
  (board, putbackgone, choosefiles), tests allowing the engine's way
  (endwatch, keepplace, printapp, hiddenwave, scanevents, nativerate,
  noloop, presslog, drive's Escape), and one in the page (2.11.009: a
  folder import in the review's order; stopimport). Skipped: the Chrome-only
  ones (above), and in Firefox the desktop-app topic, since no app runs in
  Firefox. Left, in TODO.md:
  - **Fixed since:** readagain (2.11.011: a recording that failed left
    the player not paused in WebKit and Firefox); undofiles, absentrace
    and conv3 (2.11.012: WebKit stored a Blob read from a record, stored
    again, as that record's file, and a stored file without its name); pausesync (2.11.013: WebKit's
    media session set itself "playing" when the screen-off syncing loop
    started over a paused track); netlimits (2.11.014: in Firefox a body
    that stopped ended as an AbortError, not "given up").
  - **WebKit here:** Ubuntu's WebKitGTK (`gir1.2-webkit2-4.1`, with
    `xvfb` and Python 3.12's `gi`) opens a page under Xvfb when
    Playwright's browsers can't be downloaded; its persistent storage
    showed 2.11.012's fault, but its private storage can't hold a Blob at
    all. A few lines of Python (a WebView, a script injected after load,
    `window.__out` polled) were enough (2.11.012's entry).
  - **Not yet known:** stoplock and bridge3 in WebKit, now and then (19
    Dec: stoplock in run 50460353838, both in #75's quick set: a track
    starting off screen refused by the player, code 4. Each passed when
    run again, and on 2.11.010 in the same run, 50463871190; WebKitGTK
    here plays them on 2.11.010 and 2.11.013 alike);
    silenceshell in WebKit (each starved silence ends
    at about 5 s, the page's own too, through the stand-in shell); drive in
    Firefox (the sign-in round trip); now and then by timing, piecesup
    in WebKit.
  - **The whole run of 24 Dec 2026** (2.13.015, run 51601366862; the
    first since 20 Dec): ten tests failed, none by the page. The same
    tests on main beside it, and the chancy ones three times on each,
    sorted them: failing on main too (keepup, leaving, tablepath, busy in
    WebKit); by chance on both (dropoffer, mp3turnshell, startwaits);
    the adapter's gaps (meet, tablepath). Repaired that day (#83); left:
    silenceshell and drive, above.
  - **The whole run in batches** (19 Dec 2026, run 50436202640): 34
    minutes in all, each job 17–34 minutes. WebKit 225 passed, 10 skipped,
    12 not; Firefox 205 passed, 34 skipped, 9 not. starter and wrapalbum
    then failed in every browser, out of date since 2.11.007 and 2.11.008:
    brought up to date.

### Full runs

| When | Version | Tests | Result |
|---|---|---|---|
| 24 Oct 2026 | | all | all but ipad (fixed 29 Oct) |
| 29 Oct 2026 | | 74 | all pass |
| 7 Nov 2026 | 1.4.197 | 101, and 17 with `STORE=desktop` (1.4.200) | all pass |
| 12 Nov 2026 | 2.2.029 | 110 | all pass |
| 16 Nov 2026 | 2.5.027 | 131, and the engine's | 128; three were the tests' |
| 27 Nov 2026 | 2.7.025 | all | all pass after two tests were updated |
| 19 Dec 2026 | 2.11.019 | 257 | 255; busy and twolog fail on the page from before 2.11.015 too (TODO.md); readnames was out of date (fixed) |
| 20 Dec 2026 | 2.11.036 | 268 (260 and the engine's 8) | 266; share and pldetails were out of date since 2.11.021–022 (fixed), busy as on 19 Dec |
| 11 Dec 2026 | 2.9.054 | 228 (221 and the engine's 7) | 221; drive and reconcile were the tests' (fixed); brake, leaveunsent, missdel and clocklead fail on 2.9.051 too (TODO.md); bkmanual passes but isn't read |

A full run took 15 minutes in October; it takes over an hour now. What the
failures were each time is in the entries: setup.js still expecting a
warning gone since 2.3.002, reconcile.js the sync log's older words,
desktop.js waiting for the network to go quiet after a reload while a
restored track kept a paused load open (16 Nov); ipad.js's drags missing
while the playable check decoded its samples, and dlcrash.js's endless
download no longer read through `Response.blob()` (27 Nov). The run once
caught a real fault: 1.4.114's `concatBytes(parts)` had replaced the WAV
splitter's `concatBytes(a, b)`. [1.x · 24 Oct; 1.x · 23 Oct; 2.0-2.4 ·
2.0.000, 2.2.030; as-of, "Full run"; 2.6-2.7 · 2.7.025]

### The logs

- **Two logs per device** (2.9.052, kr37, 11 Dec 2026: "one device log
  rather than a per-library log"): each one per browser profile and
  address, across libraries, kept in localStorage between sessions (so after
  a crash it still shows what was happening just before), whether or not a
  library is joined. Both are built the same way (`deviceLog`,
  `deviceLogAdd`, `deviceLogSave`): a line is `{i, t, l, b}`, an id (the
  window's mark, `LOG_WINDOW`, and a count), when, the text as shown, and
  the library's ID for a line that concerns a library (it names a track, a
  file or a folder, or carries an error that may). Saved 0.3 s after the
  last line (`playLogFlush` saves both at once, for a line written just
  before something that may hold or end the page). **Two pages** don't
  wipe out each other's lines: a save reads what's stored, puts in this
  window's new or changed lines by id, sorts by time and writes that (found
  8 Dec, 2.9.014: each window had written its whole copy). With one window
  at a time the other is a window standing aside, which still writes its
  own few lines. Two saves in the same instant can still lose one's lines
  (each reads before the other has written): accepted, with no lock (kr37,
  23 Dec 2026), so twolog's two windows save in turn. The views, the
  exports and the counted line take in what's stored (`deviceLogFresh`;
  the storage event did until 2.11.018). A playback log
  kept as plain text (before 2.9.052) is still read, its lines first.
- **The playback log** (Settings → Playback, `playLog()`, `PLAY_LOG`, key
  `37player.playLog`): the last 400 lines. What playing did: the audio
  element's own events with the position; starts, silences, stops, the
  lock screen and the sound engine (playback.md lists them); "still
  playing" each minute while playing off screen (a gap means the page was
  stopped). And the page opening, closing and freezing: "37 Player opened
  (version)" and whether that start was a reload, came by Back or Forward,
  or was a tab the browser had discarded (`document.wasDiscarded`,
  2.9.014); the app leaving and returning to the screen; the browser
  freezing the page; "the page was left" on `pagehide`, saved at once, and
  a return from the back/forward cache (2.9.016). **A page on its way
  out logs no failure for the requests its leaving cuts off**
  (`pageGoing`: after `beforeunload` for 10 s, since "Leave site?" may
  refuse it, and from `pagehide` on; 2.12.022): not "sync failed",
  "check failed", "sending stopped", "receiving stopped" or "couldn't
  receive" in the background log, nor the desktop app's "Tauri's slower
  route" (`desktopIpcSwitched`). A new line for a request that fails
  should ask it too. Also the page's own errors; a
  slow press or redraw; the print dialog; the desktop app's watch; quitting
  during a save, Update now, the window restarting. A line naming a track
  carries the track's library (`playLog(msg, libOfId(id))`; another
  library's track on Playing is tagged with its own, 2.11.020, and an
  unexpected end names such a track on a line of its own).
- **The background log** (Settings → About, `bgLog()`, `BG_LOG`, key
  `37player.backgroundLog`): the last 1,000 lines, with the page's memory
  at the end of each where the browser tells it (Chrome). Everything behind
  playing: sync (each file sent or received, each save, errors), the start's
  own steps and timings ("starting: …", "started: the page ran …") and its
  jobs, housekeeping, imports and the file pickers, conversions,
  waveform and loudness scans, tidies, folder backups and backups by hand, saving held up and
  locks waited on, big files through the desktop app, checks for a newer
  page or app, feedback sent. `bgLog` tags the line with the open library;
  `bgLogDevice` is for a line naming nothing in a library ("still
  running", the start's timings, update checks, a request outside the
  shared library given up). "— 37 Player opened (version) —" is written
  there too, untagged, as the divider between sessions. "still running"
  every 10 minutes on every device (a line of housekeeping,
  `bgStillRunning`). Sync rounds with nothing new one after another share
  one line, counted ("checked: nothing new (version 1151), 40 times, the
  last at 11:00:12 PM", `sharedLogNothingNew`, 2.9.008), and so do failed
  rounds in a row with the same words ("sync failed: token.php
  unreachable, 12 times, …", 2.9.020; both through `bgLogCounted`); a new
  one starts after anything else (from any page), other words, or 10
  minutes without a count, and the plain "still running" isn't written
  while it's being counted. Until 2.9.052 this was the sync log, per
  library (`libScoped`) and only once joined, and the playback log held
  the background lines; a library's old sync log is removed when it opens
  (kr37: housekeeping, not a conversion), and the background log started
  fresh.
- **Getting a log off a device:** each log has **Copy all** and **Share…**
  (a dated .txt through the share sheet; **Save as a file** where
  `navigator.canShare({files})` says no). Both begin with a header in
  English (`logExportText`, `LOG_KINDS`): version, device, browser and
  whether installed, address, library and its size, the shared library
  and its settings, storage, a short guide to the lines, and links to
  37player.com and NOTES.md, so a helper, or an AI someone asks, can read
  it without the page. Lines oldest first, all of them; a line of another
  library than the open one names it in brackets (`logExportLines`,
  `logLibraryLabel`). File names
  `37player-<log>-<device>-<date>.txt` (`logFileName`). [1.x · 1.4.077]
- **Each device's logs in the shared library:** at most every half hour
  (`LOGS_EVERY_MS`, a line of housekeeping since 2.9.051; after a sync
  round before), not in the first two minutes after opening, a device
  puts its two logs there, replacing its last copy
  (`sharedSendLogs`): sync.php `op=log` (from sync.php 1.4.137) into
  `<library>/logs/`, pruned by cleanup after 90 days unsent; on Drive a
  "logs" folder, made the first time. Only that library's lines and the
  untagged ones go (`logExportText(kind, true)`): never another library's
  names in its shared library (kr37, 11 Dec 2026). Named
  `<device>-<hash>-play.txt` / `-background.txt` (`-sync.txt` from devices
  before 2.9.052, not listed once that device has sent a background log;
  `logFileStem`: the hash keeps apart two devices whose names differ only
  in letters a file name can't carry). Over 400 KB, the header and the
  newest lines go.
  [1.x · 1.4.136, "Other devices' logs"]

### What the watches write into the logs

Each was added after a report that said too little. They only log, unless
said otherwise. Which log each goes into is in "The logs", above: the page
holding up, opening or closing in the playback log; the start, saving,
locks, backups and files in the background log.

- **The page's own errors** (2.7.024): `window` `error` (script errors, not
  files that didn't load, not another origin's "Script error.") and
  `unhandledrejection`, as "page error (script|promise): …" with the line;
  each message at most once a minute and twenty in a session, so a fault
  that repeats can't push the rest out. [2.6-2.7 · 2.7.024]
- **An unexpected end, in a browser** (2.7.015): while on screen the page
  keeps a record in localStorage (`37player.onscreen.<window id>`,
  `endWatchNote`): when, the status bar's jobs and the track playing,
  written on the existing 5-second position timer (no timer of its own) and
  taken away when the page is hidden or closed. A record found at the next
  start is a page that ended in front of someone: said once, at once, in
  a dialog and the log (`endWatchSay`; another window's record waited
  15 s in case it was open and busy, until 2.11.018: one window at a
  time); on an iPad, that this usually means the
  system ended it for memory. [2.6-2.7 · 2.7.015]
- **The desktop app's watch** (shell 2.5.3 on): the shell counts the main
  thread held up over 2 s as a stall, keeps `running.json` while it runs,
  and notes when the page stops asking `p37_watch`. The page asks every
  20 s (`desktopWatchPoll`) and writes "didn't close normally last time"
  (with a Rust panic's message), "the app's window didn't respond for N s",
  "was closed … while its page wasn't answering", "the window's page
  stopped … the app reloaded it" and "the page didn't answer the app for
  N s". The page tells the shell when it may be put to sleep
  (`desktopMaySleep`, `desktopWatchTell`), so a hidden page playing nothing
  isn't taken for a freeze. Also logged: a file of 16 MB or more read whole
  into the page or written through the app (`bigMoveLog`).
  [2.5 · 2.5.035; 2.6-2.7 · 2.7.005, 2.7.006, 2.7.016, 2.7.025]
- **A start that waits** (`startWatchBegin`, `startStepIs`): every step of
  the start that waited on the shell or storage, by name; after 8 s a
  dialog says which ("37 Player is taking long to start"). Time with a
  question open for the person isn't counted. [2.6-2.7 · 2.7.004]
- **After the start** (`startJobsRun`, 2.9.046): one line when the start's
  jobs began, how long after the screen was drawn and why ("a press", or
  "20 s with no press"); a job that failed, by name; one still going past
  its wait, and when it ended. [2.9 · 2.9.046; screens.md, "Redraws"]
- **Housekeeping** (`housekeeping`, 2.9.051): a line that failed, by
  name ("housekeeping: … failed: …"); one still going past its wait, and
  when it ended. [screens.md, "Redraws"]
- **The notice board** (`boardLook`, 2.9.055): "the notice board wasn't
  told: <facts> (<who> waited for it)" when its 30 s safety net finds
  someone free who was never called, and "… wasn't told: playing started
  / stopped (… found it)" when a look is the first to see it; counted on
  one line (`bgLogCounted`). Each is a report missing in the code, to be
  found and fixed; kr37 (12 Dec 2026) will make the net rarer, then
  perhaps drop it, if the log stays clean. A second part that throws:
  "the notice board: <who> failed (…)". [screens.md, "Redraws"]
- **A save that runs long** (`saveSlowCheck`): at 30 s, what the running
  save is doing (`saveStep`) and, in the desktop app, the oldest call to
  the shell not yet answered (`desktopCallsUnderWay`); the top bar shows
  Still saving. Never given up. Its 30 s and 2 minutes are time awake
  (`awakeNow`: the clock less any gap over 2 minutes between its checks,
  which is sleep; the converter's 2 minutes of silence are counted the
  same way). [2.6-2.7 · 2.7.002; 2.9 · 2.9.022]
- **A lock waited on** (`lockWait`, every Web Lock that waits its turn):
  after a minute awake, "waiting 60 s so far for the lock “…” (held in this
  window for N s, what for; or held by another window or tab), for …",
  then "the lock “…” came after N s". The window's own holders are noted
  as they hold one (`lockHeld`, the skip-a-turn locks too). Nothing waits
  differently; what to do about a lock that shows up is decided from the
  lines. [2.9 · 2.9.022]
- **A slow press** (2.8.029; the timing audit's fix 3, finding 2.9: a
  browser had nothing like the shell's "didn't respond", so an iPad's
  report couldn't show Play taking 20 s). A press of Play, Pause, Next,
  Previous, a row (double-click) or a row's ▶ is timed from the event's own
  time to its taking effect (playing, paused, the next item queued, or a
  dialog), and logged only over a second (`pressTimed`, `pressTimingEnd`,
  `PRESS_SLOW_MS`): "a press of Next took 2.1 s (playing); 37 Player saw it
  1.6 s after the press, under way: …; under way now: …", with what was
  under way (`pageBusyWhat`: a save and its step, a sync round, a receiving
  pass, files moving, the status bar's jobs, a folder backup and how far
  it's got, the print dialog, playing). One not done in 30 s is logged so;
  a second press ends the first. It costs nothing until a press. The lock
  screen's buttons and keys aren't timed. [2.8 · 2.8.029]
  - **No busy watch since 2.9.035** (kr37, 8 Dec, with the audit's fix
    12). Fix 3 also had a 1 s timer, while on screen, that logged "the page
    was busy for N s" when it ran over a second late. Its job, numbers for
    fixes 9 and 10, was done; after that its lines were mostly a Mac window
    behind another app (macOS slowing its timers) or a phone dozing, and it
    was a clock running every second. The slow-press line shows what
    matters at a Center: "I pressed Play and nothing happened". [2.9 ·
    2.9.035]
- **A folder backup and printing** (2.9.014; kr62's MacBook, report
  2026-12-08-222218: six restarts in 45 minutes and "busy for 27.6 s,
  nothing named", with no way to tell a backup or the print dialog).
  `runFolderBackupHere` says "backup: looking through N tracks" on a
  window's first run or the first after a failure, saved at once
  (`playLogFlush`), so one that never ends shows; "done in N s: N files
  written (size), N removed, N of N tracks looked at" when that was said,
  something was written or it took over 5 s; "backup failed after N s"
  always; "backup paused" for a folder another copy owns. A run with
  nothing to do writes nothing. Printing from a browser
  (`printDialogOpened`, `printDialogEnded`): "print: the browser's print
  dialog opened for N playlists (N rows)", saved at once, since Chrome on
  Linux and Windows holds the whole page in print() until the dialog
  closes; then "the dialog closed after N s": when print() returns if it
  held the page, otherwise at the person's first press or key on the page
  (`printWhenBack`; Chrome on a Mac returns at once and sends afterprint
  with the dialog still open, which 2.9.025 logged as "0.0 s", report
  2026-12-09-232347-03e5ab). The desktop app's printing isn't logged.
  How WebKit prints a sheet in the Mac app can only be tried on a Mac:
  `tests/mac/printpdf.swift` (2.9.027). [2.9 · 2.9.014, 2.9.026]
- **What this device can play,** at each start (`logPlayableFormats`, and
  the samples tried by `checkPlayableHere`). [2.5 · 2.5.058]
- **The file pickers** (`pickFiles`, `pickLog`): "import: the picker for
  … opened" (or "picker:" for one that isn't Import's), then how many
  files were chosen, or nothing chosen, with ", taken as cancelled: …"
  when no answer came after the window had focus again. Counts only,
  never file names. [2.6-2.7 · 2.7.039; 2.8 · 2.8.015]
- **Why a recording isn't found on disk,** in the background log
  (`FolderLibraryStore.whyMissing`): a count per reason and two examples
  of each. [2.8 · 2.8.010]
- **Which track went through Web Audio, and why** ("(M4A, not an MP3)",
  "(an MP3 too big for a copy)"). [2.6-2.7 · 2.7.042]
- **Tracing for one fault, then out:** 2.7.018 logged every `play()` and
  `pause()` with its callers on phones and tablets while the lock screen's
  restarts were looked for; 2.7.024 took it out once the long iPad test
  passed, keeping only the guard's line (`playerStateNote()`).
  [2.6-2.7 · 2.7.018, 2.7.024]

### Send feedback

- **The form** (Help, under the topics, and Settings → About;
  `openFeedbackDialog`): a message, an optional reply address (remembered,
  `root.settings.feedbackReply`), a box for each of this device's logs
  (chosen when not empty), and the other devices' logs from the shared
  library (`sharedOtherLogs`), named with their age, none chosen, with
  Select all / Select none. What this device sent is listed under the form
  (the last 20, `FEEDBACK_SENT_KEY`). Shown on the website and in the
  desktop app (`feedbackAvailable`); a copy opened from a file has no
  feedback.php beside it. The desktop app sends to
  `https://pujaplayer.com/feedback.php` (`feedbackUrl`).
  [1.x · 1.4.136, 1.4.187; 1.x · 23 Oct, "Feedback and logs"]
- **feedback.php:** mails only `FEEDBACK_TO` (kr37), through the droplet's
  own Postfix, subject "37-Player: <first line>", logs attached, a reply
  address only as Reply-To; keeps a copy in `DATA_DIR/feedback/<when>-<id>/`;
  and files it in the private repository `kr37/37player-reports` as
  `reports/<when>-<id>/` when `DATA_DIR/feedback-github-token` exists.
  Same origin only, plus the desktop app's own origins (`tauri://localhost`,
  `https://tauri.localhost`). Limits: 3 MB a message, 1 MB a log, 8 logs;
  6 an hour and 20 a day from one address, kept only as a hash. Setup:
  SYNC-SETUP.md, Feedback. It answers once the report is kept, then mails
  and files it (2.8.030; filing on GitHub first had added 4 s in the
  middle, 12 s at most, to every Send); what didn't work is noted in the
  report's folder (`NOT-MAILED`, `NOT-FILED`). It takes effect when kr37
  deploys it; the page works with either. [1.x · 1.4.136, 1.4.187;
  2.8 · 2.8.030]
- **While it goes** (2.8.030; the timing audit's fix 4, finding 2.7): the
  dialog stays, saying it can take a minute on a slow connection, until
  it's known whether the report was sent: an exception to "a dialog
  closes first", kept so (kr37, 1 Dec 2026: "The present method makes it
  very clear whether it got sent or not"). Sending and receiving files
  wait as the "feedback" hold; after `FEEDBACK_LIMIT_MS` (2 minutes) with
  no answer the request is given up and the dialog says it may not have
  been sent, the message still there, Send to try again. The playback
  log says how long it took ("feedback: sent in N s"). [2.8 · 2.8.030]
- **After sending,** the form closes and a "Thank you" dialog opens at its
  top (2.5.034: WebKit had kept the tall form's scroll on the short
  dialog, which showed an empty box). [2.5 · 2.5.034]

### Reading feedback reports

- Each report is `reports/<date-time-id>/` in `kr37/37player-reports`:
  `message.md`, this device's logs, and the other devices' logs chosen.
  `INDEX.md` there lists every report with what came of it, and names the
  newest one a session has read.
- **At the start of every conversation** a session adds that repository
  (push access), clones it, compares `reports/` with `INDEX.md`, tells kr37
  about each new report in a line or two (who, which device, the version,
  what it says, what the logs show at a glance), adds its line to
  `INDEX.md` and moves "newest read" on. In a long conversation, again
  after about a day. Fixing waits until he asks. The rules are in
  CLAUDE.md, "Feedback reports". [1.x · 1.4.146; CLAUDE.md]
- **A report is named by its ID** in the notes, commits and this
  repository (`2026-11-29-145201-828c22`), never by the person's name,
  address or library.

### Test pages for real devices

Pages that try one thing on a device before it goes into 37 Player. None
of them touches a 37 Player library.

- `tests/convert/`: ffmpeg.wasm on a device: load time, speed, memory,
  gaps. Measured 20 Oct 2026 on the T470, the iPad and an Android phone
  before the converter went in. [1.x · 1.3.048, "Measured 20 Oct 2026"]
- `tests/cloudkit/`: iCloud (CloudKit JS) as a home for shared libraries,
  only at test.37player.com. [2.0-2.4 · 12 Nov, "iCloud (CloudKit) and
  MEGA"; google-drive.md]
- `mp3gain-test.html` (at the site's root): an MP3, or an Opus file by its
  header's gain, turned up with no Web Audio; checked against ffmpeg by
  mp3gain.js and opusgain.js. Whether Apple's Safari applies an Opus
  file's header gain is kr37's to try. [2.8 · 29 Nov, "Opus on the test
  page"; playback.md]
- `pcloud-test.html`: pCloud's API from a page (3 Nov 2026), before pCloud
  was put aside. [1.x · 1 Nov, "pCloud"]
- `decode-test.html` (at the site's root): one recording's length three
  ways, the file's own, the player's and the decoder's (at the device's
  rate and at 44.1 kHz), with the device's audio rate, and again with the
  microphone open; Copy for a report. Made for what doubled a friend's
  .m4a lengths; his iPhone's log answered it first (Safari's player:
  report 2026-12-23-200808-6db984). [2.12 · 2.12.019; platforms.md]
- `drive-share-test.html` (branch `driveshare`, not merged; kr37 copies it
  to test.37player.com): a Drive folder or file shared by link, read and
  played with 37 Player's API key and nobody signed in (5 Dec 2026).
  [2.9 · 5 Dec, "Sharing by link: the API key"; google-drive.md]

### What has been tried on real devices

The tests check logic in Chrome and in Linux's WebKit and Firefox; these
were tried by hand. The details are in the entries.

- **Sync** (19 Oct 2026): seven field tests, including closing the laptop
  mid-send, syncing with the iPad's screen off, and Safari keeping the
  iPad's library through two weeks unused. [1.x · 19 Oct]
- **The iPad** (29 Oct 2026, kr37): Share… on a log into WhatsApp, Back up
  library, splitting a 1.2 GB WAV, Undo, the Splitter by finger. The long
  lock-screen test on 2.7.020 (26 Nov). [1.x · 24 Oct, "On the iPad";
  2.6-2.7 · 2.7.024]
- **The Mac mini** (Monterey's WebKit): page updates, a pCloud .zip
  converted, a 1.2 GB WAV received in pieces (6 Nov); its start-up
  measured (19 Nov); the silent WebM settled by a memory test (20 Nov).
  [1.x · 1.4.183; 2.5 · 19 Nov, 20 Nov; platforms.md, "Old Macs"]
- **The desktop app on Windows:** the wipe test on the HP (7 Nov 2026: the
  webview's storage, then the data folder too).
  [2.0-2.4 · 2.0.004; desktop-app.md, Tests]
- **kr37's MacBook:** the audit's samples and measurements (26 Nov 2026),
  which found the Library preview's redraws and two false alarms of the
  watch's own. [2.6-2.7 · 2.7.016, 2.7.017]
- Still to try on a device: TODO.md, "For kr37".

## Decisions, and why

- **Ask kr37 before running the full suite** (`run-all.sh` with no names):
  it uses a good share of his weekly usage. Single tests for what changed
  are fine; suggest a full run when it seems a good time, and he may add
  things first. [as-of, "Ask kr37 before running the full suite"]
- **Never on the shipped file:** the hooks go into a test copy only, so
  nothing a test needs can reach a device. [as-of, "Environment"]
- **The engines before a merge** (6 Nov 2026, on every pull request to
  main; by hand from 18 Dec 2026, run once a pull request is ready), after
  WebKit's .zip fault went unseen by tests run only in Chrome. It runs on
  GitHub's machines, at no cost, rather than in a session.
  [as-of, "In WebKit and Firefox too"]
- **Feedback only ever mails kr37** (decided 23–24 Oct 2026): no "copy to
  me" at a typed address, which would let anyone use the droplet to mail
  strangers. Through the droplet's own mail, so it works in every browser
  (the share sheet can't send files from Linux Chrome). Not GitHub issues:
  they need an account. A copy kept on the server, so nothing is lost if
  mail fails. [1.x · 23 Oct, "Feedback and logs"]
- **Nothing is sent without being shown:** each log has its box. The other
  devices' logs start unchosen (kr37, report 2026-11-20-153553: about 20
  were listed, the recent ones chosen, and he took them off one by one
  every time). [1.x · 23 Oct; 2.6-2.7 · 2.6.000]
- **Logs in the shared library raise no privacy question** within the
  library: device and track names are already shared there.
  [1.x · 23 Oct, "Logs in the shared library"]
- **A log's header is in English, and says how to read it,** so a helper
  or an AI can read it without the page (34,000 lines then). Copying the
  log by hand on the iPad had once sent an old log through WhatsApp:
  hence Copy all and Share…. [1.x · 1.4.077]
- **Log it when a failure is silent** (kr37, 29 Nov 2026, on a history of
  silent failures and dialogs that seemed to vanish: "being able to log it
  is a help"). Counts and states, never file names. Considered and not
  done for the Files picker: making it part of the page, which guards
  against something never seen. [2.6-2.7 · 2.7.039]
- **Watches add no work of their own where they can help it:** the
  unexpected-end record rides on the 5-second position timer; the page's
  errors are capped so a repeating fault can't fill the log. A watch on
  the page from the shell, to restart it, was not done (kr37: no more
  background work). [2.6-2.7 · 2.7.015, 2.7.024; playback.md, "No silent
  loop on a computer"]
- **Diagnostic tracing comes out once its fault is found** (2.7.018 →
  2.7.024).
- **Reports' personal details stay out of this repository** (CLAUDE.md);
  the notes name a report by its ID. No personal name in public-facing
  text, and "kr37" in the repository (16 Nov 2026). The mail address and
  his droplet login are kept as they are: they're working names.
  [2.5 · 16 Nov, "No personal name"]
- **Every conversation reads the new reports first** (kr37, 16 Nov 2026),
  and adds the repository straight away, asking only if that's refused
  (30 Nov 2026). [1.x · 1.4.146; docs/PLAN-notes.md]
- **Where a test and an engine really differ, the test allows it and says
  so,** rather than being skipped. Skipping is for what an engine can't
  do at all (touch gestures). [as-of]
- **A test that fails because it's out of date is brought up to date in
  the same work** and the run's entry says which were the tests' and which
  the page's. [as-of, "Full run"; 2.6-2.7 · 2.7.025; 2.8 · 2.8.001]

## Agreed, not built

- **Files with feedback** (kr37, 18 and 20 Nov 2026): Send feedback can
  attach files, and the ⋯ menu on a track gets "Send this file with
  feedback". Feedback is limited to 3 MB, so a first step sends a file's
  opening stretch (about 2 MB: its headers and some sound) with what 37
  Player finds in it (the kind inside, codec, rate, channels, length).
  Whole files would need a place on the server apart from git and mail.
  [2.5 · 18 Nov, "Files with feedback"; 2.5 · 20 Nov, "To do: Send this
  file with feedback"]
- **An import that dies part-way** says so at the next start (what came
  in, what didn't, Make the playlists now / carry on), like the
  unexpected-end dialog. From the white screen of 1 Nov.
  [1.x · 1.4.148, "Feedback of 31 Oct – 1 Nov"]
- **A warning on every device** when no device has backed up the shared
  library for about 7 days. [1.x · 24 Oct, "Keeper warning"]
- **The page's background work, as a whole** (kr37, 26 Nov 2026): an
  inventory of the dozen repeating timers, measured on his MacBook and the
  iPad, then each kept, slowed, woken by an event or paused while hidden.
  [2.6-2.7 · 26 Nov, "Planned"; TODO.md, Next]
- These are in TODO.md, with the open findings (the engines' failures).

## Tests

The tests of each area are in its topic file's Tests part; tests/README.md
has a line for most. The tests of testing itself, and those no other file
names:

- The notes: notes (sizes, the files named, every topic file's names still
  in the code, every history entry's Topics line). The page: names (no
  top-level name declared twice). Every test's topic: tests/topics.txt.
- The record of slow presses: presslog.
- The logs: logs (Copy all, Share…, the header; the background log in
  About), bglog (a device with no shared library: the background log, "still
  running", About, Send feedback's two boxes; the tags, another library's
  lines named or left out; the old sync log removed, a plain-text playback
  log read; 1,000 lines), twolog (two pages keep each other's lines, in
  both logs, in order; each export has the other's; a counted line), sharedlogs (each device's logs in
  the shared library, only that library's lines and the untagged ones; Send
  feedback lists the others, none chosen), pageerrorlog, importlog.
- Feedback: feedback (the real feedback.php under `php -S`, its mail
  caught: kept, mailed only to kr37, Reply-To, the list on the device, the
  rate limit; the "Thank you" dialog at its top).
- The watches: endwatch, startwatch, saveslow, watchlog, closeseen,
  netlimits, sleptwatch (time awake; locks waited on).
- Not named elsewhere: pk2 (waveforms on the server: flat ones never sent),
  retry2 (flat stand-in waveforms repaired; Check for updates), af
  (autofill off; the viewport and the keyboard), big413 (a file the server
  refuses as too big isn't sent again each sync), conv4 (converting waits
  while playing; another window's until 2.11.018), conv5 (the File format settings),
  openshell (a file opened with the desktop app), editdel (after Delete in
  a playlist, the next item is selected).
- One window at a time: onewindow (libraries.md lists what it checks;
  `__owDeaf` stands in for a window asleep in the background, `__owAskMs`,
  `__owAnswerMs` and `__owReleaseMs` shorten the waits).
- The adapter itself: `./run-engines.sh chromium`.

<!-- names not in the page: __fakeShellLinks, __fakeLink, __fakeLinkAtStart, __fakeShellOffering, __fakeOfferingReads, __fakeOfferingHeld, __p37WouldStandAside, goBack, emulateMediaType, emulateMediaFeatures, __fakeBusy, __fakeBusySaid, launchPersistentContext, FakeCDP, setOfflineMode, __fakeOut, __dbg3, __fakeHang, __fakeWriteHold, __fakeWatch, __fakeReadOnly, __fakeLandTwice, __fakeReadFail, __fakeSlowRoute, __fakeBytesHttp, __fakeSaveOut, __fakeSavedOut, __headsUpOn, evaluateOnNewDocument, waitForFileChooser -->
