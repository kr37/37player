# 37 Player: to do

Everything that's open, in one place. A session reads this whole at its
start, to see whether its task touches something already asked for. kr37
edits it whenever he likes; a line he moves or numbers stays as he put it.

**The current copy is the one on `dev`** (kr37, 2 Dec 2026: "dev is the
only one that can be definitive"). `main`'s is as of the last merge.

- One line each: what it is, who asked and when, and in brackets where the
  detail is. `[2.5 · 17 Nov]` means docs/history/2.5.md, the entry of that
  date (search for the words). `[list 11 Nov]` is desktop/TODO-2026-11-11.md.
- Done items leave the list: the entry in docs/history/ is the record.
- A to-do is listed only here. The detail can be anywhere.

## Inbox

kr37 types anything here, in any form. The next session files it below and
says where it went.

## Right now (11 Dec 2026)

Kept current, not added to. A conversation that starts work puts its line
under "In progress" and pushes it to `dev` at once; it takes the line out
when it finishes, and brings the rest up to date.

- **Released:** #65, 2.9.051–2.9.054 ("Cleanup 9q": the timing audit's
  fix 13, home 2, housekeeping: one call on one 5-minute timer; "Cleanup
  9r": one background log per device, in Settings → About, the playback
  log back to playing, lines tagged with their library, two windows
  keeping each other's lines; About in a new order, links in amber; a
  backup by hand in the background log), 11 Dec. #64, 2.9.046–2.9.050
  ("Cleanup 9p": fix 13, home 1, the start's jobs in one list; Safari's
  copy of a big file 32 MB at a time; a browser converts by itself up to
  4 hours long), 11 Dec; #63, 2.9.043–2.9.045, 11 Dec.
  `desktop` has shell 2.9.3 (11 Dec) of its own and `main` as of shell
  2.8.0; the shell's own log is in docs/history/shell.md there.
- **Open:** nothing.
- **In progress:** "Cleanup 9t": the timing audit's fix 13, home 3 ("when
  it's free": a notice board that wakes whoever waits for a dialog closing,
  a sync round ending, playing starting or stopping), on `dev`. Touches
  `closeModal`, the dialog queue, `sayPlaying`, `runSharedSync`, the
  transfers' holds, screen-off syncing's start, conversions and the scans.
  Listing where the code differs from the audit's table first; nothing
  built yet (11 Dec).
- **Builds:** 96m (app 2.8.0, page 2.8.011), 97d (app 2.8.1, page
  2.8.018; 3 Dec), 98d (app 2.9.0, page 2.9.000) and 99d (app 2.9.1, page
  2.9.001; 5 Dec) are on the Releases page; 37player.com's home page
  offers 100m (app 2.9.1, page 2.9.003; kr37, 6 Dec). Since: 101d (app 2.9.1, page 2.9.003;
  6 Dec) and 102d (app 2.9.2, page 2.9.010; 7 Dec, "Cleanup 9h": the
  start watch's clocks count only time on screen); 103d (app 2.9.3, page
  2.9.054; 11 Dec: the background log kept in device.json).
- **Branches not merged:** `wifitest` (the Wi-Fi share test
  page, and the design so far in that branch's NOTES.md), `driveshare`
  (a test page, 5 Dec), `chat` and
  `ffmpeg-nosimd` (old; nothing known to be waiting on them).

## Next

Agreed work. kr37 orders and numbers these.

- The page's background work, as a whole (kr37, 26 Nov, after the audit;
  audited again 30 Nov–1 Dec). The report, with fifteen fixes in order
  all agreed by kr37 on 1 Dec (its "Decisions"), is
  desktop/AUDIT-timing.md. **Built:** 1–12, 2–10 Dec, and 13's homes 1
  and 2, 11 Dec (2.9.046–2.9.048, 2.9.051; its "Built so far"). **Still to
  build:** 13's home 3 ("when it's free"), with `tests/timing/run.sh`
  before and after. The redraws came first (desktop/PLAN-redraws.md). What moves
  into each of 13's three homes, and kr37's four answers of 10 Dec, are
  in the report ("Fix 13: what moves into each home").
  [2.6-2.7 · 26 Nov, "the page's background work"; 2.8 · 1 Dec, "The
  timing audit, done again"]

## For kr37: to do, to try, to decide

- To try (2.9.052, test.37player.com and the d app's page; one background
  log per device): Settings → About has **Background log** at the bottom,
  on every device, with a shared library or not; Settings → Shared library
  → More no longer has a log. Leave 37 Player open half an hour on a
  device with no shared library: "still running" every 10 minutes there.
  Import something, let a backup run: their lines are in the background
  log, not the playback log, which now holds playing and the page opening,
  closing and freezing. Open 37 Player in two windows (or a tab and the
  installed app) and use both a while, then Send feedback: both windows'
  lines are in each log. On the MacBook, with a personal library and a
  Drive library: Send feedback from another device in the Drive library,
  choose the MacBook's two logs there, and check no personal library's
  track names are in them (they are in the MacBook's own Send feedback,
  marked "[library name]"). Help 125's "If something goes wrong" says
  where the log is now. [2.9 · 2.9.052]
- To try (app 2.9.3, build 103d, on the MacBook or the T470): Settings →
  About says app 2.9.3. After a minute or so of use, the app's device.json
  (on a Mac `~/Library/Application Support/com.player37.app/device.json`,
  on Linux `~/.local/share/com.player37.app/device.json`) has a
  "37player.backgroundLog" line beside "37player.playLog". Nothing else
  should look different. [shell.md on `desktop`, "Shell 2.9.3"]
- To try (2.9.053–2.9.054): Settings → About in the new order, its two
  buttons like Library's Rename; the site link (and Help's links) in
  amber, readable in dark mode. In Safari, the top bar's backup: the
  background log says "backup by hand: making a full backup of …", then
  "handed to the browser to save". [2.9 · 2.9.053, 2.9.054]

- To try (2.9.051, test.37player.com and the d app's page; housekeeping):
  nothing should look different. In a shared library, leave 37 Player open
  over half an hour, then Send feedback: the sync log still has "still
  running" about every 10 minutes (when it isn't counting quiet rounds),
  and another device's Send feedback lists this one's logs, sent within
  the half hour though no round needed to end. Play something for over an
  hour: no "housekeeping: …" line in the playback log meanwhile (Undo's
  and the files' tidies wait until playing stops; a line there would mean
  one failed or ran long). [2.9 · 2.9.051]

- To try on Heruka's iPad (iPadOS 16.6; kr37 will): converting a long
  recording, 3–4 hours, from Library cleanup, since 2.9.050 lets every
  browser convert up to 4 hours by itself, on the strength of kr37's newer
  iPad (report 2026-12-11-193853-433c16). [import-and-files.md, "Long
  recordings"; 2.9 · 2.9.050]
- To try (2.9.046–2.9.048, test.37player.com and the d app's page): open 37
  Player and touch nothing for half a minute, then Send feedback: the
  playback log says "after the start: its jobs began 20.x s after the
  screen was drawn (20 s with no press)". Open it again and press
  something at once: "(a press)". On the MacBook's app, Play pressed right
  after opening still plays a track from a folder used in place at once.
  A library with conversions left unfinished carries on with them within
  a few seconds of the jobs beginning, not a minute after opening.
  On the MacBook it should now say about 20.0 s, not 25.8. In any browser
  (the Surface's Edge, an iPad), a recording up to 4 hours long, such as
  the 637.7 MB "A 440Hz 2 hours", converts by itself after an import
  (2.9.050); a longer one is left for Library cleanup, whose warning now
  speaks of its length.
  Nothing else should look different. [2.9 · 2.9.046, 2.9.047, 2.9.048]
- To try (2.9.045, the T470's app on a d build or test.37player.com):
  import a folder of long teachings the library already lists. The review
  should come within seconds; the waveforms are made after Import.
- To decide (report 2026-12-10-234248): when a same-name file's library
  track has no audio here, say so in the review and choose Replace for it?
- To look at (report 2026-12-11-055454): two big imports at once froze the
  app; the first review's same-name list never filled in, and OK and
  Cancel were out of reach. Not looked into yet.
- To decide: report Chrome's fault to Chromium (crbug.com), with
  `tests/timing/idbslice.js` as the case? [2.9 · 2.9.044]
- To decide (report 2026-12-10-064733): a WAV over 500 MB imported in a
  browser is sent to the shared library as it is (1.35 GB on Safari),
  since automatic conversion leaves big files alone there and only a file
  *waiting* to be converted is held back (`convertSoon`). Hold big ones
  back too until converted or chosen, or ask at import? [2.9]

- To try, the Mac app with shell 2.9.1 (d build) and page 2.9.001: Import →
  A folder, choosing a library's folder, now says "That's a library's own
  folder…". Then Copy to another library into the Drive library again: it
  says how many were given their audio or artwork from here, and the Drive
  library's sync log says they weren't downloaded. [2.9 · 2.9.001]

- To try, Safari (2.8.027): Settings → Library cleanup → Check library.
  Its summary says "Artwork read again from the recordings: 188" or so;
  the next sync sends them, "sending 188 files" stops, and the MacBook's
  Drive library gets the pictures. [2.8 · 2.8.026, 2.8.027]
- To try, an iPhone: after a call with the screen locked, does Playing
  carry on by itself? [2.6-2.7 · 2.7.012]
- To try, an iPhone: the Home Screen app keeps the choices made in Safari.
  [2.5 · 2.5.051]
- To try, a Mac or iPad: a playlist with one track twice and a short
  silence between, played with the window hidden.
  [2.5 · 2.5.055, "WebKit and Firefox runs"]
- To try, IKRC's old MacBook: converting while playing. Only if it shows
  "the window didn't respond" is the audit's fix 17 needed.
  [2.5 · 20 Nov, "The audit of every place"]
- To try: the .rpm on a Fedora computer. Never tried. [2.0-2.4 · 2.3.000]
- To decide: Roll back's temporary switch, "Show unchanged in grey" or
  "Only what changed". One of them goes (`rbMode`). [2.5 · 14 Nov,
  "History redesign"]
- To decide: after "Undo it" for a change over 2 hours old, no more asking
  for that run of undos? Proposed 14 Nov, not confirmed.
  [2.5 · 14 Nov, "History and Undo, the next piece"]
- To decide: should details travel alone? Today a change to a track's
  title, artist, album, number or picture is written into its recording,
  a new revision sent whole (129 MB for a title, 9 Dec). Instead each
  device would write the details into its own copy, and a recording would
  be sent only when its sound changes; the files on disk stay current
  everywhere. kr37, 9 Dec: "syncing whole audio tracks for a few bytes of
  meta change seems wasteful too. I'm not sure what's best." The plan,
  with questions at its end: desktop/PLAN-details-alone.md.
- To talk over: how the audit's questions get asked of future work, once
  its fixes are done (kr37, 23 Nov; the Wi-Fi share is a new kind of
  crossing). [desktop/AUDIT-boundaries.md, "Afterwards";
  docs/notes/desktop-app.md]

## Fixes and small changes

- **Library → Table: a track's row isn't redrawn after Edit** (kr37, 12
  Dec: "on Table, when a track is edited, update the table"). Seen on a
  Center's iPad, 2.9.054: Volume changed from −2 to −22 dB in Edit, the
  Loudness column still said −2 dB.
- **An iPad ignores the player's volume, but 37 Player thinks it obeys**
  (found 12 Dec, reports 2026-12-12-174340-07dcb1 and
  2026-12-13-004012-dd206d; kr37 confirmed by ear: −22 dB sounds the same
  as −2 on a Center's iPad, iPadOS 16.6, Home Screen app). The check
  (`VOLUME_CONTROLLABLE`: set a test player's volume, read it back) passes
  there, so turning down (evening out's, a track's own Volume, Playing's
  slider) goes to `el.volume` and is lost; MP3s are never turned down in
  a copy. No playback log from any device has ever said "turned down".
  To do: tell an iPad (and iPhone) by what it is, not by the read-back,
  and say on the device when a track can't be turned down (not an MP3).
  [playback.md, "Loudness"]
- **Huge artwork slows every start on an iPad** (found 12 Dec, same
  reports). A whole album's tracks carry a 15.6 MB picture, also written
  into each recording's tags (a 9 s MP3 is 15 MB): on a Center's iPad
  every track of that playlist took 2–4 s to start ("stalled at 0:00"),
  once 28 s silent mid-session on 2.9.011 (17 s with the page busy); other
  playlists start in under 1 s, and kr37 sees Playing slow to paint that
  playlist's pictures. Nothing in 37 Player shrinks artwork: Playing's row
  pictures and the lock screen use the full picture. To do: shrink
  artwork when it's imported, pasted or received (about 1200 px), small
  pictures for the rows, and no multi-MB picture written into tags.
  [import-and-files.md, tags; playback.md, the lock screen]

- **The tests that fail, to look into together** (kr37, 11 Dec, "Cleanup
  9r": "one of these days we'll need to investigate them"). The full run
  of 11 Dec on 2.9.054: 221 of 228 pass. Each of these fails the same way
  on 2.9.051, before that day's changes:
  - brake.js: 13 checks (the brake's question never comes; "held" counts
    19 tracks, not 25).
  - leaveunsent.js: "B no longer lists Z or waits for it; X stays" (B
    still lists Z).
  - missdel.js: "Delete everywhere (C): it leaves Laptop too, and C still
    holds everything".
  - clocklead.js: no result (the clock is never held, so it fails reading
    the samples, line 38), since 6 Dec at least; likely the session's
    audio timing. [2.9 · 2.9.002]
  - bkmanual.js passes but ends with "all passed", not "ALL OK", so
    run-all.sh reports "no result".
  - Not in that run's failures, but seen before: relink.js fails about 1
    run in 3 (Dedication's recording not found after it's brought back;
    2.9.037 too, 10 Dec, [2.9 · 2.9.038]); welcome.js's 3 daily-prompt
    checks failed on main on 9 Dec and passed on 2.9.046 and in this run.

- **History doesn't show every kind of change** (report
  2026-12-11-155356-e24bb4, kr37: "a possible to-do for later"): Check
  library updating the dates on all files, and audio arriving for tracks
  that had never received it from the shared library (another device
  hadn't sent it), are in Undo's history but the History page has no way
  to show them. [history-and-undo.md]
- Rejoining a shared library with only some tracks on the device: when
  nothing on the device should change, OK can't be pressed unless a choice
  is changed (or Cancel). kr37 calls it a quirk he still sees (report
  2026-12-11-071535, the Pixel, 2.9.044).
- **Copy to another library makes tracks no device can fill:** a track
  copied without its recording keeps `hasArtwork` with no picture
  (`copyToLibraryNow`, `trackForCopy`), so in the target's shared library
  this device tries to send artwork it hasn't got every round and all wait
  for a recording only the source's shared library has. kr37's MacBook,
  11 Dec ("sending 45 files", 39 never arriving). Likely 2.8.020's
  question too. To decide: skip, fetch first, or not count it as ours to
  send. [2.8 · 2.8.027]
- At Update now, the reload's cut-off requests are logged as "Tauri's
  slower route" (`desktopIpcSwitched`; desktop-app.md says never seen) and
  "receiving/sending stopped: Load failed". kr37's MacBook, 10–11 Dec.
- The comment above `DEVICE_MIRROR_KEYS` says shells up to 2.9.2
  "refuse" the background log; they leave it out, and 2.9.3 keeps it. Fix
  with the next page change. Found 11 Dec.
- An update's reload in the middle of a track's analysis is taken for a
  crash (`skipTrackThatCrashed`), so the version it reloaded into never
  makes that waveform (report 2026-12-08-212838, the Pixel, 7 Dec).
- **The Pixel's libraries out of reach** (kr37's Pixel, page 2.8.011,
  4 Dec; reports 2026-12-04-173120, -174128). After What's on this device
  cleared about 14 GB while playing and transferring, and a switch to a
  library kept in a folder on the phone, every start waited forever at
  the folder check. Ways out built in 2.8.033 (fixes 2–4). Still to do:
  1. Apply with ~2000 tracks cleared: what it does, and keeping it from
     swamping storage while playing and transferring. [docs/notes/sync.md;
     2.8 · 2.8.033]
- Deleting a track should stop the work on it (its upload, its
  conversion). kr37, 17 Nov. [2.5 · 17 Nov, "From kr37's tests on his new Mac"]
- Memory at a start (783 MB, briefly 1.2 GB), and the start reading the
  waveforms before drawing anything. [same entry; 2.5 · 18 Nov,
  "Waveforms, the start"]
- Importing files, not only a folder, should offer Use in place / Copy /
  Move. kr37, 11 Nov. [2.0-2.4 · 11 Nov, "From the Mac mini"; list 11 Nov]
- Stop during an import only takes effect between files. [same entry]
- After a Move, offer to remove the folders it emptied. kr37, 15 Nov.
  [2.5 · 15 Nov]
- A folder used in place that's gone, in a shared library: ask once
  whether to fetch its tracks from the shared library. Agreed 11 Nov.
  [desktop/PLAN-library-backups-sync.md, section 10, item 4;
  docs/notes/libraries.md]
- Joining's "the shared library's copy never reached the server; this
  device's is kept and sent" (`sharedReconcileAudio`, case 2) guesses with
  no wait, as 2.4.002 did: keep the shared library's, and list this
  device's copy on the sync cleanup page. Found 9 Dec.
  [desktop/PLAN-sync-cleanup.md, "Automatic remedies"]
- A folder library takes a file it finds of the size listed for the
  revision wanted (`sharedLinkKeptRecordings`): link it only when the
  shared library's copy matches (first and last 64 KB). Found 9 Dec.
  [desktop/PLAN-sync-cleanup.md, "Automatic remedies"]
- Google Drive full: small changes should keep flowing when only big files
  can't go. [1.x · 1.4.140]
- A Drive library whose folder was deleted (or trashed) while joined:
  Settings says "Google needs you to sign in again" (`sharedRejectedText`
  says it for every refusal on Drive), though the sync log is right ("not a
  37 Player library (or in the trash)") and nobody is signed out. Should say
  the library is gone from Drive (or in its trash), and offer Leave. Report
  2026-10-31-223227; still so in 2.8.011. [1.x · 1.4.148;
  docs/notes/google-drive.md]
- "Tick" wording still in two strings: What's on this device's
  `chooseIntroAll` ("Untick anything you'd rather keep off it") and the
  join's `joinPartialHint` ("Unticked, …"), against the rule in NOTES.md.
  Found 4 Dec. [docs/notes/screens.md]
- A stale comment above `GDRIVE_API`: "Sign-in is Google's code flow in a
  popup"; it has been a redirect through token.php since 1.4.009 (and in
  the person's browser in the desktop app). Found 30 Nov.
  [docs/notes/google-drive.md]
- The two "Enter PIN" dialogs (`requestAppMode`, `withPin`) have their
  English words written into the markup ("Enter PIN", "This protects the
  library…", "Unlock"), so they aren't translated, though `enterPinTitle`
  is in all nine languages. Found 30 Nov. [docs/notes/screens.md]
- One test for WebKit, written three times: `WEBKIT_ENGINE` and
  `IS_WEBKIT` are the same user-agent test, and `LEVEL_ROUTE_ALLOWED`
  makes it again inline. One name would do. Found 30 Nov.
  [docs/notes/platforms.md]
- Four browser tests aren't in `tests/run-all.sh`'s list (dlgfast,
  emptyplay, fullowned, libtrash; 2.5.031–2.5.044), with nothing saying
  why, so neither a full run nor the engines workflow runs them. Run each
  once, then add them. Found 30 Nov; waveforms went in with 2.9.015.
  [docs/notes/testing.md, "Running them"]
- `tests/README.md`'s table has no line for 68 of the tests (each test's
  opening comment says what it checks). Found 30 Nov.
- Firefox: netlimits' "a body that stops" ends as an `AbortError`, not
  with 37 Player's "given up" wording (it's still tried again). Seen in
  the engine tests on #46, "to look at". [2.6-2.7 · 28 Nov, "Released";
  docs/notes/testing.md]
- The first run's "Keeping it safe" step: the choices named for what they
  are, and a way back after "No". kr37, 26 Nov. [2.6-2.7 · 26 Nov]
- MP3s are turned up without Web Audio; Opus, WAV, AIFF and AAC still go
  through it. [2.8 · 29 Nov, "Loudness without Web Audio"]
- Whole files still pass through the page in exports, the Splitter and
  "Check stored files". [2.5 · 2.5.035, "Less of a recording in memory"]
- Play it now (a file opened with 37 Player): an MP3 may not seek
  correctly. kr37, 20 Nov. [2.5 · 20 Nov, "The silent WebM, settled"]
- Help 128 ('History and Undo') still says Undo keeps "up to 30 steps"
  and a deleted track's audio "for a day"; since 2.8.004 it's 36 hours,
  however many. Two comments in the page say "a day" too (above
  `undoFileAside`, and `sharedReconcileAudio`'s log line). Found 30 Nov.
  [2.8 · 2.8.004; docs/notes/history-and-undo.md]
- Stale wording about backups and the local copy: the backup folder's
  README.txt says to choose the folder "in its setup" (setup hasn't
  offered a backup folder since 1.4.092; Settings → Backups → Choose
  folder… does); help 120 says setup offers 37-player.html (Help's "Runs
  in a browser" does, Set up locally); that button's fallback says
  "index.html and sw.js were downloaded" (only 37-player.html is,
  `setupLocallyFallbackInstructions`); the comment above `backupInfo`
  still describes a "Save?" prompt on leaving Edit Playlists (gone in
  1.4.092). Found 30 Nov. [docs/notes/backups.md; 1.x · 1.4.092]
- History: a way to jump to a date in a long list; a track moved to
  another artist reads as a renamed artist. [2.5 · 14 Nov, "History redesign"]
- Edit several tracks at once on Edit Playlists (column B). kr37, 20 Nov.
  [2.5 · 20 Nov]
- A ⋯ menu on track rows where a row has several buttons, with "Send this
  file with feedback" in it. kr37, 17–20 Nov. [2.5 · 17 Nov, 18 Nov, 20 Nov]
- Very small windows keep play/pause, the track and next. kr37, 6 Nov.
  [1.x · 6 Nov]
- A watermark when Library's Show hides the rest of the library. kr37,
  7 Nov. [2.0-2.4 · 7 Nov]
- Searching columns C and D of Edit Playlists. kr37, 7 Nov. Open: how to
  go back to just the glass. [2.0-2.4 · 7 Nov]
- Drag an album onto column A to start a new playlist with its name.
  kr37, 6 Nov. [1.x · 6 Nov]
- Library → Table: a path column. [list 11 Nov]
- Switching from partial to full sync: say how much disk space is free.
  [list 11 Nov]
- Edit Playlists: sort column B by track number or title; arrange column A
  alphabetically. [list 11 Nov]
- Deleting a track: a choice about the playlists that used it. [list 11 Nov]
- The status bar: clicking a job's message should open that job's dialog,
  not the newest one's. [list 11 Nov]
- Library cleanup redraws itself whole after each delete. [list 11 Nov]
- Reconsider converting WAV to MP3 by default in a library used in place.
  [2.0-2.4 · 8 Nov, "From the Mac mini"; list 11 Nov]
- The Mac app's menu bar: a Settings… item. kr37, 15 Nov, for later.
  [2.5 · 15 Nov; docs/notes/desktop-app.md]
- wry: when a wry release has pull request #1856, the picker as a sheet
  and big body reads (shell 2.8.1), `desktop/vendor/wry` and the
  `[patch.crates-io]` entry go (kr37 commented on wry's issue #1822 on
  21 Nov). [2.5 · 20 Nov, "Upstream"; docs/notes/desktop-app.md]

## Big features

- **A big file converted by a computer in the library** (kr37, 11 Dec,
  "Cleanup 9p": "I do like the Bigger option"). When the device that
  imports a big file can't or shouldn't convert it (a phone or tablet; one
  where converting failed or stopped 37 Player), it goes up to the shared
  library marked as waiting to be converted, and one computer in the
  library (a desktop app, or a computer's browser within its 1.1 GB)
  claims it and converts it, so only one new version is ever sent. An
  exception to the 20 Nov rule (sync.md, "A shared library holds only what
  plays everywhere": the importing device converts; receiving devices
  aren't asked, since they can't tell what others can play, several
  converting would each send a version, and they're often unwatched
  playback machines), which a claim by one computer answers. Open: how a
  claim is made and given up (a computer that goes away mid-way), what
  phones and tablets do with the big file meanwhile (an iPad can receive
  one since 2.9.049, report 2026-12-11-195503-208624), and what the person is told.
  [sync.md, import-and-files.md]
- **A sync cleanup page** (kr37, 9 Dec: "only the user really knows (or
  might know)"): a section of Settings, reached by a Fix… link on each red
  sync notice, that says what's known (who saved it, when that device was
  last heard from, this device's copy) and offers choices: Send my copy,
  Find or replace, Stop waiting (13 Nov's design, folded in), Delete
  everywhere. With it: the earlier recording played meanwhile,
  automatically, on a device with no copy (kr37, 9 Dec); telling devices
  with one name apart. Questions for kr37 at its end.
  [desktop/PLAN-sync-cleanup.md]
- **A library without the cloud ("Wi-Fi share", "Nearby").** kr37, 20–21
  Nov: IKRC's devices kept alike with no cloud library; part of a big
  library copied to a phone before a trip. The test page and the design so
  far are on `wifitest`. [2.5 · 20 Nov, "Idea: personal libraries without
  cloud storage"; desktop/PLAN-protections.md, "Later"]
- **Sharing by link, Borrow, Mirror, and one home for periodic work.**
  Designed 31 Oct: two joining fixes, "Receive updates only" renamed
  Mirror, static .37share links, the Shares screen, housekeeping. kr37,
  5 Dec: a link opening a "Try out" tab filled with it, and/or brought
  into the taker's library. Done: the API key and a test page
  (`driveshare`). [1.x · 31 Oct, "Planned…"; 2.9 · 5 Dec, "Sharing by
  link: the API key"; docs/notes/sync.md]
- **Use in place in Chrome and Edge.** Agreed 14 Nov, not built; to check
  on real machines first. [2.5 · 14 Nov; docs/notes/libraries.md]
- **Stitch,** the opposite of the Splitter. kr37, 17 Nov. [2.5 · 17 Nov]
- **Help for each screen,** and on-screen guidance for a newcomer (Edit
  Playlists' columns). kr37, 6 Nov. [1.x · 6 Nov; 1.x · "First-time guidance"]
- **Shared Library Management inside 37 Player** (what `sync.php list` and
  `cleanup` do). kr37, 7 Nov. [2.0-2.4 · 7 Nov; list 11 Nov]
- **Personal use mode:** a fairly hidden setting for what individuals want
  and a temple never does (phone interruptions given more weight, playback
  speed). kr37, 26 Nov. [2.6-2.7 · 2.7.020]
- **Droplet shares behind a switch in All settings,** Google Drive the one
  offered. [desktop/PLAN-protections.md, "Later"]
- **A shared library's storage filling up.** kr37, 30 Oct. [1.x · 30 Oct]
- **Playing controls:** arrow keys seek, a chooser for the jump's length,
  a playback speed control. [list 11 Nov]
- **A magnifier on Playing's waveform seekbar.** [list 11 Nov]
- **Bringing back a replaced recording.** [list 11 Nov]
- **In-playlist loudness:** set the loudness of any track in a playlist,
  applying only within that playlist (its other playlists keep the
  track's own). kr37, 8 Dec: "though it might not be so big".

## Ideas, not decided

- Other libraries' playlists on Playing, read-only. kr37, 5 Nov. [1.x · 5 Nov]
- Other storage for shared libraries: Dropbox; pCloud (it can't serve
  files back to a web page; kr37: "not worth much", the desktop app only
  if ever); iCloud and MEGA put aside.
  [1.x · 20 Oct, "Other storage"; 1.x · 1 Nov, "pCloud";
  desktop/RESEARCH-icloud-mega.md]
- A QR join code. [1.x · "Sync"]
- Hosting other Centers' libraries (DigitalOcean Spaces, or a dedicated
  Drive account). [1.x · 23 Oct, "Next conversation"]
- The saved copy (sw.js): a version counts as good only after real use;
  say what's happening while it waits. kr37, 25 Oct. [1.x · 25 Oct]
- Two import modes instead of three? kr37, 7 Nov. [2.0-2.4 · 7 Nov]
- Whether, and how, the desktop app encourages a backup or a shared
  library. kr37, 7 Nov. [2.0-2.4 · 7 Nov; list 11 Nov]
- Import codes (close to sharing by link). [list 11 Nov]
- Playlists kept as folders of files on disk: an export that writes them
  so. [list 11 Nov]
- A smaller, audio-only build of the converter; converting on the server
  (held back). [1.x · 1.3.048, "File formats and converting"]
- A length header in split MP3 parts, for other players (held back).
  [1.x · 24 Oct, "Left from 24 Oct 2026"]

## Conversation to-dos

Where a conversation leaves what it didn't get to: dumped here under its
name, not sorted. kr37 or a later session moves each line up into a
section above, or deletes it.

    ### <the conversation's name> (date)
    - …

### Cleanup 9p (11 Dec 2026)
- **Big files on a phone or tablet, the import's side** (agreed with kr37,
  not built; converting big files on an iPad works, report
  2026-12-11-193853-433c16, so the wording can be calm): a warning in the
  import's review before anything is stored, naming the big files, that
  they might be better converted on another device (or imported and
  converted on another device, in a shared library); if imported anyway, a
  dialog at the end: imported, now converting them to smaller files to save
  space on this device, so the library isn't put at risk if it runs short;
  if 37 Player closes meanwhile, just open it again (OK / Cancel; "right
  then" means as soon as nothing plays). The next start, after a
  conversion that ended 37 Player, says so and that the file was left as
  it is (Library cleanup can try again). On a phone or tablet, after such
  a conversion, the original isn't kept and "Keep the originals?" isn't
  asked. On a computer's browser, one quiet line in the review, without
  "with a warning" (kr37: "why scare them twice?"). With 2.9.050's 4
  hours, "big" means long. kr37 rejected a backup as the protection: on a
  full device it only takes more space.
- **A big file that couldn't be converted, or was cancelled, on a phone
  or tablet in a shared library:** send it up as it is, to protect the
  track, or hold it back? Leaning to send (kr37: "if it can handle the
  WAV, why wouldn't it send some version of that audio track up?"), and
  with the "Bigger option" (Big features) a computer converts it.

### Cleanup 9m (10 Dec 2026)
- Check library's stage 2 (`checkStoredFiles`) reads every file whole:
  long on a big folder library. Could it read less?
- `chkIncomplete` has no test (no file found that needs it).
- The M6's 2,813 newly dated tracks: do the Pixel and HKBC get the dates?


## Still open? (for kr37 to say)

Found in older notes with nothing later that settles them. Not checked on
a device since. Delete what's done or no longer wanted; the rest moves up.

- "One heavy job at a time": a big file converting and a big file sending
  wait for each other (11 Nov). The converter reads from the disk since
  2.2.039, which may be enough. [2.0-2.4 · 11 Nov, "Converting the three
  big WAVs"]
- The in-place limit ("a folder used in place can't be changed") inside
  the shell itself, not only in the page. [2.5 · 14 Nov, "History redesign"]
- Leaving a shared library cleans up after itself (tracks that never
  arrived; playlists left empty). 2.4.002 did part.
  [desktop/PLAN-library-backups-sync.md, section 6, item 6]
- A warning on every device when no device has backed up the shared
  library for about 7 days. [1.x · 24 Oct, "Left from 24 Oct 2026"]
- The Linux app's page process aborting inside GStreamer (the T470,
  28 Nov): not reproduced here; his WebKitGTK and GStreamer versions and
  the abort's own message were asked for. Since shell 2.7.14 the window
  reloads and the log says so. [docs/history/shell.md on `desktop-notes`,
  "Shell 2.7.14"]
- The not-loaded guard and the storage watchdog, on a full iPad.
  [1.x · 23 Oct, "Next conversation"]
- A sync in airplane mode tried each remaining file in turn, quickly.
  [list 11 Nov]
- The rest of desktop/TODO-2026-11-11.md: its lines without a "Done" or
  "Fixed" have been brought in above; the long accounts under "New library
  joining process" and "Making a good plan" led to
  desktop/PLAN-library-backups-sync.md and weren't gone through line by
  line.
