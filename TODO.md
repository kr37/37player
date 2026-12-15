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

- What message could I give to pCloud developers asking them to fix their service so that we could use it?

## Right now (14 Dec 2026)

Kept current, not added to. A conversation that starts work puts its line
under "In progress" and pushes it to `dev` at once; it takes the line out
when it finishes, and brings the rest up to date.

- **Released:** #68, 2.9.064–2.9.066 (a row's ⋯ menu; no "tick" in
  English; the PIN's words; Help 128's 36 hours), 14 Dec. #67, 2.9.059–2.9.063 (Playing's playlists tab, wide and
  on phones; Auto-hide, on for a new device; a track deleted elsewhere
  isn't kept for details a device filled in; ☰ is the menu on every
  screen), 13 Dec. #66, 2.9.055–2.9.058 ("Cleanup 9t"), 13 Dec.
  `desktop` has shell 2.9.3 (11 Dec) of its own and `main` as of shell
  2.8.0; the shell's own log is in docs/history/shell.md there.
- **Open:** #69, 2.9.067 (Playing's playlists tab 37% wider), 14 Dec.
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

- The page's background work (kr37, 26 Nov; desktop/AUDIT-timing.md): all
  fifteen fixes are built, the last on 12 Dec (2.9.055). **Left:** the
  notice board's safety net looks every 30 s while something waits and
  logs a report it was never given ("the notice board wasn't told: …" in
  the background log). kr37, 12 Dec: "if the log seems clean, first make
  the net less frequent and then maybe remove it". Look for that line in
  reports and device logs; each one is a missing `boardSay` to fix.
  [2.9 · 2.9.055; docs/notes/screens.md, "Redraws"]

#1. iOS app (Tauri 2): try a bare iOS build of the shell on a short-lived `ios` branch off `desktop`, with native playback (Swift/AVPlayer), installed from the MacBook; one long locked-screen session on the iPad. See the conversation "Rust for iPads" (13 Dec).

#2. Rejoining a shared library that was partial sync and now is staying as partial sync with the same tracks and playlists selected, we need a way to say OK. I think that when coming to this overlay directly from joining a library, then OK should not be grayed out at all.

#3a. History / Undo: bringing back particular tracks shouldn't close the
  page after each one; finding the spot again for every track is a drag.
  kr37 (report 2026-12-13-082139-4ff4bc, 13 Dec). [history-and-undo.md]

#3b. On Settings -> Library Cleanup -> Tracks with missing audio. When I (Remove from library) one track, can we repaint without doing the whole check again? I'd like to look at each one and probably delete several in a row. It's disconcerting to have them all disappear and have to get reoriented when they come back.

#4a. Settings -> File Conversion has a lot of information and could use strong visual section differentiation and more attention to user choices. Particularly:
  * Preferred format's selector (Standard, Apple, small, custom) on MacBook is in a smaller font than the rest of the page and doesn't pop out as one of the main controls.
  * Does "These settings belong to the shared library “Rinzin's library”: a change here applies on every device in it." apply also to 'Which files to convert' ?
  * The top informational section with 3 bullets and 1, 2, 3 could be in a box with an info icon.
  * I wonder about a vertical line under Preferred format and also under Which files to convert, similar to what we have with opened playlist folders, even though these aren't dropdowns or openable. Or something else - a box around each section? Or just a bigger font for the header?

#4c. On Settings -> Playback, 1) reorder by putting Allow background processes during playing at the top. 2) Take playback log out of the dropdown - let it be always visible.

#5. A folder used in place that's gone, in a shared library: ask once
  whether to fetch its tracks from the shared library. Agreed 11 Nov.
  [desktop/PLAN-library-backups-sync.md, section 10, item 4;
  docs/notes/libraries.md] --When would we notice this - just when playing?

#6. After a Move, offer to remove the folders it emptied. kr37, 15 Nov.
  [2.5 · 15 Nov]

#7. **Copy to another library makes tracks no device can fill:** a track
  copied without its recording keeps `hasArtwork` with no picture
  (`copyToLibraryNow`, `trackForCopy`), so in the target's shared library
  this device tries to send artwork it hasn't got every round and all wait
  for a recording only the source's shared library has. kr37's MacBook,
  11 Dec ("sending 45 files", 39 never arriving). Likely 2.8.020's
  question too. To decide: skip, fetch first, or not count it as ours to
  send. [2.8 · 2.8.027]. It seems that at Copy to another library, if there are incomplete tracks, we should give a dialog asking the user what to do:
  "Some tracks you are copying haven't reached this library yet. They have no audio, and cannot be sent." If the tracks are in playlists, give the choice: A) Replace tracks with Stop markers OR B) Just remove the tracks from playlists, or C) Don't send playlists that are missing tracks.  Is that logical?

#8. For Check library, allow the user to decide which checks, and give info on when the check was last completed and whether we recommend doing the check. So each line starts with the switch, then the title of the check, and then last run: ..., and (recommended). Then the check library button just does those checks. Put a line(box) around the whole section to make it clear.

#9. On Duplicates, try to put together the best package for the user to decide on. If one track has no audio on this device, use a different track's audio, but if somehow the track without audio is the only one with an image, then Take from this copy: Artwork. If another track is the only one with an artist, use that one's artist. And in any event, give some note for any track that doesn't have audio (or maybe we even should have a dialog warning?

#10. At Update now, the reload's cut-off requests are logged as "Tauri's
  slower route" (`desktopIpcSwitched`; desktop-app.md says never seen) and
  "receiving/sending stopped: Load failed". kr37's MacBook, 10–11 Dec. I don't know what this means, but can you fix it?

#11. Review the Fixes and small changes section of this document, looking for the easy ones. List them for me for a final decision to do them.

#12. **Personal use mode:** Two questions: 1) Can we adjust playback speed? I've had some phone apps (Maple Player?) that gave two modes of speed adjustment - one was better for spoken voice, and one better for music. Here I'd be more interested in voice. 2) Playback position remembered. For personal use, we often have teachings that we're listening to as part of our Buddhist training. If I don't finish a teaching in the morning, and then later want to play my prayers, and then tomorrow resume playback of the teaching, it'd be very helpful if my place was kept. So, could we, on aevice basis - not shared, keep track of playback position in tracks or maybe one playback position per playlist?  If these are both doable, then in All Settings either one switch, 'Personal mode: Remembers playlist playback position and allows adjusting playback speed'. Or maybe just two switches with no 'Personal mode' name. In any event, they initially default to Off. When on, then we add a speed control dropdown to the Playing toolbar, and we remember playback position for all playlists.

#13.  **Stitch** the opposite of the Splitter. Put in the Edit Playlists toolbar a button that simply concatenates all selected tracks into a single track. Pop up a dialog giving options for the track's name, track #, Artist and Album. I think we have to require that the selected tracks be consecutive. It could envision rare cases in which it might be useful to have a silence a mere fraction of a second between two other tracks, but our silences seem to be limited to integer lengths. Could we allow a user to type in a fractional length to silences?

#14. **Multiple libraries on Playing** - On Playing, in the Playlists rail, can we display and play from any playlist in any library? I envision, if there are 3 libraries, each would have a header bar, only one would be unfolded/displayed at at time, the active library (which can presently sync and be edited) is the top library (unless flipflopping order ends up being disorienting, in which case we need a different way of indicating the active one), the other libraries cannot be edited, all the header bars are always visible - they don't scroll off the page, but whichever one is open scrolls/has a scrollbar. If a playlist from a non-active library is playing, then there'd be no 'Edit' link by the playlist name.

#15. A big assessment/consolidation of the various ideas of ways of sharing to others, in particular for overlap:
- **A library without the cloud ("Wi-Fi share", "Nearby").** 
- **Sharing by link** - One that I frequently envision is being able to give a friend a link to a playlist folder for a particular retreat. It probably has different playlists for the first, last and middle sessions, and maybe a special one for the very last session of the retreat. Then they can A) Enter the link into any browser, and start playing in 37 Player within a few moments, or B) in 37 Player go to Import/Export and choose 'Enter share link'. I guess it would have to create a new local library. Then they could switch to it and copy to another library. Maybe the dialog offers 'Switch to this library now?' When first connecting, a dialog should mention something about "Be sure to purchase any copywritten materials yourself as well. Using copywritten materials without paying is stealing and creates the karma for poverty in the future." This seems to require that they have a shared library with somewhat unrestricted read access - Google drive library with View/read access, or a special read-only link on the droplet.
- Would you scan this and other documents, looking for references to other ideas that relate to sharing?


## For kr37: to do, to try, to decide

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
- To try (2.9.053–2.9.054): In Safari, the top bar's backup: the
  background log says "backup by hand: making a full backup of …", then
  "handed to the browser to save". [2.9 · 2.9.053, 2.9.054]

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
- To try (2.9.046–2.9.048, test.37player.com and the d app's page): 
  On the MacBook it should now say about 20.0 s, not 25.8. In any browser
  (the Surface's Edge, an iPad), a recording up to 4 hours long, such as
  the 637.7 MB "A 440Hz 2 hours", converts by itself after an import
  (2.9.050); a longer one is left for Library cleanup, whose warning now
  speaks of its length.
  Nothing else should look different. [2.9 · 2.9.046, 2.9.047, 2.9.048]
- To decide (report 2026-12-10-234248): when a same-name file's library
  track has no audio here, say so in the review and choose Replace for it?
- To look at (report 2026-12-11-055454): two big imports at once froze the
  app; the first review's same-name list never filled in, and OK and
  Cancel were out of reach. Not looked into yet.
- To decide (report 2026-12-10-064733): a WAV over 500 MB imported in a
  browser is sent to the shared library as it is (1.35 GB on Safari),
  since automatic conversion leaves big files alone there and only a file
  *waiting* to be converted is held back (`convertSoon`). Hold big ones
  back too until converted or chosen, or ask at import? [2.9]

- Copy to another library into the Drive library again: it
  says how many were given their audio or artwork from here, and the Drive
  library's sync log says they weren't downloaded. [2.9 · 2.9.001]

- To try, an iPhone: after a call with the screen locked, does Playing
  carry on by itself? [2.6-2.7 · 2.7.012]
- To try, an iPhone: the Home Screen app keeps the choices made in Safari.
  [2.5 · 2.5.051]
- To try, IKRC's old MacBook: converting while playing. Only if it shows
  "the window didn't respond" is the audit's fix 17 needed.
  [2.5 · 20 Nov, "The audit of every place"]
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

- **Can't read is not can't play, at import** (report 2026-12-14-184619-fd1c4f, kr37 14 Dec): 105 real MP3s (ID3v2.3), used in place from a folder Safari had just unzipped into Downloads, were queued for converting, and sending then logged each as "its file can't be read on this device". Most likely macOS kept the app out of Downloads, so the import's playability check couldn't read them and `keepUnplayableImport` marked them as needing conversion (`convertAfterImport` → the converter, which can't read them either). A file the import can't *read* should be told apart from one it can't *play*: said as such ("can't be read here", with where it is and a hint about the folder's permission), not marked `needsConvert` or queued, and tried again once it can be read. A WAV inside a .mp3 name is still converted to MP3, as now (kr37).


- **The tests that fail, to look into together** (kr37, 11 Dec, "Cleanup
  9r": "one of these days we'll need to investigate them"). The full run
  of 11 Dec on 2.9.054: 221 of 228 pass. brake.js, leaveunsent.js and
  missdel.js had one cause, fixed in 2.9.060 (a track deleted elsewhere
  kept for details a device filled in). Still:
  - clocklead.js: no result (the clock is never held, so it fails reading
    the samples, line 38), since 6 Dec at least; likely the session's
    audio timing. [2.9 · 2.9.002]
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
- twolog.js fails now and then in WebKit (GitHub's run): one window's
  lines missing from the other's view of a log ("0 + 6"), the playback
  log one time, the background log another. On `dev` after 2.9.055 it
  failed 2 of 6 WebKit runs; on 2.9.054 it passed 5 of 5; Chrome and
  Firefox always pass. Lines lost only with two windows in Safari.
  Found 13 Dec. [2.9 · 2.9.055]
- A dialog left open holds back another window's library change
  (`applyPendingSync`), and a conversion finishing in that window then
  can't be saved ("out of date", its result lost). Seen in conv4.js,
  which now answers "Keep the originals?". Found 12 Dec. [2.9 · 2.9.055]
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
- Library → Table: a path column. [list 11 Nov]
- Switching from partial to full sync: say how much disk space is free.
  [list 11 Nov]
- Edit Playlists: sort column B by track number or title; arrange column A
  alphabetically. [list 11 Nov]
- The status bar: clicking a job's message should open that job's dialog,
  not the newest one's. [list 11 Nov]
- Library cleanup redraws itself whole after each delete. [list 11 Nov]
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
- Only one window of 37 Player at a time, as some apps allow one
  instance. kr37, 12 Dec, musing: several windows are probably rare, and
  not during critical sessions. [2.9 · 2.9.055]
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
