# Audit: timing in the page, done again (background work, waits, presses)

A report for kr37's review, 1 December 2026. **Nothing in the page was
changed.** It replaces the report of 28 November, which is kept beside it
as the record (`AUDIT-timing-first.md`). Fixes come after kr37's
decisions, one small step at a time, as for the page–shell audit
(`AUDIT-boundaries.md`).

Read against `dev` at d749aa9 (page 2.8.011). The page was assessed first on
its own, from the code and by measuring; only then was the first report read
and compared ("Where this differs from the first report", near the end).

kr37's answers and first decisions (1 Dec) are in "Decisions" at the end,
and the findings they change say so.

## The short version

1. **The timers aren't the load.** The dozen that run all day fire about 185
   times a minute and do 5 to 35 ms of work a minute between them. The
   page's weight comes from a few jobs that go through the whole library, and
   from one animation.
2. **The biggest cost found while idle is the first-run glow.** It animates
   until each of three buttons has been pressed once, which for the Display
   button may be never. Measured: the page busy 2 s of every minute on
   Playing and about 10 s on Library, against 0.02 s without it.
3. **A device with tracks "still on their way" asks again every 30 seconds,
   for as long as they wait.** Since 2.8.003 each of those passes also looks
   through the library's folder for every waiting track, and writes a line
   in the sync log that says they were downloaded (they weren't). kr37's
   MacBook is in this state now, with 403 waiting.
4. **A sync round that finds nothing new still does everything** (the first
   report's 2.17, confirmed): about 0.7 s of the page's time here, over 2 s
   with the processor slowed fourfold, one piece of it 1.3 to 1.4 s long,
   every 3 minutes, playing or not. A quarter of that is copying every
   track's waveform into the document and then deleting the copy.
5. **Send feedback waits with its dialog open, with no time limit.** The
   server takes 4 s for every report (it files it on GitHub before
   answering); getting it to the server took 10 to 22 s on the hotspot while
   files were being sent. The minute kr37 has seen is likely the same wait
   on a worse moment (inferred).
6. **The start waits on things nothing watches** before it draws the screen:
   the library read a second time, a file from the network, and possibly a
   download. A start that passes a minute for any such reason is taken for a
   bad version, and the version before is opened instead.
7. **Centralising:** not one scheduler for everything (the first report's
   proposal). Three small homes instead, and most of the clocks removed
   (Part 3). The page's own playback timing is sound and stays as it is.

## The goals (kr37, 30 Nov 2026)

1. **Playback is never interrupted.** "It really isn't now, except under
   extreme conditions on poor hardware, but let's keep it this way."
2. **A press is answered at once,** dialogs included.
3. **Nothing waits forever.**
4. **Quiet when idle:** no unnecessary background work that would push 37
   Player toward being "a resource hog".
5. **Internally simple and manageable.**

Behind them all: very stable, at retreats and temples. No freezes, no hangs,
no crashes.

## How to read this

- **The main thread.** The page runs its code one piece at a time. While a
  piece runs, nothing else on the page runs: not a tap, not a timer, not the
  move to the next track. A track already playing goes on, since the browser
  plays it elsewhere. But in WebKit (the Mac app, Safari, iPads) every piece
  of a playing recording passes the page's main thread on its way to the
  player (docs/notes/desktop-app.md, "What differs on each system"), so a
  very long piece can also run the player dry. That's why long pieces matter
  for goal 1 and not only goal 2.
- **From the code:** read in the source. **Measured here:** in Chrome in this
  session's sandbox (below). **From the reports:** read out of the 94 reports
  in `37player-reports`. **Inferred:** likely, not seen.

### What was measured, and how

- **Here:** Chrome 158 on a 2-core 2.1 GHz Xeon, on a made-up library of
  2,800 tracks with waveforms and 144 playlists of 25, in a shared library on
  a local `sync.php`. "×4" is Chrome slowing the page's processor fourfold: a
  rough stand-in for a slow device, not a model of an iPad or an old Mac.
  **Nothing here was measured on a Mac, an iPad or in WebKit.**
- **The scripts are in `tests/timing/`** (`run.sh` runs them all, about 25
  minutes; nothing is written in the repo). Run again after a fix, they show
  what it changed.
- **From the reports:** the playback logs' "started:" lines; and for Send
  feedback, the time each report's logs were made on the device, the time the
  server received it (its ID), and the time GitHub filed each of its files.

## Part 1: what runs

Counted in 2.8.011: 21 `setInterval`, 190 `setTimeout`, 12
`requestAnimationFrame`, 18 `navigator.locks.request`, 18 `fetch`. Most of
the 190 are small delays in the screens (a message fading, a click told from
a double-click). What follows is the rest.

### 1.1 Running all day

The work each does was measured with the page left alone for a minute, in a
library that isn't shared.

| Job | Every | Work a minute | What it does |
|---|---|---|---|
| Level watch | 1 s | under 1 ms | Looks at the Web Audio engine; acts only if it stopped while a track plays through it |
| "Library not loaded" check | 1.5 s | under 1 ms | One flag; puts its dialog back if needed |
| `measureMissingLoudness` | 2.5 s | 0.2 ms on Playing (it returns at once), 20 to 26 ms elsewhere | Searches every track for one with no loudness or waveform |
| `rescanNativeSampleRates` | 3 s | 0.2 ms, 2 to 4 ms elsewhere | Filters every track for one not yet looked at |
| `sayPlaying` | 4 s | under 1 ms | Tells other windows whether this one plays |
| The playing place, and the end watch | 5 s | 1 to 2 ms | While playing, writes the place to storage. In a browser, while on screen, also writes a small record to localStorage every time, playing or not |
| `sharedAwakeCheck` | 5 s | under 1 ms | Whether to start screen-off syncing (phones and tablets) |
| Desktop watch (`p37_watch`) | 20 s | one call | Desktop app: what the shell saw |
| Backup indicator | 60 s | 3 to 4 ms; 12 ms in a shared library | Makes fingerprints of the whole library to choose a label (2.5) |
| "Still playing" line | 60 s | none unless hidden and playing | One log line |
| Sync round | 3 min | section 2.3 | Shared libraries |
| The receiving pass | 30 s | section 2.2 | Shared libraries, while any track is still on its way |
| "Still running" line | 10 min | one log line | Shared libraries |
| Undo's old steps and kept files | 1 h | small | Lists the keys in `state`, deletes what's over 36 hours old |
| Files tidy | 6 h | not measured | Folder libraries, the desktop app |

**All of them together: about 185 a minute, 5 to 35 ms of work a minute.**
In the desktop app the watch adds three calls a minute. What the whole page
does, left alone on Playing with nothing playing:

| | The main thread busy, each minute | Pieces over 50 ms | Requests a minute |
|---|---|---|---|
| Not in a shared library | 0.02 s (Library 0.12 s, Edit Playlists 0.04 s) | none | none |
| The same, the first-run glow on (2.1) | 2 s (Library 10 s) | none | none |
| In a shared library, 400 tracks still on their way, the library in the browser's storage | 0.5 to 0.6 s | 4 in 200 s, the longest 0.4 to 0.5 s | 6 to 7 |
| The same, the library kept as files | 1.3 to 1.7 s | 1 to 5 in 130 s, the longest 0.5 to 0.6 s | 4 to 7 |

So what makes the idle page busy is the glow, the sync round (2.3) and the
receiving pass (2.2). The timers are a small part of it.

### 1.2 Running while something goes on

| Job | Every | While |
|---|---|---|
| Start watch | 500 ms | the start, up to the library being read |
| `saveSlowCheck` | 5 s | a save is waiting or running |
| Converter watch; conversion watch | up to 5 s; 1 s | the converter works; a conversion runs (it stops if playing starts) |
| Settings refresh | 4 s | Settings is open on Backups or File conversion |
| Dialog queue | 150 to 300 ms | a dialog waits its turn behind another |
| "Has the dialog closed?" | 700 ms | five places wait this way for a person to answer (2.14) |
| "Has the sync round ended?" | 250 ms, up to 10 s | Review changes, Choose what to sync and History opening (2.6) |
| Transfers held | 2 s | sending and receiving wait for playing to stop, for Review, for a file picker (2.18, since 2.8.015), or for receiving to go first |
| Screen-off syncing | 5 s | a phone or tablet syncs with its screen off |
| Sound interrupted | 2 s | a call or Siri has the sound |
| Silence | every frame on screen; the silence clock and the silent loop off screen | a silence runs |
| Waveform and times | about 4 times a second | a track plays, on screen or not (2.16) |
| Redraws | one frame, after a press is let go | something asked for one (2.7.036's gate) |
| Splitter, drags, Library's table | every frame | while used |

Each runs only while its reason lasts. The two "has it…?" rows ask by
clock what an event could tell them; they're a matter of tidiness (Part 3),
not load.

### 1.3 At the start

**Before the screen is drawn,** the start waits for each of these in turn
(`init`). The start watch, which says "waiting on…" after 8 seconds, stops
once the library has been read; nothing watches the rest.

| Step | Waits for | Limit |
|---|---|---|
| The shell, the libraries, the folder, its name, places, permission | the desktop app; in Chrome, sometimes a person's answer | the start watch (8 s, then it says so) |
| Opening storage, reading the library | storage | the start watch |
| `loadBackupInfo` | storage | none |
| `snapshotLegacyTagTracks` | **the library record read whole a second time,** to compare one number (2.11) | none |
| `restoreSession` | the track that was playing: its record; **a download if it hasn't arrived** (2.11); in a browser, an MP3 that's turned up read whole and copied | none |
| `loadHelpTopicsFromJson` | **`help.json` from the network** on the website (2.11) | the browser's own |

**After it,** on their own timers, whatever the person is doing:

| After | Job |
|---|---|
| at once | the backup check; the check for a newer page; the first-run questions |
| 1.5 s | the offer to remove a browser's copy of a library the app now keeps |
| 2.5 s | desktop app: `placeRefs` (a read of every track's record). In a browser: the Install guide carried on, if it was left part-way |
| 3 s | the first sync round; the device's settings mirrored to the app |
| 4 s | the M4A repair's flag looked at; the folders used in place |
| 8 s | `reconcileFileSizes`: every track's stored size. Agreed on 20 Nov to come out; still here |
| 15 s | what this device can play (once per device) |
| 20 s | folder libraries: the tidy, the recordings' names, the playlist files. The spare copy of the library. The converter fetched, if the settings need it and it isn't here. Drive's account note |
| 60 s | conversions left unfinished |
| 90 s | desktop app: the check for a newer app |

A dozen timers, each delay chosen by hand when its job was added.

### 1.4 Set off by events

| Event | What follows |
|---|---|
| A save that changes the library | A fingerprint of the library; the record written; Undo's copy and comparison; the indicator's fingerprints; then the backup check (4 s), a sync round (8 s), the recordings' names (2.5 s) and the spare copy (up to 3 min). Measured here: 0.2 s for a renamed playlist, 0.8 s at ×4 |
| Any change in the sync's status (each file sent or received, each piece of a big one) | The backup indicator worked out again (2.5); the status bar's line |
| The window shown | A sync round in 1.5 s; the wake lock asked for; a save tried again if saving was failing |
| Back online | A sync round in 1.5 s |
| A line in either log | The whole log written to localStorage; in the desktop app, also to a file a second or two later |

### 1.5 Which waits have an end

| Wait | Limit |
|---|---|
| A request to the shared library (`fetchWithLimits`) | 30 s for an answer, 60 s of silence in a body (2.7.009) |
| Any other request: `help.json`, the update checks, Send feedback, the converter's version | **none** |
| The converter | 2 minutes without a word (2.7.003) |
| A save | none, but watched: said at 30 s and 2 minutes (2.7.002) |
| Quitting behind a save | asks at 10 s (2.7.001) |
| A backup folder's operations | 60 s, more for big files |
| Storage (IndexedDB, the files, the shell's calls) | **none** |
| A lock that waits (13 of the 18; the other five skip a turn when busy) | **none** |
| Review changes and Choose what to sync, loading | 90 s |
| Play's own read of the recording | **none** |
| A track not here when Play is pressed | 3 s |
| A press, before a redraw may replace what's under it | 10 s (a drag 60 s) |
| The start, before the version counts as failed | a minute (2.11) |

## Part 2: findings

Each says what it is, how it's known, what it risks and a fix. The order of
the fixes is at the end.

### Quiet when idle

**2.1 The first-run glow never stops by itself (measured here).** A new
device's Play, Import / Export and Display buttons glow (`firstGlow`, an
endless animation) until each has been pressed once (`applyFirstGlow`). Play
and Import get pressed. Display may never be: on a dedicated iPad that
someone else set up, nobody opens that menu.

| Screen, left alone | Glow on | Glow off |
|---|---|---|
| Playing | the main thread busy about 2 s of each minute | 0.02 s |
| Library | about 10 s of each minute | 0.12 s |

The animation changes a shadow, which the browser repaints every frame, on
the page's own thread. It is about a hundred times everything else the idle
page does. None of kr37's devices still glows (1 Dec); a new device does
until its three buttons have been pressed.
- **Risk to the goals:** 4 (a device kept warm for nothing), and on a slow
  device a little of 2.
- **Fix (decided, kr37, 1 Dec: "stop after 24 hours"):** the glow ends for
  good 24 hours after the first run, pressed or not.
- **Risk of the fix:** none to behaviour.

**2.2 Tracks still on their way are asked for every 30 seconds, for ever
(from the code; measured here; from the reports).** When a receiving pass
ends with anything still waiting (the device that has it hasn't sent it, or
is away), it runs again 30 s later (`sharedRetryTimer`), with no slowing
down. Each pass, playing or not:
- asks the server for the list of every file the library holds (on Google
  Drive, three complete listings of its folders: about nine requests for a
  library this size);
- reads each waiting track's record from storage (twice, in a library kept
  as files);
- **since 2.8.003,** in a library kept as files (the desktop app, a folder in
  Chrome), looks through the library's folder for a recording of each waiting
  track (`sharedLinkKeptRecordings`), every pass, though nothing has changed
  since the last;
- and writes a line in the sync log each time (2.8.003; in its present form
  since 2.8.010): "not found in this library's folder, so downloaded: 400
  recordings…". Nothing was downloaded. The sync log keeps 300 lines, so in
  two and a half hours nothing else is left in it. In the desktop app each
  line also rewrites the log's copy in the library's folder.

Measured here with 400 waiting, the library kept as files: a pass took 1.3 s
with the main thread busy 0.35 to 0.4 s; at ×4, 4.6 s and 1.2 to 1.3 s.
That's the page busy 0.8 s of every idle minute here and 2.5 s at ×4, with
one or two requests each half minute. (In a library kept in the browser's
storage, without the look on disk: 0.1 s a pass, 0.3 s at ×4.) kr37's
MacBook is in this state ("receiving 2144 files, 403 still on their way",
report 2026-11-30-154625-2db49e). A Center's device is in it whenever
another device has tracks it hasn't sent.
- **Risk to the goals:** 4, and 1 and 2 on a slow device during a puja (the
  pass doesn't wait for playing to stop; only the files do).
- **Fix:** (a) a waiting track is looked for on disk once, and again only
  when the library's folder has changed or Sync now is pressed; (b) passes
  come every 30 s only for ten minutes after a file last arrived or a new
  version came, and after that once with each sync round (every 3 minutes),
  until something arrives or Sync now is pressed; (c) the log line is
  written once, when its count changes, and says "not found in this
  library's folder, so they wait for the device that has them".
- **Risk of the fix:** after ten quiet minutes, a track that becomes
  available is fetched up to 3 minutes later than now. (The sending device
  saves the track's details first and sends its recording afterwards, so
  no new version announces the recording: only asking finds it.) Touches
  receiving (docs/notes/sync.md).
- **Not touched** (kr37, 1 Dec, who values joining a big library anywhere,
  choosing a playlist, pressing Get them now, and playing it within a
  minute): Get them now fetches each of the playlist's files itself, at
  once (`sharedFetchTracksNow`), and a first pass after joining fetches
  whatever the shared library has. Only the passes that come back with
  nothing they can fetch are slowed.

**2.3 A sync round that finds nothing new does the whole round (measured
here; the first report's 2.17, confirmed).** The server answers "not
modified", and the round still reads the list of files still to come and the
base from storage, lists every stored recording, builds this library's
document, makes two fingerprints, merges three copies, compares them, and
**writes the base back to storage, unchanged.**

| | Took | Main thread busy | Longest single piece | Requests |
|---|---|---|---|---|
| Here | 0.45 to 0.55 s | 0.6 to 0.8 s | 0.3 s | 4 to 6 |
| At ×4 | 1.8 to 2.1 s | 2.0 to 2.4 s | **1.3 to 1.4 s** | the same |

Every 3 minutes, 8 s after a save and 1.5 s after the window is shown,
while playing too. kr37's samples on his MacBook (26 Nov) had the same 0.7
s.
- **Risk to the goals:** 1 and 2 (a piece of over a second is a tap that
  waits, or the next track starting late), 4.
- **Fix:** when the server says "not modified" and this library's
  fingerprint is the one the last finished round left (`sharedSyncedFp`
  holds it), the round ends there: one request, one fingerprint. kr37 asked
  on 26 Nov for this to be "a careful step of its own", since it touches how
  libraries stay in step.
- **Risk of the fix:** a round skipped that should have run. What a round
  does besides merging has to be listed first and kept: files queued whose
  audio isn't here, uploads started, Drive's settling of two saves, the
  brake's state.
- **Gone through again (6 Dec, "Cleanup 9f"), before it's built:**
  - **"Nothing changed here" can't be `sharedSyncedFp`.** It is
    `libraryFingerprint()`, made for the backup reminder: names, artists,
    albums, track numbers, file name, size, artwork yes or no, length, the
    tree. A sync carries more (`syncTrackForDoc`, the policy, the keepers):
    a new picture for a track that had one, a replaced recording of the
    same size (`audioRev`), loudness, `fileTags`, `formatPolicy`,
    `backupKeepers`. With it, such a change would wait unsent until
    something else changed. Use the save's own hash of the whole library
    (`lastLibraryHash`, `libraryHashOf`), which costs nothing more; a
    waveform made here then counts as a change, which only means a full
    round.
  - **The list of stored recordings is a repair, not a step of the
    merge.** `sharedFindAbsentAudio` notes tracks with no recording here;
    one still missing at the next round is put on the list to fetch
    (`sharedQueueAbsentAudio`). That catches a recording gone from the
    device itself (a file deleted from the folder, storage cleared), which
    doesn't change the library. Keep it in a round that ends early, or run
    it less often (at the start, on screen again, Sync now, every few
    rounds).
  - **Run first, whatever the answer:** `sharedRefreshPending` (another
    window's fetches) and `sharedDriveSettleBase`. On Drive "not modified"
    goes by the version's number, so two devices that saved the same
    number get it, and only the settling notices; if it changes the base,
    the round goes on in full.
  - **Never ends early:** Sync now (`opts.force`), `opts.useShared`, the
    brake's "put them back" (`sharedBrakeKeep`), no base yet (joining),
    Review changes mode (its own branch, left as it is).
  - **Still done at the end of one that does:** the status
    (`lastSyncAt`, "Last synced"), `sharedDownloadPending` and
    `sharedUploadInBackground` (how a failed upload is tried again), and
    the "checked: nothing new" line.
  - **When something did change,** here or there, the whole round stays:
    the three copies (the last agreed version, this device's, the shared
    library's) are how both sides' changes are kept.
- **Built in 2.9.005 (6 Dec, "Cleanup 9g"),** as gone through again:
  `sharedRoundLeft` (the version, the save's hash, the merge's choices),
  `sharedNothingChanged`, `sharedEndEarly`; the repair kept in every
  round, its base read only when a track is still to be listed. Two more
  things, found while testing: an early end also takes the library's
  fingerprint as synced again (`sharedSyncedFp`), as a full round with
  nothing new did, or a recording received (which moves `storageRev`
  without a save) kept "In sync" from coming; and the hash a round leaves
  is the library as it merged it (or as `sharedApplyDoc` brought the
  result), not as it is at the end, or an edit saved while the round
  finished counted as sent. docs/history/2.9.md, 2.9.005.

**2.4 The sync document copies every waveform, then throws the copy away
(measured here).** `syncTrackForDoc` copies a whole track, its 720-number
waveform included, by turning it into text and back, and then deletes the
waveform from the copy (waveforms aren't shared). For 2,800 tracks that's
two million numbers written out and read back for nothing.

| Building the document | Here | At ×4 |
|---|---|---|
| As now | 190 ms | 730 to 830 ms |
| Leaving the waveform out before copying | 23 ms | 100 ms |

Used by every sync round that does merge, by Review changes, History and
joining.
- **Fix:** leave the device's own fields out before the copy, not after.
  One function; the engine's tests cover the result, which must be identical.
- **Risk of the fix:** very small.

**2.5 The backup indicator makes up to five fingerprints of the whole
library each time it's worked out (from the code; measured here).**
`updateBackupIndicator` asks `libraryNeedsBackup`, `sharedCoversLibrary` and
`syncStuck` (twice), and each makes its own `libraryFingerprint`. In a
shared library, that's 12 to 16 ms here and 50 to 95 ms at ×4. It runs
every minute, at every save, and **at every change in the sync's status:
each file received or sent, each piece of a big file.** During a first
download of 2,000 files on an iPad, the heaviest hour that device will
have, that's 2,000 times.
- **Fix:** the fingerprint is made once when the library changes and kept
  (a save already knows when), and everyone asks for the kept one.
- **Risk of the fix:** small, if "the library changed" is taken from the same
  place the save takes it.

### A press is answered at once

**2.6 Review changes and Choose what to sync show nothing for up to 10
seconds (from the code).** A press closes Settings, then waits for a sync
round under way to end (looking every 250 ms, for up to 10 s), and only then
makes its page. History makes its page first, and waits behind it.
- **Fix:** the page opens at once, saying "Looking…", as History does.
- **Risk of the fix:** none.

**2.7 Send feedback (from the code; from the reports).** After Send, the
dialog stays up saying "Sending…" until the server has answered. Three
things are waited for, none with a limit:

| | From the 94 reports |
|---|---|
| Making the logs' text on the device | too short to see |
| Getting the report to the server | 1 s in the middle. **17 to 22 s** for the three of 29 Nov from the MacBook on the hotspot while it was sending big files, 10 s for one of 30 Nov. (Four from the Surface show 10 to 11 s every time, which is likely its clock) |
| The server: storing it, mailing it, then **filing each file on GitHub, one request each, before it answers** | 4 s in the middle, 12 s at most |

So every Send takes about 5 seconds for a reason the person has no use for,
and on a connection busy with sending files, most of a minute: kr37's
minute was on the hotspot, the MacBook still sending and receiving after
its library had been lost (1 Dec). The request isn't one of the sync's own,
so "sending gives way to receiving" (2.8.011) doesn't make room for it.
37player.com answers by HTTP/1.1 (kr37, 1 Dec), where a browser allows six
connections to one server at a time. The page's own transfers use up to
four (one file received, three sent), so a report normally gets one of the
other two: the slow connection is the cause, not a queue for a connection.
- **Risk to the goals:** 2.
- **Fix (changed after kr37, 1 Dec, and agreed):** the dialog stays up
  until the report is known to be sent or not, as now. kr37: "I value any feedback that
  others would send… The present method makes it very clear whether it got
  sent or not. If we make the dialogue disappear instantly, they may not
  know that the feedback actually didn't send properly." So this is an
  exception to "a dialog closes first, then does its work": here the
  answer is what the person is waiting for. What changes is the wait:
  (a) `feedback.php` answers as soon as the report is stored, and mails and
  files it afterwards (about 4 s off every Send); (b) sending and receiving
  files pause while a report goes; (c) a limit of two minutes, after which
  the dialog says it wasn't sent, with the message still there and Send to
  try again (a failure already does this); (d) the dialog says from the
  start that this can take a moment on a slow connection. (b) is a named
  hold since 2.8.015: "feedback" beside "picker" (2.18).
- **Risk of the fix:** small. (a) is on the server: kr37 deploys it.

**2.8 Work that goes through the whole library, on the main thread (measured
here; the first report's 2.2).** What a press can find itself behind:

| Piece | Here | At ×4 |
|---|---|---|
| A sync round, nothing new (2.3) | 0.3 s the longest | 1.3 to 1.4 s |
| A save after one playlist was renamed | 0.2 s | 0.8 s |
| The library's fingerprint for a save (`libraryHashOf`) | 7 ms | 25 ms |
| Undo's copy of the library, as text | 13 to 18 ms | 70 ms |
| The sync document (2.4) | 190 ms | 730 to 830 ms |
| A merge of three equal documents | about 90 ms more | about 330 ms more |
| The library record read (2.11) | 165 ms | 460 to 520 ms |

Not measured: taking in another device's changes, which copies every track,
makes an Undo step (since 2.8.004), saves and redraws. The Pixel's 26
seconds of 27 Nov (report 2026-11-27-160847-a161b2) came just after one.
- **Fix:** 2.3, 2.4 and 2.5 take the regular ones away. What's left happens
  when something really changed, and the record (2.9) will say how long it
  takes on real devices before anything more is built.

**2.9 No record of a slow press or of a busy page, where it's needed most
(from the code; the first report's 2.7).** The desktop app's shell notes
when its window didn't respond for over 2 seconds. A browser has nothing of
the kind, so an iPad's or a phone's report can't show that the page was
busy, or that Play was pressed and took 20 seconds. 2.7.036 added a line for
a slow background redraw; that's all.
- **Fix:** two additions to the playback log, as the first report proposed.
  A press of Play, Pause, Next, Previous or a row writes a line only when it
  took over a second to take effect. And a watch, once a second while the
  window is on screen, writes a line when it ran over a second late, with
  what was under way (the save's step, the sync's, the status bar's jobs).
- **Risk of the fix:** none to behaviour. It comes early, because the numbers
  in this report are Chrome's on a server, and kr37's devices are WebKit.

**2.10 Play reads storage at the moment of the press (from the code; the
first report's 2.4, unchanged).** A row pressed, or Next, reads the
recording's record and its first byte before the player gets it, with no
limit. "Ready ahead" covers the move on at a track's end, not a press.
- **Fix:** a limit on that read (2.13), after which it says the library's
  storage isn't answering.

### Nothing waits forever

**2.11 The start (from the code; from the reports).** Four things about the
first draw, and one after it:

- **The library is read twice.** `snapshotLegacyTagTracks` reads the whole
  library record again, waveforms and all, to compare its revision number
  with the one just loaded. Measured here: 165 ms, about 500 ms at ×4, of a
  start that draws its screen at 0.6 to 0.9 s. In the reports, kr37's
  MacBook (2,791 tracks) has read the library by 1.5 to 2.3 s and draws the
  screen at 2.6 to 4.0 s; his T470 has read it by 9.1 s and draws at 15.4
  s. The files store already has a way to read just the number
  (`rootRevQuick`).
- **`help.json` is fetched from the network, with no time limit, before the
  screen is drawn** (the website; the service worker passes it straight to
  the network). With no connection it fails at once. On a connection that
  accepts and doesn't answer, the screen waits for the browser to give up.
  kr37 asked (1 Dec) why it's fetched at all, and he's right that it
  needn't be: it dates from the earliest versions, when the help lived
  only in that file ("a development-time override", the code still says).
  Since then `help/generate_help.py` writes the same topics into the page
  and into `help.json` in one run, so the page always carries the help
  that goes with it, and a newer page brings newer help.
- **The track that was playing is fetched, if it hasn't arrived, before the
  screen is drawn,** whatever its size (`restoreSession`, through
  `getAudioUrl`, which has no limit; pressing Play on the same track waits 3
  seconds at most). kr37 asked (1 Dec) why a track that was already
  playing would be downloaded. Nearly always it isn't: its recording is on
  the device, and the start only hands it to the player. A download
  happens only when the item last queued is one whose recording is "still
  on its way": a playlist queued before its files arrived, or a library
  whose recordings were lost and are being fetched again (kr37's MacBook
  after 29 Nov).
- **A slow start is taken for a bad version.** The page tells the service
  worker (or the desktop app) "started" when the screen is drawn. Without
  that within a minute, the version is put aside and the one before it
  opens, when this was the new version's first start (the watchdog at the
  top of the page; `pages.rs`, a minute without progress or ten in all).
  Storage that doesn't answer counts as started
  (`openStorageNotResponding`). A slow network, a download, or **a question
  nobody answers for a minute** (the folder's permission in Chrome; in the
  desktop app a library question, inferred) doesn't. Three starts in the
  reports took 29, 38 and 52 seconds to draw (a friend's MacBook on 2.2.x
  and his iPad mini on 2.4.003, 12 to 18 Nov, with 13 to 16 tracks; why
  isn't known, and those versions are old). So a start near the minute
  does happen.
- **And after the draw,** the timers of section 1.3, with the 8-second size
  check still among them.
- **Risk to the goals:** 3, and stability: an update refused for a reason
  that had nothing to do with it.
- **Fix:** (a) the second read becomes a read of the number; (b) the page
  stops fetching `help.json` (after kr37's question, 1 Dec; agreed; the
  file can go on being written for now, and `sw.js` left as it is); (c) the
  session's track is put back without waiting for a download: if its
  recording isn't here, the item is still the one queued, and Play fetches
  it as Play does anywhere (3 seconds, then "still coming"); (d) a question
  open, or a fetch under way, during the start counts as progress, not as
  a failed start; (e) the 8-second size check comes out, as agreed.
- **Risk of the fix:** (a) to (c) and (e) small. (d) is the watchdog, which
  exists to rescue a broken update: its change has to keep that, and its
  test (`swfallback`) with it.
- **Found since (6 Dec, "Cleanup 9f"): time off screen.** The Pixel's
  slow starts (report 2026-12-06-220451) were mostly time Chrome held the
  page out of sight. On 4 Dec a reload began at 3:52:08 while 37 Player
  was behind another app; "app back on screen" came at 3:52:32 and the
  screen was drawn about 12 s later, "34.0 s" in all, of which kr37 saw
  12. On 6 Dec (28.1 s, a fresh open, no line for the screen) neither the
  start watch's 8 s line nor the busy watch wrote anything, so the page
  wasn't running then either; kr37 doesn't remember waiting. The
  watchdog at the top of the page is a 60 s `setTimeout`, and its time
  goes on while the page is held: a new version's first start that
  begins in the background (an update's reload while another app is in
  front) and is held over a minute could be taken for a failed version
  the moment it's shown. So (d) also: **time off screen doesn't count**
  (the watchdog waits while `document.hidden`, and counts again from
  zero, or from where it was, when shown).
- **(d) built in 2.9.006 (6 Dec, "Cleanup 9g").** The watchdog at the top
  of the page counts its minute only while on screen with no question
  open (the dialogs' backdrop shown), going on from where it was when
  shown; ten minutes on screen in all, questions included, is still a
  failed start, as the shell's `START_TOTAL_MS` is, so a broken version
  can't stay behind a question nobody can answer; each half-second
  counts 2 s at most (a computer asleep isn't counted). In the desktop
  app a question open counts as progress for the shell
  (`startWatchBegin`'s tick calls `desktopStartProgress`). "A fetch under
  way" needed nothing: since 2.8.013 the start waits on no request from
  the network, and the shell's calls were already progress. The ways out
  of 2.8.033 are as they were. docs/history/2.9.md, 2.9.006.

**2.12 Requests with no time limit (from the code).** The sync's requests
have had limits since 2.7.009. These don't: `help.json` (2.11), the three
checks for a newer version, Send feedback (2.7), the converter's version
file, the starter track.
- **Fix:** they go through the same limits (`fetchWithLimits`, or a small
  version of it for requests that aren't the sync's).

**2.13 The first report's waits, still as they were (from the code).**
Checked again in 2.8.011; each still stands:
- **Storage has no limits** (its 2.8): after the start, a storage call that
  never answers holds whatever waits on it. Saves are watched; Play's read
  isn't.
- **A sync round that never ends stops syncing until a reload** (its 2.9):
  `sharedSyncRunning` stays set, and the next round is only set up when this
  one ends.
- **The desktop watch's chain ends if one call never answers** (its 2.10).
- **Watches that count with the wall clock misfire after sleep** (its
  2.11): the converter's "stopped answering" and "saving has taken 2
  minutes".
- **Locks that wait** (its 2.12): 13 of the 18. The library's own write lock
  matters most: every write in a library kept as files goes through it.
- **Edit Playlists' preview waits for the player with no limit** (its 2.13).
- **Fix:** as the first report said, smallest first: Play's read gets a
  limit; a sync round with no progress for 10 minutes is given up and the
  next set up; a watch doesn't count time it slept through; a lock waited on
  for over a minute is logged with its name.

### Simple and manageable

**2.14 One question, asked by clock in a dozen places (from the code).**
"Has the dialog closed?" is asked every 700 ms in five places, every 300 ms
in the dialog queue, and again by timers of 4 and 5 s that put their own
work off. "Has the sync round ended?" every 250 ms as three screens open.
"Is anything playing?" every 0.5 to 2 s in five. Each was written where it
was needed.

**2.15 Jobs that run by clock and needn't (from the code).** They cost
nothing measurable (1.1). Each is still one more thing that runs, with a
rule of its own:
- the two scans look for work that only appears when a track arrives, is
  converted or is replaced;
- the "library not loaded" check runs every 1.5 s in every session, for a
  flag that's set in almost none. (It's set when the library comes back
  empty on a device that had one: a browser that cleared its storage. kr37,
  1 Dec: it has happened on a full iPad, rarely. The check stays; it only
  needs to run once the flag is set);
- the level watch runs every second whether or not anything goes through
  Web Audio, and since 2.7.040 MP3s don't;
- `sharedAwakeCheck` runs every 5 s, and is also called on each event that
  could change its answer;
- the backup indicator's minute is only for "sync stuck for three days".

**2.16 The waveform is drawn about four times a second while playing, also
off screen (from the code; the first report's 2.16, unchanged).** And its
canvas is asked for in a way that keeps it off the graphics chip in Chrome
(`willReadFrequently`), though nothing reads it back.
- **Fix:** not drawn while the window is hidden; drawn once when it's shown.

**2.17 Small writes on a clock (from the code). No fix proposed.** In a
browser the end watch writes its record every 5 seconds while on screen,
playing or not. While playing, the place is written every 5 seconds, which
in a library kept as files is a file replaced through the library's write
lock each time.
- **Left as it is (after kr37's question, 1 Dec, whether a fix would get in
  the way of carrying on at once where it stopped):** it won't be touched.
  The place written every 5 seconds is what lets 37 Player carry on from
  where it was after it's closed for any reason, and that stays exactly as
  it is. The end watch's record is a different thing (how the page knows at
  its next start that it ended unexpectedly), and its 5 seconds are part
  of how it tells a page that ended from one still open; writing it less
  often would mean changing that test, for a saving of 1 to 2 ms a minute.

### Found since (2 Dec)

**2.18 A file picker during a catch-up (from the reports; from the code;
built in 2.8.015).** On kr37's MacBook, with recordings being received,
Add audio files' choice never reached the page, and once the window took
no clicks after Cancel (scrolling still worked); with nothing being
received it worked (reports 2026-12-02-224444-927573, -224846-577645,
-225234-c74da6; 2026-11-29-145201-828c22 the same). kr37, 2 Dec: "The
page should be responsive to the user, and background processes of
syncing should behave themselves." Not seen in this audit, which looked at
the page's own thread in Chrome. Four causes were found; the page's two
are built:
- **Inputs nothing held (fixed).** Five pickers were `<input>`s made in
  code and never put in the page: Edit Playlists' Choose files… and
  Choose a folder…, Playing's drop zone, Import → Files and Replace audio
  file. WebKit can collect such an input while its picker is open, more
  likely while received pieces keep it busy, and the choice goes nowhere
  (inferred from the code; WebKit wasn't run). Settings → Backups' Check
  my backup files was the same in another way: its input is in a section
  redrawn every 4 s while open (1.2, "Settings refresh"), so it was
  replaced under its open picker. Replace audio file's promise also never
  settled on Cancel (goal 3).
- **Transfers didn't give way (fixed).** Sending and receiving paused only
  for playing and Review changes, so the pieces kept coming with a picker
  open, on the same main thread in the desktop app.
- **The app's part (built, shell 2.8.1, build 97d):** the shell showed
  WebKit's picker with `runModal()` inside WebKit's own callback
  (vendor/wry, `run_file_upload_panel`), an app-wide modal loop that fits
  a window that scrolls but takes no clicks; now a sheet on the window. And
  wry read each `fs_write` body 128 bytes at a time on the shell's main
  thread (AUDIT-boundaries.md 1.1); now 1 MB at a time, and how long each
  write takes goes into the playback log (2.8.017), to decide whether the
  shell should receive recordings itself. The shell's folder chooser was
  a sheet already.
- **Risk to the goals:** 2 (a choice lost, a window that takes no
  clicks), 3.
- **Fix (built, 2.8.015):** (1) every picker goes through one helper,
  `pickFiles`, which puts its input in the page's body and keeps it there
  until it answers or is cancelled; the artwork pickers and Check my
  backup files use its input too; Replace audio file finishes on Cancel.
  (2) Sending and receiving wait while any picker is open, Chrome's folder
  chooser and the desktop app's own included (`pickerHeld`): a named
  reason in `sharedTransferHold`, "picker" (`sharedHoldSet`). It's let go
  on the answer, a cancel, the window's focus coming back or a press in
  the page, and after 3 minutes whatever happens. The status bar says
  "paused while you choose a file or folder". **Fix 4 (b) uses the same
  shape:** "feedback" is one more name, with its words in
  `SHARED_HOLD_WORDS`, set when a report starts going and cleared when its
  answer comes, its limit the dialog's two minutes.
- **Risk of the fix:** small. Older WebKit has no cancel event, so there a
  picker cancelled without the window losing focus (an iPad before
  iPadOS 16.4, inferred) holds transfers for the 3 minutes, or until the
  next press. A piece already under way still finishes, so the shell's
  main thread is busy for that piece (the build's fixes).

### What was looked at and found sound

- **Playback's own timing:** the silence clock, the silent loop, the bridge
  between items (15 s at most), "ready ahead", the pause hold (30 minutes),
  the clock held for the sound. Each has an end, and none depends on a
  background job.
- **The redraw gate** (2.7.036): a press holds a redraw; a lost release can
  only delay one.
- **The sync's network limits** (2.7.009, 2.7.016, 2.8.011).
- **Every repeating timer is either stopped when its reason ends or is one
  of the fifteen in 1.1.** None is started twice; none grows in number as
  the page stays open.
- **The save path's watches** (2.7.002) and the converter's (2.7.003).

## Part 3: centralising

kr37 asked whether one place for the timers would help, and said a bigger
refactor is acceptable "if there's a benefit and not too much risk".

**The first report proposed one scheduler** that every background job goes
through: a table of jobs, one at a time, presses first, sleeping until the
next is due, with about twenty jobs moved into it one by one.

**This report's judgement: build less.**
- The measurements don't support it for load. The timers cost 5 to 35 ms a
  minute. Nearly all of the page's idle weight is four things (2.1 to 2.4),
  none of which a scheduler would have caught, and each of which has a small
  fix of its own.
- The five incidents the first report lists were each a job doing
  library-wide work under a lock or on the main thread. A scheduler would
  have started them at a better moment. It wouldn't have made them short.
- Moving twenty working jobs is the kind of change that brings its own
  faults, in a player whose first need is to be stable.
- What a scheduler does give is real, though: one place that lists what
  runs, and one set of rules. That can be had with much less.

**Three small homes instead:**

1. **After the start.** One list of the start's jobs, in order, run one
   after another once the screen is drawn and the first press has been
   answered (or 20 seconds have passed), each stepping aside while something
   is pressed or a track is starting. It replaces the delays of 1.3.
2. **Housekeeping.** One call, on one timer of a few minutes, for the work
   that really is periodic and slow: Undo's old steps (hourly), the files
   tidy (6 hours), the logs to the shared library (half an hour), the
   keeper's note (12 hours), the "still running" line, "sync stuck". Each is
   a line in a table (its name, how often, when it last ran), run one at a
   time, never while playing or pressed, its error logged with its name.
   This is the "one home for periodic work" kr37 decided on 31 Oct, and
   where Drive's tidy and the shares' clean-up go when they're built.
3. **"When it's free."** Whatever waits for something is told when it
   happens, in place of looking every so often (the loops of 2.14 and the
   "transfers held" row of 1.2). Three things are waited for: a dialog
   closing, a sync round ending, and playing stopping. kr37 (1 Dec) asked
   for exactly this for dialogs, and described it for playing: sending and
   receiving say they want to go, wait without looking, and are told the
   moment playing stops. It is simpler than checking, on two conditions:
   - **One place announces each.** Dialogs already close in one place
     (`closeModal`, which has a list of things to call). Playing starting
     and stopping is already announced to other windows the moment it
     happens (`sayPlaying`); the same call tells this window's waiters. A
     sync round ends in one place.
   - **A slow look stays as a safety net,** every 30 seconds or so while
     anything waits. A missed announcement would otherwise be a wait with
     no end (goal 3), and one case has no announcement at all: another
     window that was playing and was closed mid-track simply stops being
     heard from.

   This is a notice board, not a scheduler: it doesn't run the jobs or
   order them, it only wakes whoever is waiting.

**And fewer clocks.** The jobs of 2.15 stop being timers: the scans run when
a track arrives, is converted or is replaced, and once after the start; the
flag checks run only while their flag is set; the level watch only while a
track plays through Web Audio.

**What stays as it is:** playback's own timing; the sync round's chain (with
the watch of 2.13); the small delays in the screens; the limits on waits.

After that, the list of what runs by clock is: the place while playing (5
s), `sayPlaying` (4 s, and only while playing), the desktop watch (20 s),
the sync round (3 minutes), the receiving pass while tracks wait (every 30
s at first, then with the sync round), and housekeeping. Six, and one
table.

**If kr37 prefers the full scheduler,** homes 1 and 2 are its first two
pieces, so nothing here would be thrown away.

## Where this differs from the first report

The first (28 Nov, Opus 5.5, page 2.7.033) and this one (Fable 5.2, page
2.8.011) were made separately, the second without reading the first until
its own assessment was done.

**Both found:** the inventory of 1.1 and 1.2, nearly item for item; the
sync round that finds nothing new (its 2.17, here 2.3, with the same 0.7
s); library-wide work at each save (its 2.2); the crowded start and the
8-second size check (its 2.5); the scans looking for finished work (its
2.15); the waveform drawn while hidden (its 2.16); storage and locks with
no limits (its 2.8, 2.12).

**It found and this one didn't look for,** now checked and agreed: the chain
that ends when one step hangs (its 2.9, 2.10); wall-clock watches after
sleep (its 2.11); the preview's wait (its 2.13). They're in 2.13 here.

**It missed:**

| Finding | Why it matters |
|---|---|
| The glow (2.1) | The largest idle cost there is. It was in the page on 28 Nov; a count of timers doesn't see an animation |
| The receiving pass (2.2) | It listed "retries, 30 to 60 s, after a failure" as fine. They aren't after a failure: they're whenever a track waits. 2.8.003 then made each pass heavier, and gave it a log line |
| Send feedback (2.7) | kr37's own example. Needed the reports' times |
| What the start waits for before it draws (2.11) | It looked at the timers after the start, not at the start |
| A slow start taken for a bad version (2.11) | The same |
| Review changes and Choose (2.6) | |
| The waveform copies (2.4) | Why the document is slow to build |
| The indicator at every status change (2.5) | It saw the fingerprint each minute, not each file |
| Requests outside the sync with no limit (2.12) | |

**Judged differently:**

| The first report | This one | Why |
|---|---|---|
| The timers "wake the page several times a second all day… on an iPad each wake costs battery" (its 2.14) | Not a load | Measured: 185 a minute, 5 to 35 ms of work. An iPad wasn't measured, but the glow alone is a hundred times that |
| One scheduler for every job (its Part 3; fixes 3 to 6, 10 and 14) | Three small homes and fewer clocks (Part 3) | Above |
| The record first (its fix 1) | Third, after two fixes that need no measuring | Agreed that it comes early |
| "Do less" and "break what's left into pieces" for library-wide work (its 2.2) | Do less; measure before breaking anything up | Pieces add ways for the library to change between them |
| Jobs should ask "should I step aside?" between pieces (its 2.3) | Only the start's list and housekeeping need it | The jobs that are long enough to need it already watch (conversions), or wait for playing to stop (transfers, analysis) |

**Out of date in it:**
- **Its fix 2, the transport built once:** replaced by the redraw work
  (2.7.034 to 2.7.038, `PLAN-redraws.md`): a redraw now waits for a press to
  be let go (`pressHeld`).
- **MP3s no longer go through Web Audio** (2.7.040, 2.8.000), so "the player
  slow to start once routed through Web Audio" is rarer as a cause, and the
  level watch has less to watch.
- **2.8 added work:** what a sync brings in is an Undo step, which is one
  more copy of the library per change received (2.8.004); a brake's check
  before big removals (2.8.005); Drive's settling of two saves, one more
  request a round for a minute after a save (2.8.007); the look on disk in
  every receiving pass and its log line (2.8.003, 2.8.010); sending held
  while receiving goes first, a 2-second wait for up to an hour (2.8.011).
- **Its counts:** 181 `setTimeout` then, 190 now.

## Questions for kr37, answered (1 Dec)

1. **Is anything still glowing** on the devices in use? "No buttons are
   still glowing."
2. **Does 37player.com answer by HTTP/2?** No: `HTTP/1.1 200 OK`. What that
   means for a report is in 2.7: the page's own transfers leave two of the
   six connections free, so no change to the server is asked for.
3. **When Send took a minute, was the device sending or receiving?** "I
   believe there was syncing going on": the MacBook, on the hotspot, not
   yet recovered from its library being lost.

## The fixes, in order (agreed, 1 Dec)

Cheapest and safest first; the careful ones once the record is in.

| # | Fix | Finding | Goals | Size |
|---|---|---|---|---|
| 1 | The glow ends 24 hours after the first run | 2.1 | 4 | very small |
| 2 | The receiving pass: looks on disk once, slows down while nothing arrives, one true log line | 2.2 | 4, 1 | small; touches receiving |
| 3 | The record: slow presses and the busy-page watch | 2.9 | all, by showing them | small |
| 4 | Send feedback: the dialog stays until it's known; `feedback.php` answers first; transfers pause for a report; a two-minute limit | 2.7 | 2, 3 | small, and one on the server |
| 5 | The start: one read; `help.json` no longer fetched; no download before the draw; the 8-second size check out | 2.11 a, b, c, e | 3, 2 | small each |
| 6 | The sync document without the waveform copies | 2.4 | 2, 4 | very small |
| 7 | The indicator's fingerprint made once per change | 2.5 | 2, 4 | small |
| 8 | Review changes and Choose open at once | 2.6 | 2 | very small |
| 9 | A sync round ends early when nothing changed | 2.3 | 1, 2, 4 | careful, its own step |
| 10 | A start that waits on a person or the network isn't a failed version | 2.11 d | 3 | careful (the watchdog) |
| 11 | Limits: requests outside the sync; Play's read; a sync round's watch; watches that slept; waiting locks logged; failed rounds in a row on one counted line (8 Dec) | 2.10, 2.12, 2.13 | 3 | small each |
| 12 | Fewer clocks: the scans by events, the flag checks only while set, the level watch only while routed; fix 3's busy watch out, its slow presses kept (8 Dec) | 2.15 | 4, 5 | small each |
| 13 | The three homes: after the start; housekeeping; "when it's free" (a dialog closing, a sync round ending, playing stopping) | 2.14, Part 3 | 5 | medium, in three steps |
| 14 | The waveform not drawn while hidden | 2.16 | 4 | small |
| 15 | The preview's wait | 2.13 | 3 | very small |

After each, `tests/timing/run.sh` again; after 3, a few days of kr37's own
use and a report from the iPad and the MacBook, before 9.

### Built so far, and measured after

`tests/timing/run.sh` here before (2.8.011) and after (2.8.014), the same
computer, 2 Dec 2026. (Section 2 of the run after timed out once while
joining, under load; run again on its own it went through, and its numbers
are from that run.)

| Fix | Version | |
|---|---|---|
| 1 The glow ends 24 hours after the first run | 2.8.012 | The run's glow rows are unchanged, as they should be: its library's first run is minutes old |
| 5 a, b, c, e The start | 2.8.013 | The screen drawn at 0.6 s, against 0.8 s (2,800 tracks); e: the size check is Check library's sixth step, not removed, as agreed on 20 Nov |
| 6 The sync document | 2.8.014 | Below |
| Finding 2.18 (not one of the fifteen): every picker in the page; transfers held while one is open | 2.8.015 | Not measured by the run, which has no picker in it; tests/pickerhold.js checks it |
| 2 The receiving pass: looks on disk once, every 3 minutes after ten quiet minutes, one true log line | 2.8.028 | tests/receivepace.js and relink.js check it; a press, Get them now and a Choose still fetch at once (2.8.019, 2.8.020) |
| 3 The record: a slow press and a busy page, in the playback log | 2.8.029 | tests/presslog.js; the numbers come from kr37's devices |
| 4 Send feedback: the server answers first; files wait as the "feedback" hold; a two-minute limit; "can take a minute" | 2.8.030 | tests/feedback.js: the answer in 0.1 s with mail taking 3 s; feedback.php waits for kr37 to deploy it |
| 7 The indicator's fingerprint made once per change | 2.8.031 | tests/fpkept.js: ten updates with nothing changed make none |
| 8 Review changes and What's on this device open at once | 2.8.032 | tests/rvopen.js: the page in about 150 ms with a round under way |
| 9 A sync round with nothing new ends early | 2.9.005 | tests/earlyend.js; the run's numbers below |
| 10 A start held off screen or waiting on a person isn't a failed version | 2.9.006 | tests/watchdog.js, pageprogress.js; nothing for the run to measure (the watchdog runs only until the start) |
| 14 Playing's waveform not drawn while hidden; drawn once when shown; no `willReadFrequently` | 2.9.015 | tests/hiddenwave.js; nothing for the run to measure (it plays nothing) |
| 15 Edit Playlists' preview waits for its player at most 5 s, then goes on and logs it | 2.9.017 | tests/previewwait.js; nothing for the run to measure |
| 11, its added item: failed rounds in a row on one counted line | 2.9.020 | tests/failline.js |
| 11 Requests outside the sync have its limits (`fetchLimited`) | 2.9.021 | tests/outlimits.js |
| 11 The save and converter watches count time awake (`awakeNow`); locks waited on a minute are logged (`lockWait`) | 2.9.022 | tests/sleptwatch.js |
| 11 Play's read has 10 s (`playReadWithin`); past it nothing changes and a dialog says so | 2.9.023 | tests/playread.js |
| 11 A sync round with no progress for 10 minutes is given up (`sharedRoundBegin`) | 2.9.024 | tests/rounddead.js; the run's numbers below |
| 12 Fix 3's busy watch out; its slow presses kept | 2.9.035 | tests/presslog.js: a hold with no press logs nothing; the run's numbers below |
| 12 The "library not loaded" look only once its flag is set (`libraryNotLoadedHold`) | 2.9.036 | tests/notloaded.js |
| 12 The level watch only while a track plays through Web Audio (`levelWatchArm`) | 2.9.037 | tests/levelwatch.js; soundinterrupt and hookin pass |
| 12 The loudness and sample-rate scans by events (a recording written or found here, another window's change, once after the start), never on a clock (`scansSoon`) | 2.9.038 | tests/scanevents.js; crash, checkwave, analyzebar, waveforms, conv pass; the run's numbers below |
| 12, after: the scans on Playing too while nothing plays (kr37, 10 Dec), woken when playing stops | 2.9.039 | tests/scanevents.js; crash, checkwave |
| 12, after: old tracks' sample rates read by Check library, not the background scans (kr37, 10 Dec) | 2.9.040 | tests/scanevents.js, sizecheck.js |
| 13, home 1: the start's twelve jobs in one list (`startJobsRun`), after the first press or 20 s; its questions in the dialog queue | 2.9.046 | tests/startjobs.js; the run's numbers below |
| 13, home 1, after: the list in order of what matters, a wait for each job, conversions with no minute's wait; the M4A repair removed (eleven jobs) | 2.9.047 | tests/startjobs.js |
| 13, home 1, after: the 20 s and the press counted from the draw, not after the first job (it began at 25.8 s on kr37's MacBook, reports 2026-12-11-151010-a6e6cf, -154846-c47136, -155356-e24bb4) | 2.9.048 | tests/startjobs.js |
| 13, home 2: housekeeping, one call on one 5-minute timer (`housekeeping`), its table of five lines; heavy lines never while anything plays or is pressed | 2.9.051 | tests/housekeeping.js; the run's numbers below |
| 13, home 3: the notice board (`boardWhen`): what waits for a dialog, a round or playing registers its second part and nothing of it runs meanwhile; a 30 s safety net, only while something waits, that logs a missed report; `sayPlaying`'s and `sharedAwakeCheck`'s clocks gone | 2.9.055 | tests/board.js; the run's numbers below |

| | Before | After |
|---|---|---|
| Building the sync document (`sharedDocFromLibrary`) | 177 ms; ×4 713 ms | 21 ms; ×4 128 ms |
| A merge of three equal documents | 245 ms; ×4 1,183 ms | 95 ms; ×4 427 ms |
| A sync round that finds nothing new, the library in IndexedDB: the main thread busy, its longest piece | 717 ms, 389 ms; ×4 2,051 ms, 1,221 ms | 500 ms, 179 ms; ×4 1,498 ms, 761 ms |
| The same, the library kept as files | 579 ms, 235 ms; ×4 2,692 ms, 1,147 ms | 434 ms, 143 ms; ×4 1,608 ms, 683 ms |
| Left alone in a shared library, kept as files: busy each minute | 2.31 s | 1.81 s |

Run again on 4 Dec after 2.8.032 (fixes 2, 3, 4, 7 and 8), the same
computer:

| | Before | After 2.8.032 |
|---|---|---|
| A receiving pass with nothing it can fetch, the library kept as files: took, the main thread busy | 1.3 s, 0.35 to 0.4 s (2.8.011, the audit's 2.2) | 153 ms, 47 ms; ×4 519 ms, 175 ms (each track looked for on disk once) |
| `updateBackupIndicator()` in a shared library | 12 to 16 ms; ×4 50 to 95 ms (2.8.011, the audit's 2.5) | 1 ms; ×4 2 ms |
| Left alone in a shared library, kept as files: busy each minute | 1.81 s (2.8.014, above) | 0.74 s |
| The same, the library in IndexedDB | 0.5 to 0.6 s (2.8.011, the audit's 1.1) | 0.41 s |
| The busy watch (fix 3), on its own | none | 60 runs a minute, 7 to 13 ms of work a minute |

The run's idle stretches come within ten minutes of joining, so they show
the receiving pass every 30 s (6 to 8 requests a minute); after ten quiet
minutes it comes every 3 minutes (fix 2), which the run doesn't reach
(tests/receivepace.js checks it). A sync round that finds nothing new is
unchanged (fix 9's; built since, below).

The single call "the library record read again" in the run is the measuring
script reading the record itself, so it doesn't change: what 5 a changed is
that the start no longer makes that read (nothing needs it nearly always),
and reads only the revision in a library kept as files.

Run again on 6 Dec after 2.9.005 (fix 9), the same computer. "Busy" is the
main thread over the round and the 200 ms after it, which also holds the
receiving and sending passes the round starts, as before:

| A sync round that finds nothing new | Before (2.9.004) | After 2.9.005 |
|---|---|---|
| The library in IndexedDB: took, busy, its longest piece | 296 ms, 445 ms, 188 ms; ×4 1,191 ms, 1,378 ms, 807 ms | 17 ms, 209 ms, 150 ms; ×4 42 ms, 223 ms, none over 50 ms |
| Kept as files | 421 ms, 506 ms, 168 ms; ×4 1,286 ms, 1,418 ms, 722 ms | 73 ms, 193 ms, 73 ms; ×4 213 ms, 374 ms, 98 ms |
| Left alone in a shared library, in IndexedDB: busy each minute, pieces over 50 ms | 0.44 s, 4 (the longest 266 ms) | 0.32 s, 2 (97 ms) |
| The same, kept as files | 1.16 s, 4 (1.3 s) | 0.80 s, 1 (0.97 s, not a round's) |

And on 7 Dec after 2.9.010 (sending after a round that ends early only
when wanted; 2.9.007–2.9.009 with it), the same computer:

| A sync round that finds nothing new | After 2.9.005 | After 2.9.010 |
|---|---|---|
| In IndexedDB: busy, its longest piece, requests | 209 ms, 150 ms, 6; ×4 223 ms, none over 50 ms | 94 ms, none, 4; ×4 137 ms, none |
| Kept as files | 193 ms, 73 ms, 6; ×4 374 ms, 98 ms | 108 ms, none, 4; ×4 303 ms, none |
| Left alone, in IndexedDB: busy each minute, requests a minute, sync log lines | 0.32 s, 6.6, 1 | 0.33 s, 6.0, none |
| The same, kept as files | 0.80 s, 8.3, 1 | 0.90 s, 3.7, none |

What's left in a round's "busy" is mostly the receiving pass the run's 400
waiting tracks start; the idle stretches come within ten minutes of
joining, when that pass runs every 30 s (its own pace, fix 2), and the
1.3 s piece in the files' stretch isn't a round's (it was there before).

And on 9 Dec, before fix 11 (2.9.019) and after it (2.9.024), the same
computer: nothing changed beyond the run's own spread, as expected, since
its limits act only when something never answers. A sync round that finds
nothing new took 16 and 21 ms (IndexedDB; ×4 50 and 49 ms) and 97 and 83
ms (files; ×4 166 and 158 ms); left alone in a shared library, the main
thread was busy 0.30 and 0.30 s a minute (IndexedDB) and 0.77 and 0.64 s
(files); 6.0 requests a minute both times. The round's watch is a timer
only while a round runs, and didn't show among the run's timers.

And on 10 Dec, before fix 12 (2.9.034) and after it (2.9.038), the same
computer. The timers and animation frames that fired, and the work in them,
each minute with nothing happening, the library in IndexedDB (2,800
tracks):

| Left alone for a minute | Before (2.9.034) | After 2.9.038 |
|---|---|---|
| Playing, nothing playing | 245 fired, 15 ms | 41, 4 ms |
| Library | 245, 51 ms (38 of them the loudness scan looking through the library) | 41, 3 ms |
| Edit Playlists | 245, 41 ms (27 the loudness scan) | 41, 2 ms |
| Playing, in a shared library, kept as files | 248, 17 ms | 46, 6 ms |

What's gone from the list: the busy watch (60 a minute), the level watch
(60), the not-loaded look (40), the two scans (24 and 20). Left, with
nothing happening: the place and the end watch's record (5 s, 2.17, left
alone), `sayPlaying` (4 s), `sharedAwakeCheck` (5 s), the backup
indicator's minute, and in a shared library the sync round and receiving
pass. A first run after 2.9.038 showed the scans' 30 s look running all
day on Playing (the start's run can't happen there); 2.9.038 waits there
with no timer, as off screen, and the run above is with that. The main
thread's busy time with nothing happening was 0.02 s a minute after, 0.04
to 0.17 before. Section 2 of the run before timed out while joining, under
load (as once on 2 Dec); after, in IndexedDB in a shared library: 46 fired,
40 ms a minute, 0.32 s busy.

And on 11 Dec, before home 1 (2.9.045) and after it (2.9.046), the same
computer. Both runs got through section 2's join. Home 1 changes when the
start's jobs run, not how much they do, so the run (which measures from 30
s after a start, its jobs done by then either way) should show no change,
and doesn't:

| Left alone | Before (2.9.045) | After 2.9.046 |
|---|---|---|
| Playing, Library, Edit Playlists, not shared: fired a minute, busy | 41; 0.01, 0.02, 0.01 s | 41; 0.02, 0.02, 0.01 s |
| Playing with the first-run glow on; Library with it: fired, busy | 42, 1.87 s; 41, 8.20 s | 43, 1.69 s; 41, 8.10 s |
| In a shared library, in IndexedDB (200 s): fired, work in them, busy, longest piece, requests | 45, 29 ms, 0.22 s, 87 ms, 5.4 | 46, 34 ms, 0.23 s, 100 ms, 5.4 |
| The same, kept as files (130 s) | 45, 3 ms, 0.42 s, 461 ms, 3.7 | 45, 3 ms, 0.55 s, 811 ms, 3.7 |
| The screen drawn | 0.4 s | 0.4 s |

The longest piece in the files' stretch is in no timer (each timer's work
is under 4 ms there), like the 1.3 s piece of 7 Dec: not the list's. A
first run after 2.9.046 had 53 timers firing in the glow's minute, not 42:
each job had left a 30 s "still going?" timer behind it, cleared since
(the run above is with that).

And on 11 Dec, before home 2 (2.9.050) and after it (2.9.051), the same
computer. Both runs got through section 2's join. Home 2's lines are
hourly and longer, but for "still running" and the logs, which the run's
minutes don't reach, so what shows is the backup button's minute gone
(in every stretch before, none after) and housekeeping's 5 minutes once:

| Left alone | Before (2.9.050) | After 2.9.051 |
|---|---|---|
| Playing, Library, Edit Playlists, not shared: fired a minute, busy | 41, 41, 42; 0.02, 0.08, 0.02 s | 40, 40, 43; 0.01, 0.01, 0.01 s (Edit Playlists' minute held housekeeping's first turn, 0.6 ms) |
| Playing with the first-run glow on; Library with it: fired, busy | 42, 2.63 s; 41, 10.56 s | 41, 1.85 s; 40, 8.39 s |
| In a shared library, in IndexedDB (200 s): fired, work in them, busy, longest piece, requests | 46, 27 ms, 0.25 s, 79 ms, 5.4 | 45, 32 ms, 0.21 s, 96 ms, 4.8 |
| The same, kept as files (130 s) | 45, 3 ms, 0.65 s, 427 ms, 3.7 | 45, 3 ms, 0.51 s, 611 ms, 3.7 |
| The screen drawn | 0.4 s | 0.5 s |

The glow's and the files' busy times move by more than home 2 could
explain either way (the glow is its own, 2.1; the files' longest piece is
in no timer, as on 7 Dec): the run's spread. The timers with nothing
happening are now: the place and the end watch's record (5 s),
`sayPlaying` (4 s), `sharedAwakeCheck` (5 s), "still playing" (a minute,
logging only while hidden and playing), housekeeping (5 minutes), and in
a shared library the sync round and the receiving pass. `sayPlaying`'s
clock, `sharedAwakeCheck`'s and "still playing" are home 3's.

And on 11–12 Dec, before home 3 (2.9.054) and after it (2.9.055), the
same computer. Both runs got through section 2's join (sections 2 and 3
had been stopping since 2.9.052 at a name the script still used,
`sharedLog`; tests/timing/joined.js counts the background log now). Home
3 takes away the three clocks that ran all day whatever happened,
`sayPlaying` (15 a minute), `sharedAwakeCheck` (12) and "still playing"
(1), and that is what shows:

| Left alone | Before (2.9.054) | After 2.9.055 |
|---|---|---|
| Playing, Library, Edit Playlists, not shared: fired a minute, busy | 40, 40, 41; 0.01, 0.01, 0.02 s | 12, 12, 13; 0.01, 0.09, 0.02 s |
| Playing with the first-run glow on; Library with it: fired, busy | 41, 2.23 s; 40, 9.37 s | 13, 3.84 s; 12, 15.93 s |
| In a shared library, in IndexedDB (200 s): fired, work in them, busy, longest piece, requests | 44, 28 ms, 0.21 s, 80 ms, 4.2 | 17, 42 ms, 0.34 s, 121 ms, 4.8 |
| The same, kept as files (130 s) | 45, 3 ms, 0.48 s, 378 ms, 3.7 | 18, 6 ms, 0.88 s, 1,216 ms, 5.5 |
| The screen drawn | 0.4 s | 0.4 s |

With nothing happening and not in a shared library, one timer is left:
the place and the end watch's record, every 5 s (12 a minute), and
housekeeping's turn every 5 minutes. In a shared library, the sync round
and the receiving pass besides. The board itself never shows: with nobody
waiting it has no timer, and nothing waited during these minutes. The
computer was slower throughout the run after (the join took 28 s against
18, and the single calls about a third longer), which is the glow's and
the files' busier minutes, not home 3: it touches neither, and the
longest piece in the files' stretch is again in no timer (as on 7 and 11
Dec).

### Fix 3's numbers from the devices (6 Dec)

Reports 2026-12-07-021613 (Heruka KMC's iPad, iPadOS 16.6, page 2.9.003,
418 tracks of a shared library), 2026-12-07-021327 (kr37's MacBook, the
desktop app, 2,813 tracks) and 2026-12-06-220451 (kr37's Pixel 6a,
Chrome), covering 4 to 6 Dec:

| | iPad | MacBook (app) | Pixel |
|---|---|---|---|
| Slow presses | none, of about 45 (a sadhana with a silence and a stop, versions taken in while playing) | none, but nothing was played | none |
| "The page was busy" | none | 25 lines (4 to 6 Dec), every one 1.0 to 1.3 s, up to 17 a minute; none names a sync round | none |
| Starts, to drawn | 0.5 to 1.5 s | 0.1 to 0.5 s | 7.8 to 13.4 s; 31 and 37 s held off screen (2.11) |

The MacBook's lines come while receiving (5 Dec) and with nothing under
way just after waking (6 Dec). A flat band of 1.0 to 1.3 s with nothing
under way looks more like macOS slowing the window's timer (behind
another window, App Nap) than the page's work. kr37's two tests the
same evening, while sending: covered by another window, the page counts
as off screen and the watch stops (report 2026-12-07-032100); at the
front for 25 minutes, one line of 1.0 s (2026-12-07-035548). So the
page's own work hardly shows. Visible with another app in front, tried
8 Dec (reports 2026-12-08-220600, 2026-12-09-042313; page 2.9.012,
nothing playing): a busy line nearly every minute for over an hour,
every one 1.0 to 1.2 s with nothing under way, 13 to 20 times a minute
at first, then 0 to 4. That is the same flat band, so it's macOS
slowing the timers of a window that isn't in front, not the page's
work. Silences don't depend on those timers on a computer
(docs/notes/playback.md, `runSilenceClock`).

So on these devices a sync round isn't holding up presses. Fix 9's case
is now quiet when idle, and older hardware (IKRC's old MacBook); whether
it's still wanted is kr37's to say.

### Fix 13: what moves into each home (agreed, 10 Dec)

Listed from the code at 2.9.042 before anything was built ("Cleanup 9n"),
and agreed by kr37 the same day with four answers ("Decisions"). One
version for each home, in this order. **Home 1 is built** (2.9.046, with
three answers of 11 Dec in "Decisions"), and reordered in 2.9.047 (the
order and waits below are 2.9.046's; "Decisions", 11 Dec, has 2.9.047's,
and the M4A repair is gone); **home 2 is built** (2.9.051, with two
answers of 11 Dec in "Decisions"); **home 3 is built** (2.9.055, 12 Dec,
"Cleanup 9t", in a different shape from the one listed below: kr37's, in
"Decisions"). `tests/timing/run.sh` before and after each, and the single
tests near each change.

**Home 1, after the start.** One list beside `init`, in place of the
delays of 1.3.

- *The start's questions* are asked at once, each in its turn in the dialog
  queue (`showWhenFree`), never one over another: a restore or rejoin that
  was interrupted (`interruptedReplace`, 0.8 s today, opened straight over
  whatever is there); the libraries the app found (`showDesktopStartNote`,
  1.2 s and a 700 ms loop); the browser's copy of a library now kept in a
  folder (`offerRemoveBrowserCopy`, 1.5 s); the Install guide carried on or
  the trial's end (`setupOnStart`, 2.5 s); "Is this another device?"
  (`askSharedDeviceCopy`, 2.5 s and a loop).
- *The start's jobs* run one after another once the first press has been
  answered, or 20 seconds have passed with no press (a temple's iPad that
  nobody touches starts them at 20 s). Each steps aside while something is
  pressed (`pressHeld`) or a track is starting (`pressTiming`); an error is
  logged with the job's name. In order, with today's delay:
  1. the folders used in place read ahead of the first Play (`placeRefs`,
     2.5 s): at once, not waiting for a press, since the first press may
     be Play;
  2. the device's settings mirrored to the app (`deviceMirrorSoon`, 3 s);
  3. the background scans' one run (`scansSoon`);
  4. the folders used in place tidied (`tidyPlaces`, 4 s);
  5. the M4A repair's flag (`scheduleMp4Repair`, 4 s);
  6. the library's files tidied, the recordings' names, the app's
     leftovers, the playlist files (set when the files store opens, 20 s);
  7. the spare copy of the library (in `loadState`, 20 s);
  8. Drive's account note (`driveNoteAccount`, 20 s);
  9. what this device can play, once per device (`schedulePlayableCheck`,
     15 s);
  10. the converter fetched if the settings need it
      (`fetchConverterWhenIdle`, 20 s);
  11. conversions left unfinished (`scheduleConvertResume`): still not
      before a minute after opening (kr37, 2.2.010: nothing heavy right at
      the start, so Settings can be reached first);
  12. the check for a newer app (`shellUpdateLater`): still not before 90 s,
      since it ends in a question.
- *Stays:* **the first sync round keeps its own 3 seconds** (kr37, 10 Dec:
  "Yes, I'd keep the 3s"; it's the sync round's chain, and a device opened
  to fetch changes gets them soonest); what the start does at once with no
  timer (the backup check, the starter track, what another library copied
  here, the welcome, a copy's check for a newer page); the start watch;
  the two log lines said a moment late.

**Home 2, housekeeping.** One call, `housekeeping()`, on one timer every 5
minutes, and a table: each line's name, how often, when it last ran. One
line at a time, its error logged with its name. A heavy line never runs
while anything plays in any window or is pressed; it waits for the next
turn. A light line (a line in a log, a label) runs whenever it's due.

| Line | Today | In the table |
|---|---|---|
| Undo's old steps and kept files (`undoPrune`, `undoTrashPurge`) | an hourly timer set in `undoInit` | hourly, heavy |
| The files tidy (`tidy`, `desktopTidyLeftovers`) | a 6-hour timer set when the files store opens | 6 hours, heavy |
| The logs to the shared library (`sharedSendLogs`) | at the end of each sync round, at most half-hourly | half-hourly; also while playing, as today (two small requests); the time it last went stays in localStorage, so a reload doesn't send again |
| "still running" in the sync log | a 10-minute timer in `sharedSyncInit` | 10 minutes, light |
| "Sync stuck" on the backup button (`updateBackupIndicator`) | every minute | hourly, light (kr37, 10 Dec: yes; `syncStuck` is three days) |

*Stays:* the keeper's note (`noteBackupKept` is set off by a backup being
written, at most twice a day; on a clock it would claim backups that
didn't run, so Part 3's listing of it isn't followed); the spare copy
after a save; the glow's end (it stops itself after 24 hours). Drive's
tidy and the shares' clean-up become lines here when they're built.

**Home 3, "when it's free".** A notice board: it wakes whoever waits and
runs nothing itself.

*As built (2.9.055):* not waiters that are woken and look for themselves,
as listed here, but kr37's shape (12 Dec, "Decisions"): each thing that
waits is two parts, the first ending by telling the board which second
part to call and when (`boardWhen(facts, secondPart)`); the board reads
the facts from the real state and calls. The announcements below became
facts reported where they change, with more of them (Review closing, a
hold ending, sending's turn, "safe to close", no operation, online), so
that nothing leans on the net in ordinary use. The table's rows all
moved, but for screen-off syncing's start, which is called at its
events and isn't on the board. docs/notes/screens.md, "Redraws", has it
as it is now; the list below is as agreed on 10 Dec.

- *A dialog closing* is announced from `closeModal`. *A sync round ending*
  from the end of `runSharedSync`. *Playing starting and stopping* from
  `sayPlaying`, which hears this window's three players and the other
  windows' channel, and is also called where a silence starts and ends
  (today only its 4 s clock notices a silence that begins the playing).
- *"Stopped" counts once nothing has played in any window for 2 seconds,*
  so the gap between two tracks isn't taken for a stop (a waiter woken in
  the gap would start a file or a conversion and drop it a moment later).
- *The safety net:* one look every 30 seconds, only while something waits.
- `sayPlaying`'s own 4 s clock and the "still playing" minute run only
  while this window plays.

| Waits for | Who | Today |
|---|---|---|
| A dialog | The dialog queue (`pumpModalQueue`); it keeps its 0.6 s pause, so a flow's next dialog keeps its place, as one timeout | every 150 to 300 ms |
| A dialog | `showDesktopStartNote`, `askSharedBrake`, `askSharedWentBack`, `askSharedDeviceCopy`, `takeOpenedFiles`: each takes its turn in the queue | 700 ms loops |
| A dialog | The "ordinary files" notice (`maybeFilesNotice`); the net covers an import still running | 4 s |
| A dialog, Review closing | A sync round put off (`runSharedSync`) | 5 s at a time |
| A dialog, playing | The restart offer after Tauri's slower route (`desktopIpcOfferRestart`) | a 5 s clock once noticed |
| A round | Review changes and What's on this device (`rvAfterRound`), History opening (twice); the same 10 s limit | every 250 ms |
| A round, a transfer starting, playing, the window hidden or shown | Screen-off syncing's start (`sharedAwakeCheck`; kr37, 10 Dec: yes) | a 5 s clock |
| Playing | Sending and receiving held (`sharedWaitUntilFree`); Review closing (`closeSharedReview`) and a named hold ending (`sharedHoldClear`) call the same wake; a hold's time limit is the net's | 2 s |
| Receiving going first | Sending (`sharedWaitForSending`), told by `sharedSendYieldDone` | 2 s |
| Playing | Conversions waiting (`convertShouldWait`); a conversion under way is dropped when playing is announced | 1.5 s; a 1 s watch |
| Playing | The scans (`SCANS_WAIT_MS`), what this device can play, the converter's fetch, the newer-app offer | 30 to 60 s each |

*Stays:* playback's own timing; the place and the end watch's record (5
s, 2.17); the sync round's chain and its watch; the receiving pass; the
save and converter watches; the limits on waits; Settings' refresh while
it's open; screen-off syncing's own clock while it runs; "sound
interrupted"; the desktop watch; the small delays in the screens.
`applyPendingSync` is already called by `closeModal`.

*Found on the way:* Standardize's own step (`runStandardizeStep`, and the
recorder under it with its 500 ms watch) has no caller left. Not touched
here.

**After all three,** with nothing happening: the place and the end
watch's record (5 s), the desktop watch (20 s, in the app), the sync
round (3 minutes) and the receiving pass (in a shared library), and
housekeeping (5 minutes). Measured so on 12 Dec ("Built so far").

## Still to check

- **On real devices:** every number here. The record (fix 3) brings them.
- **Taking in another device's changes** (2.8): not measured.
- **Every dialog against "closes first, then does its work":** one was
  found (2.6), and Send feedback is kept as an exception (2.7). The rest
  weren't gone through one by one.
- **Google Drive:** what a receiving pass and a sync round cost in requests
  there (2.2 counts from the code), and Drive's limits on them.
- **The shell's side of a start that waits on a question** (2.11 d): read in
  `pages.rs`'s comments, not traced. Since 2.9.006 a question open counts
  as progress; the shell's clock still runs while its window is hidden,
  where a page the system holds can say nothing (not seen).
- **The order locks are taken in,** in full (the first report's 2.12; the
  obvious pairs are safe).
- **Memory:** how much the copies of 2.3 and 2.4 churn. TODO.md has the
  start's 783 MB.
- **Windows and Linux:** nothing found that differs; nothing measured.

## Decisions (kr37)

Of 1 Dec 2026, from his reading of the report. **Every fix is agreed.** For
those he didn't comment on: "I'm in agreement with every fix that I didn't
mention." Built since: 1, 5 and 6 (2.8.012–2.8.014, 2 Dec; "Built so far"
above), finding 2.18's page fixes (2.8.015, 2 Dec, at kr37's asking),
2, 3, 4, 7 and 8 (2.8.028–2.8.032, 4 Dec), 9 and 10 (2.9.005,
2.9.006, 6 Dec), 14 and 15 (2.9.015, 2.9.017, 8 Dec), 11, in five
versions (2.9.020–2.9.024, 9 Dec, "Cleanup 9k"), 12, in four
(2.9.035–2.9.038, 10 Dec, "Cleanup 9m"), 13's home 1 (2.9.046, 11 Dec,
"Cleanup 9p"), home 2 (2.9.051, 11 Dec, "Cleanup 9q") and home 3
(2.9.055, 12 Dec, "Cleanup 9t"): all fifteen.

| # | Decision | Date |
|---|---|---|
| 1 | **Yes.** The glow stops 24 hours after the first run. ("Yes stop after 24 hours.") | 1 Dec |
| 2 | **Yes.** ("Yes, great.") Joining a big library anywhere, choosing a playlist, Get them now and playing within a minute must stay as it is; it does (2.2) | 1 Dec |
| 4 | **Yes, as changed.** Not as first proposed: the dialog must go on showing whether the report was sent. The changed fix in 2.7 (the dialog stays; `feedback.php` answers first; transfers pause for a report; a two-minute limit): yes | 1 Dec |
| 5 b | **Yes.** He asked why `help.json` is fetched at all; the page stops fetching it | 1 Dec |
| 5 c | **Yes.** He asked why a track already playing is downloaded (answered in 2.11); the start doesn't wait for a download | 1 Dec |
| 13 | **Yes, to the three homes** ("I'm happy with what you propose"). The first report's one scheduler was his own idea; what he wanted from it (a waiter told the moment playing stops, a dialog closes) is home 3, widened to playing stopping | 1 Dec |
| 14 | **The small writes (2.17) are left alone,** after his question about carrying on at once where it stopped. The waveform half stands | 1 Dec |
| 3, after | **The busy watch comes out; slow presses stay.** Its job, numbers before 9 and 10, is done (above); since then its lines are mostly a Mac window behind another app (macOS slowing its timers) or a phone dozing, and it's a clock running every second. The slow-press lines cost nothing until a press and show a Center's "I pressed Play and nothing happened". With fix 12 | 8 Dec |
| 11, added | **Failed rounds in a row share one counted line,** as quiet rounds do (2.9.008): the Pixel, on screen 8 hours without Drive, wrote a line every 3 minutes (report 2026-12-08-212838). **The 3 minutes stays,** with no longer waits after failures, since a round already runs when the device is back online or on screen. With fix 11 | 8 Dec |
| 13, the list | **Go ahead,** with the list above ("Fix 13: what moves into each home"). The first sync round at the start: "Yes, I'd keep the 3s". `sharedAwakeCheck`'s clock into home 3: "Yes". The backup indicator's minute as housekeeping's hourly "sync stuck": "yes". The numbers (20 s, 5 minutes, 2 s, 30 s): "yes". He asked whether "first press" means something waits until a person has touched something: it does, or 20 seconds, whichever comes first | 10 Dec |
| 13, home 1 | **Where the code differed from the list,** asked before building (2.9.046): a start whose library didn't load still offers a newer app, on its own timer, as before ("Keep it there"); the libraries the app found come **last** of the start's questions, as their comment meant ("Last"); the list waits for a job **at most 30 s**, then goes on and logs it ("Hopefully, with the wait up to 30s method, we won't get too many tasks stacked up and running simultaneously. But I guess they do OK now. We can do the 30s rule"; a save isn't held up by the files tidy, since 2.7.026) | 11 Dec |
| 13, home 1, after | **The order: what matters most first** (2.9.047): what this device can play, the converter, then conversions left unfinished with **no minute's wait** ("I think the conversions at 60s is just arbitrary to not overlap and pile too many things at the beginning, and I think it's actually more important to do if there are conversions waiting"); the spare copy, the scans, the small ones, the two tidies last of the work; the newer app last, still not before 90 s ("I do kind of like that the check for a newer app doesn't just pop in your face the first instant"). **Each job its own wait** in place of one 30 s ("how about if the timers are appropriate - trying to allow tasks to complete without overlapping?"). **The M4A repair removed** entirely, not moved to Check library ("Every file that was damaged by that has been fixed"): only 37 Player's own writer before 1.1.089 made such files | 11 Dec |
| 13, home 2 | **Where the code differed from the list,** asked before building (2.9.051): the backup button's minute also ends a trial's two quiet days (amber to red), so hourly that can come up to an hour late ("Hourly is fine for both"); Undo's hourly tidy and the files tidy ran even when the library didn't load, so housekeeping starts only once it loaded, like the start's list ("Only when it loaded") | 11 Dec |
| 13, home 3 | **Where the code differed from the table,** asked before building (2.9.055). "Playing" meant three things (conversions and the scans: any window; sending and receiving: this window's Playing and Library players; the playable check: this window): **one meaning**, any player in any window, the Splitter's too ("I think we generally don't care about the playback quality of the other players, but ok, I guess sending and receiving can pause during their usage"; multiple windows are "probably rare ... and probably not during critical sessions", and he is musing about allowing only one). Screen-off syncing's start **not on the board**, called at its events, its 0.3 s kept (".3s makes sense, I think - we don't want the phone to cut us off from syncing on a locked screen"). The two offers also wait for a send, a copy and a save: **reported too** ("should those be announced? That seems logical to me"), so the net is only a net. Stop and the "During playback" switch tell the waiting conversions directly. Dialogs close in two places (an import's review put aside); two of the five 700 ms loops were already gone (2.9.046); the converter's fetch waits for the browser's "online" | 12 Dec |
| 13, home 3, the shape | **Two parts, and no checking.** "I was hoping to restructure such that we weren't waiting and checking, but effectively there'd be two functions for things that presently wait. The initial function, which does some stuff and ends with telling the noticeboard 'invoke my second-part function when this particular thing happens.'" On the board as facts and second parts: "I like that much better." The board itself idle: "if we trusted every function to communicate perfectly, then Home3 could also be completely idle most of the time - its basic function theoretically does not involve timers." **The net logs what it finds** ("Definitely agreed about logging missed facts"), and stays at **30 s for now**: "if the log seems clean, first make the net less frequent and then maybe remove it" | 12 Dec |
| 3, 5 a, 5 e, 6 to 12, 15 | **Yes, as proposed.** ("I'm in agreement with every fix that I didn't mention.") 9 and 10 stay the careful ones, after fix 3 has brought numbers from his devices | 1 Dec |
