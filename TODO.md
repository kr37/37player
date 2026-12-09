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

## Right now (8 Dec 2026)

Kept current, not added to. A conversation that starts work puts its line
under "In progress" and pushes it to `dev` at once; it takes the line out
when it finishes, and brings the rest up to date.

- **On `dev`, not merged:** 2.9.014, backups and printing in the
  playback log (Rak-ma's crashes; kr37, 8 Dec), pull request #54.
- **Released:** pull request #53, 2.9.012 (album loudness gathered once)
  and 2.9.013 (Settings → Backups → Stop automatic backups, for Rak-ma),
  merged by kr37 8 Dec; `dev` level with `main`. Before it, #52
  (2.9.005–2.9.011), 8 Dec. `desktop` has shell 2.9.2 (7 Dec) of
  its own and `main` as of shell 2.8.0; the shell's own log is in
  docs/history/shell.md there.
- **Builds:** 96m (app 2.8.0, page 2.8.011), 97d (app 2.8.1, page
  2.8.018; 3 Dec), 98d (app 2.9.0, page 2.9.000) and 99d (app 2.9.1, page
  2.9.001; 5 Dec) are on the Releases page; 37player.com's home page
  offers 100m (app 2.9.1, page 2.9.003; kr37, 6 Dec), so friends' apps
  get Print and the page's messages. Since: 101d (app 2.9.1, page 2.9.003;
  6 Dec) and 102d (app 2.9.2, page 2.9.010; 7 Dec, "Cleanup 9h": the
  start watch's clocks count only time on screen).
- **Branches not merged:** `wifitest` (the Wi-Fi share test
  page, and the design so far in that branch's NOTES.md), `driveshare`
  (a test page, 5 Dec), `chat` and
  `ffmpeg-nosimd` (old; nothing known to be waiting on them).

## Next

Agreed work. kr37 orders and numbers these.

- The page's background work, as a whole (kr37, 26 Nov, after the audit;
  audited again 30 Nov–1 Dec). The report, with fifteen fixes in order
  all agreed by kr37 on 1 Dec (its "Decisions"), is
  desktop/AUDIT-timing.md. **Built:** 1 (2.8.012), 5 a, b, c, e
  (2.8.013), 6 (2.8.014), 2 Dec; 2 (2.8.028), 3 (2.8.029), 4 (2.8.030),
  7 (2.8.031), 8 (2.8.032), 4 Dec; 9 (2.9.005, a sync round that finds
  nothing new ends early), 10 (2.9.006, a start off screen or waiting on
  a person isn't a failed version), 6 Dec. **Still to build, in its
  order,** one version each: 11 to 15. Fix 3's numbers are in (6 Dec:
  Heruka KMC's iPad, the MacBook, the Pixel; reports 2026-12-07-021613,
  -021327, 2026-12-06-220451): no slow press, no busy line on the iPad or
  the Pixel; the MacBook's, 1.0–1.3 s, came with another app in front (at
  the front, one in 25 minutes).
  `tests/timing/run.sh` before and after. The redraws came first and are
  done (desktop/PLAN-redraws.md).
  [2.6-2.7 · 26 Nov, "the page's background work"; 2.8 · 1 Dec, "The
  timing audit, done again"]

## For kr37: to do, to try, to decide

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
- To talk over: how the audit's questions get asked of future work, once
  its fixes are done (kr37, 23 Nov; the Wi-Fi share is a new kind of
  crossing). [desktop/AUDIT-boundaries.md, "Afterwards";
  docs/notes/desktop-app.md]

## Fixes and small changes

- Rak-ma: 37 Player "randomly crashing a bit" in Chrome on her MacBook
  Pro, she thinks since she chose automatic backups on 7 Dec (WhatsApp,
  via kr37, 8 Dec). Her report 2026-12-08-222218 looked into: the folder
  backup doesn't look like the cause, the busy lines fit the print
  dialog, and no session ended while on screen. To ask her: was she
  printing, and what did she see each time? Her next report, on 2.9.014,
  will show backups, printing and a discarded tab. [2.9 · 2.9.014]
- Two windows of 37 Player each keep their own copy of the playback log
  and write the whole of it (`playLog`), so one window's lines can wipe
  out another's. Found 8 Dec. [2.9 · 2.9.014]
- An update's reload in the middle of a track's analysis is taken for a
  crash (`skipTrackThatCrashed`), so the version it reloaded into never
  makes that waveform (report 2026-12-08-212838, the Pixel, 7 Dec).
- A recording still going up is taken for one that "never came"
  (2.4.002): no wait, and matched by size only, so after a tag rewrite
  another device's same-size copy replaced it (2026-12-08-062229-0da819).
- **The Pixel's libraries out of reach** (kr37's Pixel, page 2.8.011,
  4 Dec; reports 2026-12-04-173120, -174128). After What's on this device
  cleared about 14 GB while playing and transferring, and a switch to a
  library kept in a folder on the phone, every start waited forever at
  the folder check. Ways out built in 2.8.033 (fixes 2–4). Still to do:
  1. Apply with ~2000 tracks cleared: what it does, and keeping it from
     swamping storage while playing and transferring. [docs/notes/sync.md;
     2.8 · 2.8.033]
- tests/clocklead.js gives no result in the full run of 6 Dec (after #50):
  the clock is never held, so it fails reading the samples (line 38). The
  same with page 2.8.011, so not #50; likely the session's audio timing.
  choose.js, which failed alone on 5 Dec, passed in that run; relink
  failed once there and passed alone. To look at. [2.9 · 2.9.002]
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
- "Stop waiting" for a device that vanished without leaving: in Library
  cleanup; a sender that comes back must not lose its tracks; their places
  in playlists become Stops. kr37, 13 Nov. Not built.
  [2.0-2.4 · 13 Nov, "Files promised and never sent"; docs/notes/sync.md]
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
- Five browser tests aren't in `tests/run-all.sh`'s list (dlgfast,
  emptyplay, fullowned, libtrash, waveforms; 2.5.031–2.5.044), with
  nothing saying why, so neither a full run nor the engines workflow runs
  them. Run each once, then add them. Found 30 Nov.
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

### Cleanup 9i (8 Dec)
- The Pixel on screen overnight with no network: a round failed every
  3 minutes for 8 hours, one log line each (report 2026-12-08-212838).
  Wait longer after failures in a row, and count them on one line as
  quiet rounds are? For kr37 to say; near fixes 11 and 12.
- The busy watch on a Mac counts macOS slowing a window that isn't in
  front as "the page was busy" (1.0–1.2 s, up to 20 times a minute;
  reports 2026-12-08-220600, 2026-12-09-042313). With fix 11's watches
  that slept: leave those out, or say the window wasn't in front? For
  kr37 to say.

## Still open? (for kr37 to say)

Found in older notes with nothing later that settles them. Not checked on
a device since. Delete what's done or no longer wanted; the rest moves up.

- An iPad's lock screen after a pause shows the silent loop's time
  (17 Nov). The lock-screen work of 26–28 Nov may have ended it.
  [2.5 · 17 Nov]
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
- In WebKit, Undo of a deleted track brought it back without its audio.
  Deleted recordings are put aside since then, which may have ended it.
  [docs/notes/testing.md, "In WebKit and Firefox too"]
- From the reports of 31 Oct – 1 Nov: a white screen during a big import;
  "Your library didn't load" with no way out; the message when the home
  partition is full.
  [1.x · 1.4.148, "Feedback of 31 Oct – 1 Nov"]
- Converting at import: "reading the file: HTTP 404" for a 299 MB WAV in
  the desktop app (17 Nov). Very likely what 2.6.001 fixed (the file moved
  to its readable name while the converter read it, the cause guessed on
  17 Nov). [2.5 · 17 Nov, "From kr37's tests"; 2.6-2.7 · 2.6.001]
- "1 tracks", "receiving 1 files". [1.x · 23 Oct, "Next conversation"]
- The Linux app's page process aborting inside GStreamer (the T470,
  28 Nov): not reproduced here; his WebKitGTK and GStreamer versions and
  the abort's own message were asked for. Since shell 2.7.14 the window
  reloads and the log says so. [docs/history/shell.md on `desktop-notes`,
  "Shell 2.7.14"]
- The not-loaded guard and the storage watchdog, on a full iPad.
  [1.x · 23 Oct, "Next conversation"]
- A sync in airplane mode tried each remaining file in turn, quickly.
  [list 11 Nov]
- Gen Palden's Google sign-in trouble on his iPhone. [list 11 Nov]
- The rest of desktop/TODO-2026-11-11.md: its lines without a "Done" or
  "Fixed" have been brought in above; the long accounts under "New library
  joining process" and "Making a good plan" led to
  desktop/PLAN-library-backups-sync.md and weren't gone through line by
  line.
