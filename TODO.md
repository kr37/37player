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

## Right now (2 Dec 2026)

Kept current, not added to. A conversation that starts work puts its line
under "In progress" and pushes it to `dev` at once; it takes the line out
when it finishes, and brings the rest up to date.

- **Released:** pull request #48, 2.8.000–2.8.011. Pull request #49 (the
  notes restructured, docs/PLAN-notes.md; no change to the page) merged
  30 Nov. `main` and `dev` were level until 2.8.012 (below); `desktop`
  has `main` merged (shell 2.8.0), and the shell's own log is in
  docs/history/shell.md there.
- **Builds:** 96m (app 2.8.0, page 2.8.011) and 95d are on the Releases
  page; 37player.com's home page offers 96m (kr37, 1 Dec).
- **In progress:** report 2026-12-03-225111-7135f0, Library cleanup's
  "Waiting to download (3)" against 1,224 being received; on `dev`.
  Touches Check library (import-and-files.md) and what's waiting to be
  received (sync.md). (3 Dec; 2026-12-03-224745-559cfb done in 2.8.016)
- **In progress:** "A file picker during a catch-up", 3 and 4 (and the
  shell's folder chooser), in the wry patch and the shell; on `desktop`,
  then a d build. Touches the shell's main thread, `fs_write` and the
  pickers (desktop-app.md). (3 Dec, Cleanup 9c)
- **On `dev`, not yet in `main`:** 2.8.012–2.8.014, the timing audit's
  fixes 1, 5 and 6; 2.8.015, the file picker's fixes 1 and 2 (2 Dec);
  2.8.016, a track that won't load read again (3 Dec); no pull request
  opened yet.
- **Branches not merged:** `wifitest` (the Wi-Fi share test
  page, and the design so far in that branch's NOTES.md), `chat` and
  `ffmpeg-nosimd` (old; nothing known to be waiting on them).
- **No other conversation is working** (kr37, 30 Nov).

## Next

Agreed work. kr37 orders and numbers these.

- The page's background work, as a whole (kr37, 26 Nov, after the audit;
  audited again 30 Nov–1 Dec). The report, with fifteen fixes in order
  all agreed by kr37 on 1 Dec (its "Decisions"), is
  desktop/AUDIT-timing.md. **Built:** 1 (2.8.012), 5 a, b, c, e
  (2.8.013), 6 (2.8.014), 2 Dec. **Still to build, in its order,** one
  version each: 2 the receiving pass stops asking every 30 s for ever; 3 a
  record of slow presses and a busy page; 4 Send feedback's wait shortened
  behind the same dialog (and feedback.php, which kr37 deploys; its (b)
  is a named hold like "picker", the audit's 2.18); 7 and 8;
  then the careful ones, 9 (a sync round ends early) and 10 (the start
  watchdog), after 3 has brought numbers from his devices; 11 to 15.
  `tests/timing/run.sh` before and after. The redraws came first and are
  done (desktop/PLAN-redraws.md).
  [2.6-2.7 · 26 Nov, "the page's background work"; 2.8 · 1 Dec, "The
  timing audit, done again"]

## For kr37: to do, to try, to decide

- To try, on test.37player.com (2.8.012–2.8.014): Help shows its topics
  (help.json is no longer fetched); a track queued before its recording
  arrived: Play fetches it, then plays it where it was; Library cleanup →
  Check library has a sizes step and says how many it corrected; syncing
  as before. [2.8 · 2.8.012–2.8.014]
- To try, the MacBook during a catch-up (2.8.015): in a d build (95d),
  after About → Check for updates (`page-test` has it; an m build gets it
  only once `dev` is merged into `main`). Add audio files, choose some: they arrive;
  again, Cancel: the window takes clicks; while the picker is open the
  status bar says "paused while you choose a file or folder", and
  receiving carries on after. If the window still stops taking clicks,
  that's the shell's part (fixes 3 and 4 below). [2.8 · 2.8.015]
- To try, Safari on test.37player.com (2.8.016): skipping to tracks that
  are still arriving, each plays; if one doesn't at first, the playback
  log says "wouldn't load … read again" with two sizes, and it plays a
  moment later; Play on a track that failed plays it. Send feedback if
  that line appears: its sizes say why. [2.8 · 2.8.016]
- To try, Chrome: Find a library folder… on a folder whose library has the
  same ID as the browser's first library, when that one has tracks. It
  should refuse and change nothing. [list 11 Nov; docs/notes/libraries.md]
- To try, an iPhone: after a call with the screen locked, does Playing
  carry on by itself? [2.6-2.7 · 2.7.012]
- To try, an iPhone: the Home Screen app keeps the choices made in Safari.
  [2.5 · 2.5.051]
- To try, a Mac: after a start, the playback log says "Web Audio running"
  before any click. [2.6-2.7 · 2.6.009]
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

- **A file picker during a catch-up** (kr37's MacBook, reports
  2026-12-02-224444-927573, -224846-577645, -225234-c74da6; 2026-11-29-145201-828c22
  the same): with recordings being received, Add audio files' choice
  never reaches the page, and once the window stayed unclickable after
  Cancel (scrolling still worked). With nothing being received it works.
  kr37, 2 Dec: "The page should be responsive to the user, and background
  processes of syncing should behave themselves." **Built in 2.8.015**
  (desktop/AUDIT-timing.md, 2.18): (1) every picker goes through
  `pickFiles`, its input kept in the page until it answers or is
  cancelled (Check my backup files' input, redrawn every 4 s, was found
  to have the same fault); (2) sending and receiving wait while any
  picker is open (the "picker" hold). **Still to do, in the next app
  build:**
  (3) the shell shows the picker with `runModal()` inside WebKit's own
  callback (vendor/wry, `run_file_upload_panel`), an app-wide modal loop,
  which fits a window that scrolls but takes no clicks; a sheet
  (`beginSheetModalForWindow`) would not be; (4) wry reads each
  `fs_write` body 128 bytes at a time on the shell's main thread
  (desktop/AUDIT-boundaries.md 1.1); measure first how long each
  `fs_write` takes during a catch-up. [2.8 · 2.8.015; conversations "Choose audio
  files picker failures" and "Cleanup 9 - Timing audit again", 2 Dec]
- pausesync.js's "Settings moves up above the bottom bar, and back" fails
  (51 / 35 / 51 / 16: Settings doesn't move up while the bar shows), on
  2.8.014 as on 2.8.015, so older than the picker work; not looked into.
  Found 2 Dec. [2.8 · 2.8.015; docs/notes/screens.md]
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
- wry: when a wry release has pull request #1856, `desktop/vendor/wry` and
  the `[patch.crates-io]` entry go (kr37 commented on wry's issue #1822 on
  21 Nov). [2.5 · 20 Nov, "Upstream"; docs/notes/desktop-app.md]

## Big features

- **A library without the cloud ("Wi-Fi share", "Nearby").** kr37, 20–21
  Nov: IKRC's devices kept alike with no cloud library; part of a big
  library copied to a phone before a trip. The test page and the design so
  far are on `wifitest`. [2.5 · 20 Nov, "Idea: personal libraries without
  cloud storage"; desktop/PLAN-protections.md, "Later"]
- **Sharing by link, Borrow, Mirror, and one home for periodic work.**
  Designed 31 Oct, nothing built: two joining fixes, "Receive updates
  only" renamed Mirror, static .37share links, the Shares screen,
  housekeeping. [1.x · 31 Oct, "Planned (talked through 31 Oct 2026…";
  docs/notes/sync.md]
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
- Partial sync: new items shown highlighted in Review changes.
  [1.x · "Partial sync"]
- The not-loaded guard and the storage watchdog, on a full iPad.
  [1.x · 23 Oct, "Next conversation"]
- Many "Unable to decode audio data" lines in an incognito import (22 Oct).
  [1.x · "Undecoded audio"]
- A sync in airplane mode tried each remaining file in turn, quickly.
  [list 11 Nov]
- Gen Palden's Google sign-in trouble on his iPhone. [list 11 Nov]
- The rest of desktop/TODO-2026-11-11.md: its lines without a "Done" or
  "Fixed" have been brought in above; the long accounts under "New library
  joining process" and "Making a good plan" led to
  desktop/PLAN-library-backups-sync.md and weren't gone through line by
  line.
