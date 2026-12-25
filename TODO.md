# 37 Player: to do

Everything that's open, in one place. A session reads this whole at its
start, to see whether its task touches something already asked for. kr37
edits it whenever he likes; a line he moves or numbers stays as he put it.

**The current copy is the one on `dev`** (kr37, 2 Dec 2026: "dev is the
only one that can be definitive"). `main`'s is as of the last merge.

- One line each: what it is, who asked and when, and in brackets where the
  detail is. `[2.5 · 17 Nov]` means docs/history/2.5.md, the entry of that
  date (search for the words). `[list 11 Nov]` is desktop/TODO-2026-11-11.md, `[list 14 Dec]`
  desktop/TODO-2026-12-14.md.
- Done items leave the list: the entry in docs/history/ is the record.
- A to-do is listed only here. The detail can be anywhere.

## Inbox

kr37 types anything here, in any form. The next session files it below and
says where it went.


## Right now (24 Dec 2026)

Kept current, not added to. A conversation that starts work puts its line
under "In progress" and pushes it to `dev` at once; it takes the line out
when it finishes, and brings the rest up to date.

- **In progress:** Android (Tauri 2), in `desktop` since shell 2.11.1,
  on kr37's Pixel 6a. Next: release signing, Play's closed test
  (desktop/PLAN-stores.md).
- **In progress:** Library selection and Export (kr37, 24 Dec), on `dev`,
  in `37-player.html`: rows' text no longer selected with the rows (the
  style sheet); then, once kr37 has answered, a Make playlist button in
  Library → Browse, and "Playlists from different folders…" beside What
  to export (`openExportDialog`).
- **On `dev`, not yet in `main`:** 2.13.016 to 2.13.022, Nearby's steps
  1 to 3 (desktop/PLAN-nearby.md): Give, and Follow (2.13.022: the
  card's "Follow it"; the next edition taken when the two devices
  meet; tried across the Mac, the Pixel and the iPad in browsers,
  each giving in turn). **sync.php 2.13.016** is on 37player.com (kr37, 24 Dec; the
  test site not said), and steps 2 and 3 need nothing more of it. Give
  was tried between the Mac's Chrome, the Pixel's Chrome and the iPad's
  Safari, each giving to the other two at once; not yet in the apps,
  where a link made leads to 37player.com, which reads one only from
  2.13.017. 2.13.019: All settings → Server address is a box (another
  sync.php, for joining and for Nearby's rooms). 2.13.020–021: removing
  a library in the iPad and Android apps can show its folder in Files,
  and Find a library folder… works there (kr37 is trying them).
- **Released:** #83, 2.13.005–015, 24 Dec: the Wi-Fi share audit's fixes
  F1 to F11 and tests; sync.php 2.13.012 is on both sites (kr37, 24 Dec).
  #82, 2.12.029–2.13.004, 23 Dec: what kr37 decided that
  day of the old #11's list (a copy into a receive-only library refused,
  an import's unreadable files skipped, Library → Table's Path column),
  Look for new files adding to a folder's playlist, an offering's row and
  first visit, the Table's Wrap, an empty column A taking a dragged
  playlist, Playing going by a track's length, and the Wi-Fi share's
  step 1 (off unless switched on; kr37, 23 Dec: the main site's sync.php
  is up to date). #81, 2.12.022–028 (seven fixes from this list that needed
  no decision), 23 Dec. #80, 2.12.015–021 (#15's steps 3–6, track lengths), 23 Dec:
  sync.php 2.12.021 is on the droplet (kr37, 23 Dec). A new read-only code
  is only for seeing it in Settings; it stops the earlier one working.
  #79, 2.12.005–014 (step 2), 22 Dec. #78, 2.11.037–2.12.004 (step 1), 21 Dec.
  `desktop` has shell 2.13.1 (24 Dec) of its own and
  `main` as of shell 2.8.0; the shell's own log is in docs/history/shell.md
  there.
- **Open:** the newest test build is 118d (shell 2.13.1, the Mac's page
  kept running unseen; 24 Dec). Not yet tried: Windows and Linux
  114d on, an https offering link opening the iPad app.
- **Builds:** on the Releases page; 37player.com's home page offers
  100m (app 2.9.1, page 2.9.003; kr37, 6 Dec).
- **The Wi-Fi share is put aside for Nearby** (kr37, 24 Dec). What was
  built stays until Nearby's step 4 tidies it: step 0 in the apps (shell
  2.13.0), step 1 and the audit's fixes in `main` (2.13.000 to 2.13.014:
  the noticeboard, the connection, Settings → Shared library → More,
  off unless switched on). [desktop/PLAN-wifi-share.md,
  desktop/AUDIT-wifi-share.md]
- **Branches not merged:** `wifitest` (the Wi-Fi share's old test
  page; its design is now in desktop/PLAN-wifi-share.md), `driveshare`
  (a test page, 5 Dec), `chat` and
  `ffmpeg-nosimd` (old; nothing waits on them). Wholly in `main`, to
  delete when kr37 says: `fixes`, `tests`, `swipeback`,
  `notes-structure`. `ios` and
  `android` were deleted on 18 Dec, all in `desktop`; tag `ios-archive`
  keeps `ios` step by step.

## Next

Agreed work. kr37 orders and numbers these.

- The page's background work (kr37, 26 Nov; desktop/AUDIT-timing.md): all
  fifteen fixes are built, the last on 12 Dec (2.9.055). **Left:** the
  notice board's safety net looks every 30 s while something waits and
  logs a report it was never given ("the notice board wasn't told: …" in
  the background log). kr37, 12 Dec: "if the log seems clean, first make
  the net less frequent and then maybe remove it". Look for that line in
  reports and device logs; each one is a missing `boardSay` to fix.
  [2.9 · 2.9.055; docs/notes/screens.md, "Redraws"]

#1. **The App Store and Google Play** (kr37, 22 Dec): the iPhone and iPad app (built from `desktop`, tried on the iPad since 16 Dec: "Playback perfect.") and the Android app, submitted once the features needing shell changes are in. Start now: support@37player.com, the Play account and its 14-day closed test (12+ testers), the App Store record. [desktop/PLAN-stores.md]

#9. On Duplicates, try to put together the best package for the user to decide on. If one track has no audio on this device, use a different track's audio, but if somehow the track without audio is the only one with an image, then Take from this copy: Artwork. If another track is the only one with an artist, use that one's artist. And in any event, give some note for any track that doesn't have audio (or maybe we even should have a dialog warning?

#12. **Personal use mode:** playback speed (for spoken voice) and each playlist's place kept on this device; switches in All settings, off to begin with. kr37, 14 Dec. [list 14 Dec]

#13. **Stitch,** the Splitter's opposite: join consecutive selected tracks into one, from Edit Playlists' toolbar; and silences of a fraction of a second? kr37, 14 Dec. [list 14 Dec]

#15. **Ways of sharing** (assessed 19–20 Dec): steps 1 and 2 released (#78, #79; in the apps, shell 2.12.0–1); 3–5 and 6 on the droplet released (#80, 2.12.015–021; sync.php 2.12.021 deployed 23 Dec); 6 on Drive not to be built (kr37, 23 Dec; the plan says why). [desktop/PLAN-sharing.md; google-drive.md, "Offerings"]

(Not numbered yet.) **Nearby: an offering given from one device over the same Wi-Fi** (kr37, 24 Dec), in place of the Wi-Fi share, whose two-way library with no cloud copy is not to be built ("OK, option 1 and 2 are out"). Give and Follow as today's offerings, the recordings coming from the giver's device. Steps 1 to 3 are built (Right now); step 4, Tidying, once kr37 has tried Follow. Left open by step 2: "What it holds…" on its rows, a QR code of the link. [desktop/PLAN-nearby.md, "Step 2, as built"]

(Not numbered yet.) **Free up space now, from recent deletions** (kr37, 17 Dec 2026): "I've had the experience of wanting to free up disk space because my Docs1 was full, but deleting tracks from 37 Player doesn't actually free up any space for days. So, I think that, in a way similar to how we can assist users cleaning up old versions of their shared Google drive library, we might want to add some ability to 'Free up space now' from recent deletions." A deleted track's files wait 36 hours for Undo (`UNDO_TRASH_MS`), then a day on the files' waiting list (`FILES_GRACE_MS`) before they go; replaced recordings and artwork, and conversions' originals, wait too. Something like Drive's Free up space: how much is waiting, and a button that lets it go now (giving up Undo for those). [docs/notes/history-and-undo.md; docs/notes/libraries.md, "Every write gives a file a new name"]


## For kr37: to do, to try, to decide

- The Wi-Fi share audit's fixes (2.13.005 to 2.13.014; released, #83,
  its big files and sync.php 2.13.012 tried by kr37 on 24 Dec).
  To try with the switch on: a phone leaving 37 Player and coming back
  (off the other device's list, then on again).
  To try (build 118d, F13): the Mac app left behind other windows for
  an evening still syncs (its log has rounds all through).
  To try, for F12: the iPad playing while Connect and test runs; the
  iPad leaving the screen in the middle of a test (the Pixel's Chrome is
  measured). [2.13 · 23 Dec, "The Wi-Fi share: the audit of the
  connection"]

- `.well-known/` is on both sites (checked 22 Dec), so an offering's
  link can open the phone apps. To try (2.12.001):
  an offering taken in each app; "Open in the 37 Player app", the app
  closed and open. To delete: "37 Player offering test 2" in Drive.
- To do: restrict "37 Player Libraries" in Drive (shared by link since
  5 Dec: every library in it is readable), then Finish on the
  offering's row. To try (2.11.044): the link after that; an iPhone. **Google
  refuses the key's downloads for a while after heavy use** (403, an
  HTML page): PLAN-sharing.md, "Open". To decide: the word for "offering", maybe in
  English too (kr37, 22 Dec; what Kadampa's books say: PLAN-sharing.md,
  "Open"); whether to say when recordings stop coming.
  [2.11 · 2.11.037–2.11.044]

- To try (2.11.019, test.37player.com): with a second tab standing
  aside, reload the first (or switch library there): it stays in the
  first. Close the first tab: the one shown next should now open by
  itself. A window beside it still needs a click. Playing, converting and
  syncing as before. [2.11 · 2.11.018–019]

- To try (2.9.078–2.10.004, build 105d): Check library's box (run two,
  only they get a date); in a shared library, a stick used in place, then
  out at a start: asked once to fetch; Copy to another library from a
  Drive library with tracks still coming: asked first; Move from a folder
  with copies of the library's tracks and a file of yours: the review says
  what goes, the summary what went and what stayed. [2.9 · 2.9.078; 2.10]

- To try (2.9.060): nothing should look different. In a shared library, a
  track deleted on one device is no longer kept by another just because
  that one had measured its loudness or length meanwhile; a device that
  leaves with tracks it never sent, the others stop waiting for them.
  (The Android tab drag checked and good, 13 Dec.) [2.9 · 2.9.060]
- To try (2.9.052, test.37player.com and the d app's page; one background
  log per device):  On the MacBook, with a personal library and a
  Drive library: Send feedback from another device in the Drive library,
  choose the MacBook's two logs there, and check no personal library's
  track names are in them (they are in the MacBook's own Send feedback,
  marked "[library name]"). Help 125's "If something goes wrong" says
  where the log is now. [2.9 · 2.9.052]

- To try (2.9.051, test.37player.com and the d app's page; housekeeping):
  Play something for over an
  hour: no "housekeeping: …" line in the playback log meanwhile (Undo's
  and the files' tidies wait until playing stops; a line there would mean
  one failed or ran long). [2.9 · 2.9.051]

- To try on Heruka's iPad (iPadOS 16.6; kr37 will): converting a long
  recording, 3–4 hours, from Library cleanup, since 2.9.050 lets every
  browser convert up to 4 hours by itself, on the strength of kr37's newer
  iPad (report 2026-12-11-193853-433c16). [import-and-files.md, "Long
  recordings"; 2.9 · 2.9.050]
- To try (2.9.048, the MacBook's d app, with its folders used in place):
  open 37 Player and press nothing for half a minute: the background log
  should say "its jobs began 20.0 s after the screen was drawn", without
  "(a press)" (it was 25.8 s). (The other half, a recording up to 4 hours
  converting by itself after an import, tried by kr37 in Safari on
  2.9.071, 15 Dec: it did.) [2.9 · 2.9.046, 2.9.047, 2.9.048]
- To decide (report 2026-12-10-234248): when a same-name file's library
  track has no audio here, say so in the review and choose Replace for it?
- To look at (report 2026-12-11-055454): two big imports at once froze the
  app; the first review's same-name list never filled in, and OK and
  Cancel were out of reach. Not looked into yet.

- Copy to another library into the Drive library again: it
  says how many were given their audio or artwork from here, and the Drive
  library's sync log says they weren't downloaded. [2.9 · 2.9.001]

- To try, an iPhone (kp): paused off screen, record a WhatsApp voice
  message: 37 Player stays quiet. [2.11 · 2.11.036]
- To try, an iPhone: after a call with the screen locked, does Playing
  carry on by itself? [2.6-2.7 · 2.7.012]
- To try, an iPhone: the Home Screen app keeps the choices made in Safari.
  [2.5 · 2.5.051]
- To try, IKRC's old MacBook: converting while playing. Only if it shows
  "the window didn't respond" is the audit's fix 17 needed.
  [2.5 · 20 Nov, "The audit of every place"]
- To decide (kr37, 24 Dec): an offering's link can be passed on to
  anyone ("someone puts the link on Twitter"; good for a teacher's
  playlist to Centers, "other than that, maybe it's not so terribly good
  to be widely disseminating"). His idea: "maybe our libraries can have
  some limits built in - that they track the number of different
  receivers, and cap them at, say 50, with owner approval needed to
  increase the cap." A real cap where sync.php or the giver's device
  hands out the recordings (the droplet, Nearby); on Drive only the
  page can refuse, the files being readable from Google directly. A
  receiver is one install. Open: who the owner is (the offering's
  giver, or kr37 for all of 37 Player); the count kept on the droplet,
  for privacy.html. After Nearby's step 2. [desktop/PLAN-sharing.md;
  2.13 · 24 Dec, "Nearby: the plan's open questions"]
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

## Fixes and small changes

- **WebKit refuses one read of a stored recording past about 100 MB**
  (macOS 27.3; platforms.md, "WebKit, everywhere it runs"). Receiving is
  fixed (2.13.005). **Put off** (kr37, 23 Dec: "Maybe we just put those
  off for the future. We can put them off again."): the other places
  that read a whole stored recording at once, which would fail the same
  way there for a file that size: measuring and analysing
  (`measureAudio`, `decodeBlobToBuffer`, `measureTrackLoudness`), the
  Splitter (`splitByDecoding`, `splitFineAnalysis`), a .zip export
  (`buildMusicEntries`, `buildZipBlob`), a repair (`repairDamagedAudio`),
  and naming a format's fault (`describeFormatProblem`). Not looked at
  one by one: some may already be kept from big files by their own
  limits. [2.13 · 2.13.005]
- **"Loading library" mid-screen at the very first paint,** for a slow
  start. kr37, 22 Dec. [2.12 · 2.12.009]
- **The desktop app's folder look-through reads every picture** under
  64 MB as it goes (`placeFileAt`, for covers): a folder of images is
  slow. One per folder can be a cover. Found 19 Dec (2.11.030).
- **The shell refuses a file name with ":"** (`safe_rel`), on a Mac too
  (report 2026-12-20-064540-f1c667). For the desktop work.
- **opusgain fails in WebKit** (GitHub's engines run, 19 Dec, runs
  50531313836 and 50533246474): the Ogg copy with its header gain raised
  decodes 6.02 dB louder but its player gets "stuck"; the original plays.
  The same from an app page as from a blank one, so not the page; it
  passed in Linux's WebKit on 29 Nov. The test page's Opus way, not the
  app's playback. [testing.md; 2.8, "Opus on the test page"]

- **The version banner, once windows from before the guard are gone**
  (kr37, 19 Dec 2026; 2.11.019): a few months after one window at a time
  reaches `main`, take out `versionAnnounceStart`, `newerVersionElsewhere`,
  `showNewerVersionBanner`, the strings `newerVersionOpen` and `reloadBtn`,
  twowin and `old.html`, as 2.11.018 did once ("the version announcement
  goes"). [libraries.md, "One window at a time"]

- **A .37p double-clicked opens nothing** (kr37, 18 Dec, Finder: "it didn't have any app associated"): the desktop app should own .37p and offer to import it. [docs/notes/desktop-app.md, "Agreed, not built"]


- **History doesn't show every kind of change** (report
  2026-12-11-155356-e24bb4, kr37: "a possible to-do for later"): Check
  library updating the dates on all files, and audio arriving for tracks
  that had never received it from the shared library (another device
  hadn't sent it), are in Undo's history but the History page has no way
  to show them. [history-and-undo.md]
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
- Stop during an import only takes effect between files. [same entry]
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
- **Engine tests, not yet known** (18–19 Dec; each passes in Chrome):
  silenceshell in WebKit; stoplock and bridge3 in WebKit now and then (a
  track starting off screen refused, code 4; each passed when run again,
  on 2.11.010 too). The four real ones
  found on 18 Dec are fixed (2.11.011–2.11.014).
  [docs/notes/testing.md, "Where they stand"]
- The first run's "Keeping it safe" step: the choices named for what they
  are, and a way back after "No". kr37, 26 Nov. [2.6-2.7 · 26 Nov]
- MP3s are turned up without Web Audio; Opus, WAV, AIFF and AAC still go
  through it. [2.8 · 29 Nov, "Loudness without Web Audio"]
- Whole files still pass through the page in exports, the Splitter and
  "Check stored files". [2.5 · 2.5.035, "Less of a recording in memory"]
- Play it now (a file opened with 37 Player): an MP3 may not seek
  correctly. kr37, 20 Nov. [2.5 · 20 Nov, "The silent WebM, settled"]
- History: a way to jump to a date in a long list; a track moved to
  another artist reads as a renamed artist. [2.5 · 14 Nov, "History redesign"]
- Edit several tracks at once on Edit Playlists (column B). kr37, 20 Nov.
  [2.5 · 20 Nov]
- More in the rows' ⋯ menus (2.9.064): Show in Finder / Explorer / file
  manager, Convert, Check for duplicates, "Send this file with feedback".
  kr37, 17–20 Nov and 13 Dec. [2.5 · 17 Nov, 18 Nov, 20 Nov; 2.9 · 2.9.064]
- Very small windows keep play/pause, the track and next. kr37, 6 Nov.
  [1.x · 6 Nov]
- A watermark when Library's Show hides the rest of the library. kr37,
  7 Nov. [2.0-2.4 · 7 Nov]
- Searching columns C and D of Edit Playlists. kr37, 7 Nov. Open: how to
  go back to just the glass. [2.0-2.4 · 7 Nov]
- Drag an album onto column A to start a new playlist with its name.
  kr37, 6 Nov. [1.x · 6 Nov]
- Switching from partial to full sync: say how much disk space is free.
  Decided (kr37, 23 Dec): in the apps only, the disk's real number (a
  browser knows only its own allowance). The shell gives it since
  2.13.0 (`fs_disk_free`); left: saying it at the switch. [list 11 Nov]
- Edit Playlists: sort column B by track number or title; arrange column A
  alphabetically. [list 11 Nov]
- Library cleanup redraws itself whole after each delete: done for Tracks
  with missing audio (2.9.073) and Tracks that can't be played (2.12.028);
  Audio not in the library still does. [list 11 Nov; 2.9 · 2.9.073]
- Reconsider converting WAV to MP3 by default in a library used in place.
  [2.0-2.4 · 8 Nov, "From the Mac mini"; list 11 Nov]
- The Mac app's menu bar: a Settings… item. kr37, 15 Nov, for later.
  [2.5 · 15 Nov; docs/notes/desktop-app.md]
- wry: issue #1822 was fixed by pull request #1988 (merged into wry's
  `dev` 13 Dec; #1856 closed in its favour), not yet in a release (the
  newest is 0.58.2; a patch release comes next). When it's out: Tauri 2.13
  or later (wry 0.58; the shell has Tauri 2.12.5, wry 0.57.1), the vendored
  wry made the new release, and our change 1 dropped. Changes 2 and 3 (the
  picker as a sheet, big body reads; shell 2.8.1) aren't in wry's `dev`, so
  `desktop/vendor/wry` stays until they are. Offered 13 Dec from kr37's
  fork (kr37/wry): change 3 as pull request #2001, change 2 as issue
  #2002 (the code on the fork's `picker-sheet` branch). The commits
  aren't signed, which wry's guidelines ask for; sign them on the
  MacBook if a maintainer asks. [2.5 · 20 Nov, "Upstream";
  docs/notes/desktop-app.md]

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
- **Sharing by link, Borrow, Mirror, and one home for periodic work.**
  Designed 31 Oct: "Receive updates only" renamed Mirror (the joining
  fixes built, 2.12.018; only what I choose with it, 2.12.021), static
  .37share links, the Shares screen. kr37,
  5 Dec: a link opening a "Try out" tab filled with it, or brought into
  the taker's library (offerings, #15). [1.x · 31 Oct, "Planned…"; 2.9 · 5 Dec, "Sharing by
  link: the API key"; docs/notes/sync.md]
- **Use in place in Chrome and Edge.** Agreed 14 Nov, not built; to check
  on real machines first. [2.5 · 14 Nov; docs/notes/libraries.md]
- **Stitch,** the opposite of the Splitter. kr37, 17 Nov. [2.5 · 17 Nov]
- **Help for each screen,** and on-screen guidance for a newcomer (Edit
  Playlists' columns). kr37, 6 Nov. [1.x · 6 Nov; 1.x · "First-time guidance"]
- **Shared Library Management inside 37 Player** (what `sync.php list` and
  `cleanup` do). kr37, 7 Nov. [2.0-2.4 · 7 Nov; list 11 Nov]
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

- From a .37p, only its recordings, waveforms and pictures, no playlists
  (Merge brings both). kr37, 18 Dec. [2.11.007]
- Rename a library's "37 Player's own files" folder (kr37: perhaps
  "Database"). [2.11.006]
- **pCloud for shared libraries, in the apps** (kr37, 24 Dec: "Let's
  just put pCloud on the TODO.md list"). It can't serve files back to a
  web page; with an app on every platform it would leave out only the
  website in a browser (requests from the shell, not the page). Built:
  only `pcloud-test.html`. [1.x · 1 Nov, "pCloud"]
- Other storage for shared libraries: Dropbox; iCloud and MEGA put
  aside. [1.x · 20 Oct, "Other storage"; desktop/RESEARCH-icloud-mega.md]
- A QR join code. [1.x · "Sync"]
- Whether, and how, the desktop app encourages a backup or a shared
  library. kr37, 7 Nov. [2.0-2.4 · 7 Nov; list 11 Nov]
- Import codes (close to sharing by link). [list 11 Nov]
- Playlists kept as folders of files on disk: an export that writes them
  so. [list 11 Nov]

## Conversation to-dos

Where a conversation leaves what it didn't get to: dumped here under its
name, not sorted. kr37 or a later session moves each line up into a
section above, or deletes it.

    ### <the conversation's name> (date)
    - …

### Next #8, 5, 6, 7 (16 Dec 2026)
- From the Inbox (kr37): "What message could I give to pCloud developers
  asking them to fix their service so that we could use it?" Not drafted
  yet: what pCloud would have to change is in [1.x · 1 Nov, "pCloud"]
  (it can't serve files back to a web page).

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
- The M6's 2,813 newly dated tracks: do the Pixel and HKBC get the dates?


## Still open? (for kr37 to say)

Found in older notes with nothing later that settles them. Not checked on
a device since. Delete what's done or no longer wanted; the rest moves up.

- The in-place limit ("a folder used in place can't be changed") inside
  the shell itself, not only in the page. [2.5 · 14 Nov, "History redesign"]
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
