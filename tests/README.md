# 37 Player tests

Browser tests that drive real Chrome through Puppeteer, against a **test copy**
of `../37-player.html` (the real file is never changed) and a local copy of
`../sync.php`. Written while building shared-library sync and screen-off
playback (October 2026); each prints `ok` / `FAIL` lines and ends with
`ALL OK` or `N FAILED`.

## Setting up (once)

Needs Node, PHP (command line), Python 3, ffmpeg and Chrome or Chromium.

```
cd tests
npm install                 # puppeteer-core only; it uses your own Chrome
./make-fixtures.sh          # makes the test audio in tests/www (about 1.3 GB, mostly WAVs)
```

## Running

```
CHROME=/usr/bin/google-chrome ./run-all.sh            # everything, over an hour (ask kr37 first)
CHROME=/usr/bin/google-chrome ./run-all.sh --quick    # the quick set, about 15 minutes
CHROME=/usr/bin/google-chrome ./run-all.sh --topic sync   # one topic's batch (several: sync,playback)
CHROME=/usr/bin/google-chrome ./run-all.sh miss play  # some
```

`run-all.sh` builds the test copy, starts the two servers, makes a fresh
shared library for each test and prints one line per test, with how long it
took. Each test's full output (and any screenshots) goes to `tests/shots/`.
Which tests there are, each one's topic and marks (the quick set, Chrome
only, not run by run-all.sh) are in `topics.txt`: a new test gets its line
there, or no run has it (run-all.sh names any test file missing from it).

By hand: `./serve.sh` in one terminal (servers on ports 8861 and 8870), then
`node miss.js "$(./new-library.sh)"` in another. `e2e.js` takes two codes:
`node e2e.js "$(./new-library.sh)" "$(./new-library.sh)"`.

`run-all.sh` loads `quiet.js` into each test run in Chrome, and a test run by
hand can have it too: `node -r ./quiet.js firstplay.js`. With it, a goto or
reload that waits for the network to go quiet (`networkidle0`) doesn't wait
on a paused player's audio request, which Chrome sometimes leaves open for
good; without it such a test now and then stops at "Navigation timeout of
30000 ms exceeded", for no fault of the page's.

**On the files store:** `STORE=opfs python3 make-debug-copy.py` builds a test copy whose libraries are files (OPFS) instead of IndexedDB, so the same tests check that storage. Tests that open IndexedDB themselves (conv, e2e, full, libs, notloaded, …) can't run that way.

## How it fits together

- `debug-hooks.js` — the app's functions the tests reach (`window.__dbg`,
  `__dbg3`, `__st`, …). Top-level functions aren't on `window`, hence hooks.
  If the app renames something a hook uses, the test copy fails to load: fix
  the hook here.
- `make-debug-copy.py` — app + hooks → `www/37-player.html`. Also lets a test
  pretend there's something to sync (`window.__fakeOut`). One window at a time
  runs in "warn" mode there (`window.__p37WindowGuard`): a second window of
  the same browser opens the library anyway, so the tests of several
  windows still run; onewindow.js sets "on".
- `engine/` — the sync merge engine's tests, in plain Node, after
  `extract-engine.py` pulls the `SYNC-MERGE:BEGIN/END` block out of the app.
- The phone/tablet tests emulate a touch screen and simulate the app leaving
  the screen (`document.hidden`). That tests 37 Player's logic only; what a
  real phone does has to be checked on the phone, with Settings → Playback →
  Playback log.

## The tests

By the topic each guards (`topics.txt`, which `run-all.sh` reads; the topic files are in `docs/notes/`), in the full run's order. ⚡ marks the quick set (`./run-all.sh --quick`); `./run-all.sh --topic <topic>` runs one topic's. Each test's opening comment says more.

### playback

| Test | What it checks |
|---|---|
| play | Pressing play on a track still downloading: one download, no restarts, never starts by itself |
| bridge3 ⚡ | Screen off: silent loop through track → silence → track, lock-screen buttons |
| silclock ⚡ | A silence ends on time with no animation frames or timeupdates (a covered window on a Mac), 1.4.158 |
| stoplock ⚡ | Stops keep the lock screen ready; ▶ there continues (as an iPad) |
| ph | Pausing off screen keeps the lock screen ready; ▶ resumes (as an iPad) |
| pausesync | Syncing after a pause keeps the paused track on the lock screen |
| noloop | No silent loop on a computer (paused or stopped off screen, track → silence → track); a key the desktop app refuses doesn't stop device.json, 2.5.046 |
| awk2 | "Keep syncing with the screen off": starts, gives way to playing, resumes, stops when done |
| delplaying | Deleting a track that's playing (1.4.162): the confirmation says so; Cancel keeps it playing; Delete stops it and deletes; another track's delete says nothing and playing carries on |
| playloud ⚡ | Loudness on Playing (1.4.128): By album / Off / By track, the Loudness switch showing each track's adjustment, a track's own volume in bold, Library's albums |
| levelwatch | Web Audio kept running while a turned-up track plays (1.4.188): the context suspended by hand runs again within seconds and the log says so; the watch runs only while such a track plays (2.9.037) |
| hookin | A player holding a track that needs turning up is hooked in to the sound engine at the click that starts it (2.6.005): paused, at once, keeping its place; a play with no engine (a media key) is held a moment while it starts, then plays turned up, or, if it can't start, stays paused with a note asking for a click (2.6.008: never unboosted); a track turned down isn't. Every player follows Playing's slider (the Library's player at half way: a quarter of the gain) |
| volume | The Playing volume is kept per device (a reload doesn't put it back to full) and squared (half way is -6 dB) |
| stuckpause | Pause still pauses after a passing error on the player (it used to mark any track "stuck", and Pause then played) |
| wakeplay | A computer's Media Session "play" on waking, after a "pause" that found 37 Player paused, is ignored once (2.6.000); a real pause, within a minute, something played since, or a tablet: play plays |
| clocklead | The Linux app's clock and the sound (2.5.005): through Web Audio WebKitGTK counts a second as played at a start, so the page holds the clock still while it's ahead (`__fakeClockLead` stands in for the leap) |
| nextready ⚡ | The next track ready before it's needed (2.5.036): past a silence it's made ready and starts "ready ahead"; nothing past a stop |
| soundinterrupt | An audio interruption (2.7.012, 2.7.020): the engine asked to run again first; only still held after 3 s does Playing pause, keeping its place, and carry on by itself; nothing pauses during a silence |
| mp3turnup | MP3s turned up in a copy, no Web Audio (2.7.040): a quiet MP3 (+12 dB) plays from a copy made ahead, 8 steps, the same size, decoded 12.04 dB louder, the player trimming the rest; a loud one from its own file at −6 dB; the Library's player the same; too big for a copy (limit lowered to 50 MB), and not an MP3, play at their own level with "Play it at its own level"; not an MP3 goes through Web Audio by default; as on an iPad (the player's volume fixed), a loud MP3 turned down 4 steps in a copy. Needs www/ten.mp3 and long2h.mp3 (make-fixtures.sh) |
| lockguard | The player plays only when 37 Player asks (2.7.019): a start it didn't ask for after its own pause is paused again and logged; one after a pause it didn't make stays; a silence skipped to names itself on the lock screen |
| restoreview | A session put back at a start shows its own playlist (2.7.028), not "Viewing a different playlist"; with nothing put back, the last one looked at |
| readagain | A track that won't load, read again (2.8.016): one that fails as it starts (a broken source, given once by the test's hook) is read again and plays, the log giving the stored file's and the copy's sizes; failing twice, it says so with the dialog, and Play then reads it again and it plays; a queued track that fails is read again and stays queued; a track with no copy the same. Needs only the page server |
| presscoming | A track still on its way, pressed (2.8.019): ⏭ while playing stops the one playing, queues the next, and fetches it first (the "pressed" hold); it comes within the wait and starts, the log saying how long; it doesn't, and "Not here yet … Press play again", nothing playing, still queued, then Play plays it; ⏭ while paused queues it and fetches it first, no dialog; a download once marked as having closed 37 Player is fetched when pressed for. Needs ./serve.sh |
| playread | Play's read has a limit (2.9.023), 1.5 s here, with the recording's read held (hook `__pread`): a row pressed while another plays, the dialog after the limit and the track playing unchanged, the log's line, nothing started when the read answers later; a track's end with the next read held, the dialog and nothing started later; with the read answering, a press plays at once |
| putbackgone | A track Playing was on whose file is gone from the disk can't stop the start (2.10.008): no page error, the theme applied, the desktop app told the page started |
| iosnative | The iOS app's own player as Playing's player (2.10.003), with a fake app's player on the stand-in shell, the page as an iPad: Play hands it the playing playlist (each track's file and level in dB, silences, stops); pause, seek and play again are its buttons; it alone moves on and the page follows (an item's end, the lock screen, a silence, a stop, the playlist's end); an edit or the slider goes to it; a preview asks it to let go of the sound first; off screen the 5 s save takes its place and item; no Web Audio, no silent loop |
| mp3gain | Not a browser test: mp3gain-test.html's code (turning an MP3 up by changing each frame's global gain) checked against ffmpeg, on MP3s of every kind made by LAME and ffmpeg (MPEG-1, 2, 2.5; stereo, mono; CBR, VBR; checksums; ID3 tags): same size, nothing else changed, decodes with checksums checked, every sample exactly ×2 for +6 dB, one step +1.5 dB. Needs ffmpeg and lame; not in run-all's list. `node mp3gain.js` |
| opusgain | The test page's Opus way (mp3gain-test.html): longfmt/x.opus (Ogg, stereo) and x.webm (mono) with their header gain raised 6.02 dB decode 6.02 dB louder in this browser's own decoder, keep their size, and play in an ordinary <audio>. Run in WebKit (Linux's GStreamer, not Apple's) and Firefox through the engines workflow. Not in run-all's list (the app isn't involved). Needs make-fixtures.sh |

### sync

| Test | What it checks |
|---|---|
| e2e ⚡ | Joining from Settings, two devices syncing, a second library |
| fold ⚡ | Folders and playlists moving and deleting across devices |
| rev | Review changes: arrows, dependencies, applying |
| part ⚡ | Partial sync: what comes, what stays, deleting |
| dup | The same recordings imported on two devices are matched; since 2.2.025 the joining device's copies, being the same files, are kept under the shared IDs and none is downloaded |
| miss | Tracks not arrived yet, made in the order an import writes: banner, "waiting for (device)", Library cleanup's "Waiting for (device)" then "Waiting to download" groups, clearing when they land |
| pk2 | Waveforms on the server: flat ones never sent, real ones replace flat ones |
| big413 | A file the server refuses as too big isn't sent again at every sync, and the status says so |
| twowin | A window from before one window at a time (old.html: 1.0.000, the guard off) is told a newer one is open, stops syncing and asks to be reloaded, whichever opened first; the new one has 37 Player (back in 2.11.019) |
| choose | What's on this device: unticking, New, ticking, albums, back to Everything |
| emptyshared | A shared library with nothing in it yet: joining it sends everything up without "use the shared library or combine", and restoring a backup on a device joined to it restores straight in and stays joined |
| dlcrash | A download that closes the page: noted first, named at the next start, not received again by itself, received at Sync now |
| pieces | Receiving in pieces (256 KB here): byte for byte, carried on after being cut off, a file that comes out the wrong size not kept and not retried until Sync now |
| piecesup | Sending a big recording in pieces (1.4.187): it goes up in pieces, the server puts them together byte for byte with nothing left behind; a lost piece is sent again; small files still go whole |
| reconcile | Two copies of one recording when a device rejoins (1.4.190): the same recording (nothing downloaded), one that never reached the server (this device's kept and used), both good (the newer wins, the other into Undo's trash); each choice in the sync log |
| rejoin | Joining again after leaving partway: a track whose audio never arrived counts as needing it (the choices say what will download, and it is fetched); an already joined device that loses a track's audio gets it back on Sync now |
| copied | A joined library opened by another install (a copied folder, 2.2.021): no sync until asked; another device needs a new name and then syncs under it; "This is still" adds the install; closed, Settings says why and Sync now asks again; a join from before is taken as this install's |
| leave | Leaving through Settings (2.2.027): says how many tracks never arrived; removes them; a playlist left with only a stop counts as empty; defaults (closing the first question) remove the empty one and trim the other; the other choices keep it empty and remove the other |
| dbl | An MP3 with two ID3 tags in a row, which looks like Safari's damage, received in pieces on an iPad (1.4.082): kept, not refused for good |
| switchsend | Switching library while audio is still being sent: 37 Player asks, in words, instead of the browser's "Leave this page?" |
| leaveunsent | A device that leaves takes the tracks it never finished sending out of the shared library (they stay in its own library): the Leave question says so, and another device stops listing and waiting for them |
| missdel | Deleting a track whose audio hasn't reached the shared library, on a device with everything (2.5.041): the dialog says who still has to send it and offers Only on this device or Delete everywhere; each does what it says |
| netlimits | Time limits on the shared library's requests (2.7.009, `fetchWithLimits`, its own small server): no answer given up after the small limit, a body that stops after the quiet limit, a slow body never cut off, an upload given time for its size |
| latestgone | A shared library that goes back (2.8.002; report 2026-11-29-211719-bc7517, a full disk on the droplet): the page, answered as the old sync.php did (version 0 and no list, or an older version, in full or "not modified"), removes nothing, saves nothing and stops with an error that says why; sync.php with "latest" empty, missing or wrong answers with the newest version kept, never writes over a version, refuses a save with "latest" behind the versions kept, and refuses uploads that would leave less than the reserve free (507) |
| receivepace | The receiving pass's pace (2.8.028): 30 s after the start, 3 minutes after ten quiet minutes (said once), 30 s again after Sync now, Get them now (which still fetches at once) or a new version; a round with nothing new changes nothing |
| rvopen | Review changes and What's on this device open at once (2.8.032): with a sync round under way, the page shows Checking… in about 150 ms and fills once the round ends; closed while waiting, nothing opens after |
| brake ⚡ | The brake on big removals (2.8.005): two browsers, 30 tracks in three playlists; the iPad deletes 25 and the Mac's sync holds and asks (how many, which version, the iPad), Decide later stays held, Sync now asks again, Keep puts them back for both with their places in playlists, deleted again and removed here as an Undo step; 3 of 5 go through without asking. |
| receiveonly ⚡ | Receive updates only as a followed library's manners (2.12.013): a device that sends and a room's laptop with a second library; switched on from Edit Playlists the tabs dim, Settings stays and closing it lands on Playing; the header's lock is shut and its press says what this is and how to make changes (kr37's words, 2.12.014; "receives" in italics; OK and View settings); Edit Playlists, Library, an import by both doors and a conversion are refused while a track plays on; Import / Export keeps what reads and Shared library; Library cleanup and File conversion say it; another device's change still arrives; with a PIN the way to the switch asks for it; switched off the lock opens; a reload from Edit Playlists comes back on Playing. 2.12.030: a copy into it from the other library here is refused before anything is handed over, the library named; its button opens that library; with the switch off the copy goes. |
| peek | The peek (2.12.015): another shared or followed library on the device looked at by housekeeping, one read each, nothing changed there. sync.php: a library shared from another device beside one of this device's own; nothing new, nothing said; a change saved elsewhere marks its header "New" (and, open, a line); never while anything plays (the turn after does it); "New" pressed while playing asks first; opened, its round brings it in and the mark goes. Google Drive (fake Google, token.php): a followed offering's new edition, one read of its file, not again within six hours, brought in when opened; a Drive library's newest version by one list; its sign-in gone, passed over quietly with the mark kept and the open library's sign-in untouched. Needs sync.php, a join code, and ports 8862, 8871, 8872 |
| dropoffer | Offerings from the droplet's libraries (2.12.016, TODO.md #15 step 4), against the real sync.php: made from Export (one PUT, sizes filled in from the disk; the link d.<ID>_<library>_<server>), listed in Settings; with no join code the link reads the offering's file and the files it lists and nothing else; Import now, Follow, edition 2 brought in, turned off (kr37's words), past its expiry, `cleanup` keeping what a current offering lists, an older sync.php said |
| offerpart | An offering's row in Settings → Shared library → Offerings (2.12.034), against the real sync.php: on a phone its buttons are under its words, which have the row's width (beside them the words had 137 of 349 px, five lines), and beside them again at a computer's width; on a device with Only what I choose that holds one of an offered folder's two playlists, the row says not all of it is on this device and offers no Publish (it said "Changed since edition 1." and would have published an edition without the other), the door from Export says the same and publishes nothing, and with none of it here it says the same, not "Not in this library any more"; on the device with everything, "Changed since" with Publish and "Not in this library any more" as before |
| pick | The picker (2.12.017, TODO.md #15 step 5), against the real sync.php: Export → A link → "Playlists from different folders…", the tree with tick boxes opened at what was chosen, folders ticking all inside, the name suggested and kept once typed, one thing picked as an ordinary offering; made as one folder by the offering's name (`covers.picked`); Import now into Received; Follow; Settings → Offerings → "What it holds…" changing the picks into edition 2, the folder keeping its ID; "changed since" for picks |
| readcode | A join code that only reads (2.12.018, 2.12.021; TODO.md #15 step 6), against the real sync.php: made in Settings → Shared library → More, shown with Copy there and afterwards in Settings (one from before sync.php kept it says so), a new one stopping the last, turned off, and by `php sync.php readcode`; with it every read but the logs and no write but its own log (403, X-Read-Only); a device joining with it is asked Everything or Only what I choose, with Receive updates only held on, sends no change (no version, a write not even sent) and does send its log; with Only what I choose nothing comes until chosen, what's chosen follows the shared library, more is brought and some taken off, and the shared library gets no version from it; from a library with tracks of its own it's refused; the joining fixes: the starter removed before the first sync, Receive updates only asked in the join's own question, with Only what I choose too, by the library's own join code, and the two together in Settings |
| meet | Meeting another device (2.13.000; the Wi-Fi share's step 1), against the real sync.php, two pages in one Chromium. Since 2.13.034 no screen sets this between a library's devices (the panel, its switch and its test are gone; the code is kept), so the test sets `cfg.meet` by its hook after every load. The noticeboard: a round's first request checks a device in (`dev`, `due`) and its headers say who else is in, on which network, and whether a note waits; a note taken once, gone after ten minutes, refused over 64 KB; a join code that only reads may use it; leaving; no address kept. The page: nothing said with the setting off; a connection asked for by hand and answered at a look, the answer made just before a look; one answered at the other's round; bytes each way, as sent; a request it doesn't know, and one while playing, refused; a request never answered given up at its limit (4 s here); the other page reloaded; an offer found after its last look left alone; both offering at once (the earlier name's stands, and both who asked get the one connection); closed when idle, the other end told; set off; nothing of it in Settings → Shared library → More, and a library that had the switch on has it off once loaded again; its lines in the background log. What a connection that didn't open says in Chrome on Android, and a closing page leaving the noticeboard (2.13.004). The audit's fixes (2.13.006 to 2.13.014): a request given up closes its connection; an answer made late reads the clock again; the due time a round says, a long round asking for its notes, an offer found too late answered with one in return; an overdue device said so, and a phone or tablet leaving the noticeboard while hidden; whose name it is (a key for each device, a name held by another, a name free after seven minutes, an older page and an older server); a slow sending not given up while its bytes go; a wait with a limit; more devices in than a header lists. |
| nearby | Nearby, step 1 (2.13.016; desktop/PLAN-nearby.md), against the real sync.php; no library. **The room** by itself (`op=room`): asked for before its giver made it, empty and nothing kept; the giver's first request makes it, named from the giver's key; a taker sees the giver and that it is the giver, leaves it a note, the giver takes it once; nobody else under the giver's name (409) nor as its giver; a key, a room and a device needed (400); a note over 16 KB (413); no address or key kept; gone when its giver leaves (a late leave from the page before a reload doesn't count) or hasn't been heard for seven minutes; a 21st room from one network refused (507) and stale ones swept when a new one is made; a room made this moment left alone. **The pages** (pieces of 256 KB): a giver holding a room with two recordings; a taker's 7 MB track comes in 28 pieces asked for in turn, then its first and last 64 KB checked against the giver's, byte for byte (SHA-256), nothing left waiting; one connection, the taker's offer timed to the giver's next look; Chromium's giver reads the stored file as one stream, never a slice; a small one in one piece; cut off part-way it keeps its pieces and carries on from the next; the page reloaded part-way carries on by itself; a giver that is playing serves nothing; a file the room doesn't list (404), past its end (416), over 16 MB a request, a taker serves nothing; a recording changed on the giver's device between pieces is dropped and comes afresh; a stream of the stored file that fails half-way on the giver is read again from a new one, and failing twice the taker is told at once; two takers at once (one of them the desktop app through the stand-in shell, onto one file); the desktop app gives from the disk; a device's own room can't be taken from; the giver's looks at housekeeping's pace; a phone's page hidden leaves and is back when seen; a page that closes and a giver that leaves take the room with them. `node nearby.js` |
| nearby2 | Nearby, step 2 (2.13.017; desktop/PLAN-nearby.md): Give, through the screens, against the real sync.php; no shared library. The giver: Export's "A link (an offering)" asks where its recordings come from, the shared library's choice closed with why; made, the link names the room and the offering, its dialog says what a giving device has to do, the room is held and looked at briskly; its row in Settings → Shared library → Offerings. A taker: the card says whose device they come from, Import, the progress in the status bar, both recordings byte for byte, the giver told. Who is taking, in the giver's row and status bar, and that a device has all of it. Two takers at once. Cut off part-way (the taker's rows say whose device it waits for, the giver's row that it stopped) and carried on by itself; a page reloaded part-way. A giver that isn't there (the card waits and goes on by itself; where the system refused the local network it says where to allow it, 2.13.034), one that is playing, a device with no WebRTC (2.13.025), the giver's own link; the giver's page loaded again. A recording deleted on the giver: said first, the taker gets the rest and is told, the row says it changed, edition 2 published. Turn off. Playlists from different folders given from this device. Since 2.13.019: a device with no name is asked one before its first offering, and the taker reads it; the test's sync.php is All settings' server address, and another set while an offering is given leaves its room and link where they were. |
| nearby3 | Nearby, step 3 (2.13.022; desktop/PLAN-nearby.md): Follow, against the real sync.php. The card of an offering given from a device has "Follow it", its line saying when editions come and from whose device; followed, the library fills from that device byte for byte; Settings → The offering says how it keeps up and whose local Wi-Fi the link serves, without "Link with instructions". The giver away: "Look for a new edition now" names the device waited for, the next look is 4 minutes on and then 8, the log says it once. Back in front with the last look having found the device away: it looks again by itself, at most once in five minutes. The giver back with edition 2: taken, with its new recording. Followed while the giver is away: nothing is here yet, Settings and the rail say whose device it waits for, housekeeping's line is due 4 and then 8 minutes on, and its turn fills the library once the device is there. From another library: the peek passes it over while its device is away, is made due when the two may have met, and marks edition 3. Turned off: the follower's look says so. Screenshots: shots/nearby3-*.png. |
| wentback | A shared library that really went back (2.8.008): two browsers on sync.php, two versions deleted for good from the server; the Mac stops and explains, Not now leaves it, Sync now asks again, put up as the version after the one it had; the iPad carries on by itself with both changes; the version it went back to stays kept. |
| sendyield | Sending gives way to receiving on a slow connection (2.8.011): the iPad joins with a recording of its own; a recording being sent is never answered and downloads are slowed while one is; sending stops and waits, the Mac's 5 recordings arrive, then sending carries on and the iPad's reaches the shared library. |
| chooseorder | What's on this device keeps the shared library's order (2.8.025): a device holding P1 and P5 selects P3, which lands between them, and after both devices sync the shared library's order is unchanged; the same inside a folder. Needs ./serve.sh |
| artnothere | Artwork with nothing here to send (2.8.026, logging only): a track marked with artwork that isn't stored, in a version the shared library has no file for, is named once in the sync log with what's here and what the shared library has; not again while nothing changes. Needs ./serve.sh |
| earlyend ⚡ | A sync round with nothing new ends early (2.9.005): two browsers; once a round has finished, the next makes one request (304) and posts nothing, says "checked: nothing new" and "Last synced"; a loudness made here (outside the backup's fingerprint) still goes up and arrives; a change there comes in; Sync now, the base moved back a version, and the brake's "put them back" make full rounds; a recording taken from storage is listed and fetched again by rounds that end early; an edit saved while a round finishes (its base's save slowed) goes in the next round; quiet rounds share one counted line (2.9.008); after a round that ends early the sending pass runs only when not In sync or an hour since it looked, and then sends again a file gone from sync.php's folder (2.9.010) |
| absentrace | The absent-recordings repair (2.9.007): a recording stored and taken off the list to fetch during the round isn't listed again (it was downloaded twice); one really gone is listed, and said once |
| failline | Failed sync rounds in a row share one counted line (2.9.020): requests to sync.php refused, four rounds on one line "…, 4 times, the last at …", "still running" held meanwhile; another error (a 500) starts its own line and counts in turn; over 10 minutes since the last count, a new line; reachable again, the quiet round's own line and the status idle |
| outlimits | Requests outside the sync have its limits (2.9.021): with their requests held unanswered, Check for updates says "Couldn't check" after the small limit, token.php's status counts Drive as not set up, About's converter line says "?"; a download whose body stops is given up after the quiet limit; each in the playback log, not the sync log; an ordinary download comes whole. Its own small server on port 8883 |
| rounddead | A sync round with no progress is given up (2.9.024), 3 s here (hook `__rdead`): with the base's read held, a full round given up at the limit, its line naming "reading the base", the status an error, the lock let go, the next round set up; the read answering later, nothing more written; the next round goes through; a round slower than the limit in all whose steps each come under it isn't given up |

### google-drive

| Test | What it checks |
|---|---|
| drive ⚡ | Google Drive libraries against a fake Google and the real token.php: sign-in, making a folder, joining, a true tie, an expired token, signing in again; the newest version in Drive's trash: nothing synced, the message names the trash, Free up space deletes nothing (2.8.006); two devices both counting one save as theirs, Drive's list behind: both changes kept (2.8.007); two versions deleted for good: it asks, mentioning Drive's trash, and puts its library up after the version it had (2.8.008); joining while Drive lists no versions of a library with recordings: stopped, nothing sent up, and carries on once they're listed (2.8.009); Drive's settling marker beside the base, read instead of the base (2.9.009) |
| offering ⚡ | Offerings on Google Drive (step 1 of TODO.md #15), against the fake Google and the real token.php. Making one (2.11.037): Export's third choice and when it can't be chosen (the reason on a line of its own, 2.11.039); the sentence before a first offering, once; the Offerings folder and the offering's own file; only the files it lists opened to the link, its own last; Google's "slow down" waited out; a track not on Drive yet refused; one interrupted, then finished or removed; Settings → Shared library → Offerings on two devices, Copy link, Turn off (the files no other offering lists closed, its own file left saying it ended); Free up space keeping what an offering lists. Taking one (2.11.038): the link opening the app's page at /offering, its address made the app's own; a first visit (the language, then the card; without folder access, as Safari or Firefox on a computer, Chrome or Edge suggested first and its Copy the address giving the offering's link, 2.12.029); the card (name, whose library, counts, the note, what this browser holds); Use it here: Received, tracks with waveforms at once, recordings after, a pressed track first, all read with the key; a pasted link in Import / Export → Open an offering, nothing fetched twice; the very same file under another ID; Google not answering; where it can't be read yet; a tab standing aside passing the link on; into a shared library and on to its other device; an ended offering, at its link and for tracks still to come. 2.11.039: the card in the library it was offered from; after an import, the rail's open header and the playlist in view (left alone while something plays); the status bar counts tracks, as the toast does. 2.11.044: the library's folder shared by link in Drive (said before making; Turn off in words, then Finish). 2.11.040: an answer the page may not read, and the log's line saying what did answer. 2.11.041: one failed recording passed by (2.11.043: Google holding back the network's downloads stops the pass and the rows say so, and the card says so); in a shared library, a track still coming isn't listed for the shared library too, and is sent on once. 2.12.000: an app taking one, the stand-in shell reading with a key of its own (the page's made wrong): the card and its wording, the hold said at once, the recordings written to the folder in pieces by the shell, none through the page; a shell without the flag offers the browser. 2.12.001: "Open in the 37 Player app" on a browser's card; a link handed over by the stand-in shell, running and at a start. |

### libraries

| Test | What it checks |
|---|---|
| libs ⚡ | Several libraries on one device: making, switching, two windows (in the test copy's warn mode for one window at a time), deleting (not open anywhere), joining into a new library |
| onewindow ⚡ | One window at a time (2.11.015): a second window stands aside, reading nothing of the library; Use it here instead while the first plays (it stays, still playing), during a copy (it stays), and paused (it saves and stands aside, the second opens the library with Playing's place); the one standing aside opens it by itself once the other closes; a reload shows no page; a window that doesn't answer is said to be asleep; no shortcut keys behind the page; as Safari before 15.4 (localStorage: "gone", a window asleep standing aside once another took it); the test copy's warn mode |
| quota | Storage filling up during a folder import: stops at once, says why, never hangs |
| full | A full device: a failed save shows in the top bar (and once as a dialog), is retried and clears once there's room, nothing lost; a failed audio write keeps the track's revision; receiving stops at a file it can't store, says so, and resumes at Sync now |
| notloaded | Storage that comes back empty on a device that had a library: "Your library didn't load", can't be dismissed, nothing written, Try again / Start empty; a library just made isn't warned about; storage that never answers is said after 8 seconds; the look that brings the dialog back runs only once it's needed (2.9.036) |
| inplace ⚡ | Use in place (2.0, the desktop app): Import → Choose a folder… asks Use in place, Copy or Move; used in place, the files play and edits and deletes leave them; Look for new files, which adds to the folder's playlist (2.12.032: it replaced it with only the new files); a drive unplugged and found again; Copy into the library later; a library's own folder refused |
| switchplaying | Switching to another library while something plays asks first, whichever player it is (Playing, Library's, Edit Playlists'); nothing playing, no question. In the desktop app |
| libdel | New library → Start empty skips the sharing question; deleting a library deletes its backup folder only if asked, only 37 Player's files, only while it's that library's |
| filestore ⚡ | The files store (1.4.152): records and files round-trip; a replaced or deleted file stays readable until its grace is over; unused files tidied; the library record written only at the expected revision, a damaged one reported; odd keys round-trip |
| readnames ⚡ | Readable recording names in the files store (1.4.174): Artist/Album/01 Title.ext, a clash " (2)", a change of details moves it (Undo moves it back), an older library's recordings moved out of audio/, nothing 37 Player didn't write ever deleted; again through the desktop app's handles (1.4.175) |
| folderlib | Libraries kept in a folder the person chose (1.4.153): offered in Library info, the move, running from the folder, removing the browser's copy, edits kept, "In a folder", permission asked again, a lost folder found again (and a wrong one refused); after the browser's storage is cleared, a new first library never copied over the old library's folder, while a copy of its own that was cut off still carries on (2.2.019); Find a library folder… in Chrome: in place of an empty first library (also from Keep it in a folder…'s refusal), refused beside one with tracks, added when its ID is new, asking when the library is kept in another folder (2.2.020) |
| copylib | Copy to another library (1.4.126): into a library that isn't open (arrives when opened; with one window at a time it never is open elsewhere, 2.11.018); copying again finds what's there |
| playlib | Playing's own library (2.11.020): another library played from Playing, from a read-only copy whose IDs carry the library; two libraries sharing a track ID and a playlist ID: nothing read until asked, the lookups, its own album's loudness, its own recording plays, the log's lines under its library, no Edit, a track with no recording here passed by (a dialog when pressed), a write refused, the session put back after a reload, the copy let go, its library removed. Also `STORE=opfs` and `STORE=desktop` |
| savefast | Saving a big library is quick (2,000 tracks: nothing changed in a few ms), and its checks still work: a new waveform is a change, a stale window is refused, a library saved by an older version (no rootRev; root.json with its revision last) is read as before |
| denied | A save refused (a read-only library folder, "Permission denied (os error 13)") says 37 Player isn't allowed to save in the library's folder, not that the device is full; a full device keeps its own message |
| sizecheck | The checks that look at every track don't read every recording (2.5.039): sizes asked of the disk and one byte read; Check library fixes wrong recorded sizes and reads sample rates from each file's start (2.9.040); the missing-audio check reads next to nothing |
| relink | Recordings already in a folder library aren't downloaded again (2.8.003): after the loss (the shared list with one of 4 tracks applied, their records gone, the recordings on the waiting list; one moved into audio/ by its ID), a sync with the shared library as it was brings the 3 back, each pointed at its own recording (readable path, "… (2)", or by ID), nothing downloaded, the waiting list emptied, and the log says so; then one recording renamed in its folder and one moved out of it: the sync log says why each isn't found (2.8.010); a recording not in the folder is looked for once and said once, and again when asked (2.8.028) |
| stuckstart | A start that can't get past a library: the folder check's 5 s limit (Try again / Find the folder / Open another library, a late answer closing the question), "Storage isn't responding" naming the library and offering another, which becomes the list's last; switching without waiting on a save that can't finish |
| waveforms | The waveforms in their own record (2.5.044), in the browser's library and in a folder library: stored apart from the list and put back on a read, written only when one changed, an older library's moved on its first save, a damaged record leaving the list readable |
| moveempty | After a Move into the library with an older shell (no `trash_files`; 2.9.079): the folders it emptied are offered for removal when the top folder can't go: never one with the person's things, or with an empty folder of theirs; Keep keeps them; a folder left with nothing at all still gets the one question (the stand-in shell) |
| movetrash | Move into the library takes to the Trash (2.10.000, shell 2.10.0): the review says so; the originals, files identical to the library's, and folders left empty go, the person's files and a library's own folder inside untouched; one dialog at the end, the import's summary, saying what went; a drive with no Trash keeps its files and says so; a folder left with nothing goes itself (the stand-in shell's fs_trash) |
| placefetch | A folder used in place that can't be reached, in a shared library (2.9.080): asked once at the start whether to fetch its tracks from the shared library; Not now isn't asked again; Settings → Library's line offers it; fetched, the recordings are the library's own, the same size (the stand-in shell and sync.php) |
| copymissing | Copy to another library with a track that has no audio here (2.9.081): asked first; Cancel copies nothing; a Stop named for it (the suggestion), taken out, or its playlists left out; a track copied without its artwork isn't marked with it there |
| fullowned | A full device with files still to come from the shared library (2.5.044): the not-saving dialog says 37 Player probably filled it, how many are to come, and offers What's on this device…; otherwise the plain full-device dialog |
| libtrash | Removing a library can move its folder to the Trash (2.5.032, shell 2.5.2): offered only with a shell that can; the second question says what goes and is sterner the more it's the only copy; Cancel leaves everything Since 2.13.021, where the app can't use the Trash (the iPad and Android apps): the question says what to do in the file manager, with "Show its folder" under that line, and stays open; 37 Player deletes nothing. And with no folder chooser there, Find a library folder… offers the app's own library folders that are off the list. |
| lostfolder | The only library's folder gone with nothing to find (2.14.010): the question offers Start a new library (Open another library once there are two); Find a library folder… with none in the place says where it looked and what a library's folder has; Start asks first, opens a new library named apart, as a first start, and leaves the lost one on the list, its folder not made again |
| placeconv | Copy into the library while the converter reads one of the folder's files (2.9.075): the copy waits and the folder is kept; the conversion done, the copy finishes, takes in the original kept meanwhile, and forgets the folder, nothing pointing into it. An import with Copy into the library of a folder with a WMA (2.9.076): converted only once copied, from the library's own file, the folder forgotten. Stand-in shell; needs `www/ffmpeg/` and `www/conv/` (make-fixtures.sh) |

### backups

| Test | What it checks |
|---|---|
| welcome ⚡ | The first run (language, then only whether to join), the glowing buttons (ending after 24 hours, 2.8.012), the Heads-up at the first import on Chrome, Firefox, iPad Safari (Are you sure?, a quick job), the iPad Home Screen app and Android (Install), the red backup button, nothing asking on leaving, the daily prompt, a sync that doesn't finish |
| setup | Setting up (2.2.023): the welcome's Try it out / Install; the guide's way on Windows (the desktop app, its warnings, "I can't install apps" → Chrome's way), Mac Safari (Try it out: Chrome suggested, testing only; quiet for four imports; the fifth: "Done trying it out?" with the Mac app and bringing the library along), Linux Chrome after two days, Linux Firefox (Chrome or Edge only), iPad tab (Home Screen), iPad Home Screen app (Google Drive or by hand), installed Linux Chrome (the folder step); the top bar's Install; #setup and #try |
| share | The welcome's sharing question, "In sync", who keeps backups, restoring on a joined device |
| moved | The move to 37player.com: a new browser goes straight there, a used one stays with "37 Player has moved" and the way across; saved addresses follow |
| starter | A library that is still only the starter prayer: no "Back up library", and restoring a backup over it gives no "older than your library" warning; once a track of the person's own is added, both behave as before |
| interrupted | A restore or re-join cut off after clearing (1.4.154): no "didn't load", the library opens empty with a notice, the marker goes; the library record missing with its other records there isn't taken for lost storage |
| bkkeep ⚡ | The backup folder keeps a track's files while the track is in the library, even when this browser has lost its audio; only a track leaving the library frees its file |
| carry | An iPhone's choices carried into its Home Screen app (2.5.051): a Safari tab (Italian, joined) reloads at Install with them in its address, its manifest is manifest.php with them, the guide comes back; manifest.php keeps only checked values; the Home Screen app (fresh storage) takes the language without asking, asks to join, joins as the same device, and asks nothing at a second start. Needs both servers |
| manualbk | Manual backups (1.4.076): the dialog says a changes backup needs its full backup, and suggests a new full one when it's old or the changes are big |
| bkcheck | Backups without a folder (1.4.078): a changes backup first asks whether its full backup still exists; Check my backup files reads picked zips and says which to keep; an iPad in a shared library is told it doesn't need one |
| swfallback ⚡ | The service worker opens the last version that started properly when the server answers 404 or 500, doesn't answer, is down, sends a cut-off file, or a version that doesn't start (the watchdog), says so, and takes a working version afterwards |
| p37 ⚡ | Backups as .37p: the name, a zip inside, restoring when picked and when opened with 37 Player, the iPad picker |
| restore | Automatic restore: the switch, the sealed HttpOnly cookie from restore.php, the library erased, "Bring your library back?" rejoining in one tap; backups only; Start fresh not asked again (its own `php -S` on port 8863) |
| fpkept | The library's fingerprint made once for each change (2.8.031): ten backup-indicator updates make none; a rename gives a new one while its save waits and keeps it after; a recording stored gives a new one; each equal to one made from scratch |
| watchdog | The watchdog's minute (2.9.006; its own server, port 8865; shortened to 3 s and 12 s): a broken version held off screen isn't refused until it has been on screen for its time; one that asks a question first isn't refused while the question is open, and is after it's answered; one whose question nobody answers is still refused after the time on screen in all; a working version opened off screen starts |
| stopbk | Settings → Backups → Stop using this folder (2.9.013 as Stop automatic backups): offered only with a folder, asks first (Cancel keeps it), forgets the folder without touching it, the status says manual, and a later change writes nothing there |
| bkmanual | A backup folder written only when Back up now is pressed (2.9.030): kept and stored, nothing written by itself, the button red (not Resume backups), pressing writes, back to Automatically catches up; the library's own folder chosen again taken back unasked, asking first if tracks would be removed; another copy's folder still asks Restore or Replace |
| bklog | The playback log's lines for a folder backup (2.9.014): the first run in a window says it started and how it ended, with the files written; a run with nothing to do says nothing; a failure is said, and the next run says it looked again; the busy watch names a backup under way. Printing from a browser: the dialog's opening line is saved at once, its closing is said, and the busy watch names it |

### import-and-files

| Test | What it checks |
|---|---|
| convresume | Converting carries on after a reload (1.4.099): the list waiting to be converted is kept in the library's storage and picked up at the next start; Stop ends it for good. Needs `www/ffmpeg/` and `www/conv/` |
| checkwave | Check library reads again a track that has only the flat stand-in waveform, and says so when it still can't make one (1.4.107) |
| m4apieces | AAC in an .m4a read a piece at a time (1.4.108): the pieces' waveform and loudness match the whole file decoded at once (engines differ at the very start and end, and the test allows it) |
| morepieces | FLAC, Ogg Vorbis, Opus, WebM, Matroska and plain AAC read a piece at a time (1.4.114), checked against the whole file decoded at once; `ONLY=x.flac` for one |
| convpieces | Long files in formats 37 Player doesn't read in pieces itself (FLAC in Ogg, MP2…) measured through the converter, two minutes at a time (1.4.116), checked against the whole file |
| retry2 | Flat stand-in waveforms repaired; Check for updates reads the version |
| wav, long | Long WAV/MP3 analysed in pieces: same loudness and waveform as whole |
| conv ⚡ | Files this browser can't play (WMA, ALAC, compressed AIFF) kept and marked at import; AIFF dropped on a playlist comes in as WAV; Playing says how many can't play; Library cleanup's Check again repairs an old 0:00 AIFF |
| conv2 | The same through a folder import: the playlist keeps its place for the WMA, and another device in the shared library sees it marked |
| conv3 | Converting: "Convert them now" asks to download the converter, then WMA and Apple Lossless become MP3 in place; the other device in the shared library gets the MP3; a conversion stops when playback starts and is done again after |
| conv4 | Converting waits while playing (one window since 2.11.018; two until then), saying so, with Stop, Settings and Help on its line; with "Only when nothing is playing" off it carries on, and turned back on it stops and waits |
| conv5 | The File format settings: a WAV converted under the default, kept under "Don't touch my files" (a WMA still converted, its original kept without asking), Choose the rules with custom AAC showing and converting what it would, FLAC asking first, the settings travelling both ways through a shared library |
| conv6 | Audio from video files (AAC copied out, Vorbis to MP3, a silent video reported, the tracks in the playlist), and a portable export converted to the preferred format |
| convbroken | A stored converter this browser can't compile (1.4.166, SIMD on macOS 12's webview): fetched again once and the conversion goes ahead; if that won't compile either, it stops with the error |
| convbytes | When ffmpeg can't make sense of a stored file (1.4.171), the error gives the file's first bytes as the page and the converter read them, and its size |
| damaged | Library cleanup → Damaged files finds a stored file damaged the Safari way and repairs it from the old file inside; export leaves a damaged file out and names it |
| openwith | Audio files opened with 37 Player (Open with, Android Share): Play it now leaves the library alone, Import imports, Play and import does both; the manifest offers the right types |
| exportfile | Exporting without a zip: one track as just its file, several as separate files into a chosen folder (a stand-in), a name already there kept |
| folderpl ⚡ | Folder import making a playlist of each folder: names, nesting, track-number order, re-importing, unticked |
| samename | Files named like tracks here: nothing decoded before the review (tags and the header's length only), the review's two lengths, Replace and a very different length measured once each after Import. A track of that name with no recording here (2.13.035): said, Replace chosen for one of the file's album and size or length, not for another album or length; of its exact size, its details and version stay, and against sync.php nothing is sent or fetched |
| reviewlisten | Listening in the import's review (2.13.036): a player for the library's recording and the new file, one at a time, each from its own place; stops with the review, pauses when it's put aside; a file that can't be played says so; the row fits a phone |
| dropfolder ⚡ | A folder dropped from the file manager (1.4.155): every file, sub-folders too, in path order; on the Library tab the import review, on a playlist straight in |
| plmiss | Playlists whose audio isn't all there: import all, only complete ones, or none |
| stopimport | Stopping a folder import part-way: complete / all / no playlists, and Carry on |
| silencemp3 | Silences and stops in an export (2.0.002) are MP3s tagged Artist and Album "Silence" (stops: "Stops"), made without an encoder; they decode as silence of the right length and an import knows them again |
| extfix | A recording's extension from its content (2.5.048): Standardize's WebM (no name, typed `audio/webm;codecs=opus`) kept as .webm, an M4A named .mp3 as .m4a, an MP3 and an .aif kept, content it can't tell keeping its type's extension; in the browser's private file system and through the desktop app's handles. Needs only the page server |
| missreplace | A track whose recording is just missing (2.5.053): Library cleanup lists it under "Missing, with nothing on its way" with Remove all; its "can't be played" dialog's Replace file opens the picker at once; the status bar says "Reading …" while the file is read; afterwards it has audio and nothing is missing. (miss.js checks the other two groups.) |
| convask | What a track's file really is, and Convert chosen by a person (2.5.059): an import records the kind found inside (`fileType`: a WebM named .mp3 is WebM); for a track without that record, Check library finds it and says how many were another kind than their names; Table's Type and the format rules go by it; Convert in Table's bar (and Browse's) converts the chosen tracks whatever the settings say, leaves one already in the preferred format and says so, and keeps "asked for" with the waiting list; the can't-be-played dialog links to Help: Audio playback problems. Needs `www/ffmpeg/` and `www/conv/festival.mp3` (make-fixtures.sh) |
| convkeep ⚡ | Every file playable everywhere (2.5.060): the recommended setting converts all but MP3 and M4A; Choose the rules' keep list (the preferred format's kind fixed and kept), and an older library's two checkboxes becoming it; FLAC not offered, kept by a library that chose it, Standard when shared; a shared library converts other kinds whatever its settings; lossless at 320k (AAC 256k) only when ticked; a kept original's path under originals/; the import question under Don't touch my files (from now on; don't ask again); the sharing check (as they are; convert, then share, waiting for it). Needs `www/ffmpeg/` and `www/conv/` (make-fixtures.sh) |
| split | Splitting without decoding (1.4.079): a WAV or MP3 cut by copying bytes at a sample or frame boundary; the parts' lengths and sizes, WAV samples running on exactly across the cut, both parts playing; WebKit's path the same, nothing left behind |
| splitter | The splitter (1.4.086): three cuts in WAV, MP3, M4A and FLAC with a piece left out, the format each comes out in (and a WAV the settings would convert), clicks landing where they're heard (the MP3 gapless offset), loudness and volume kept, own waveforms, the keyboard, column B's entry becoming the pieces and one Undo taking it back, phone width |
| splreplay | The splitter's ▶ for a piece, pressed again (1.4.135): it plays that piece again from its mark and stops at its end; the last piece stops just short of the end |
| mp3crc | Splitting MP3s whose frames carry a CRC: the fades' frames get their CRC worked out again (`mp3TurnDownFrame`), checked by ffmpeg on a file LAME made with CRCs. Needs lame and ffmpeg; no servers |
| id3read ⚡ | An import reads an MP3's details however it's tagged: ID3v2.2, v2.3, v2.4 with frame flags, an extended header, unsynchronised, UTF-16, album artist only, and ID3v1 for what's missing |
| analyzebar | A folder import's looking-through, clicked away, goes on in the status bar; the bar brings it back; a dialog opened meanwhile isn't closed, and the review waits for it; Stop in the bar or the dialog imports nothing |
| placelook | The desktop app looking through a folder before an import and for new files (2.11.029), through the stand-in shell with a slow disk (`__fakeListDelay`): the dialog names the folder with its path wrapping, counts folders and files as it goes and has Stop; the status bar says the same; clicked away it goes on there and a click brings the dialog back, live; then the review and the import; Stop in the bar ends it at once with nothing imported and the folder forgotten; a dialog opened meanwhile isn't closed and the review waits for it; Look for new files the same; its end always said (2.11.030): nothing to import in a dialog of the app's with the folders looked through and what couldn't be read, a folder that can't be listed with why |
| unreadimport | A file the import can't read isn't one it can't play (2.12.031), through the stand-in shell with files whose reads fail by command and by address (`__fakeReadFail`): used in place, they aren't imported (no track, no reference, nothing marked "needs converting", nothing queued); the summary counts them, names the folder and, on a Mac, says where macOS keeps an app out; the log has the line; the folder's playlist holds a Stop for each, flagged; readable again, importing from the folder once more takes in just those, each in its Stop's place in the playlist (2.12.032); Check again leaves a track whose file can't be read just now as it is; Copy into the library skips them the same way |
| lazyconv | The converter reads a file of the desktop app's by its address, a block at a time (the page never reads it whole); an address it can't read that way: the file read whole first, as before, and the log says so |
| samefile ⚡ | Importing a file that's already in the library (2.5.037): compared a piece at a time; the very same file isn't imported again, one differing only in its first or last byte is |
| convstall | A converter that stops answering (2.7.003): given up after a while, the queue goes on, the file tried once more at the next start, and only then said to have failed (`__swallowConvert`) |
| pickerhold | File pickers (2.8.015): a picker's input is in the page while it's open and gone after (Import → Files, Edit Playlists' Choose files…); sending and receiving are held ("picker") while it's open and let go at the answer, a cancel, focus back or a press; focus back with no answer is taken as cancelled, and a late choice still imports; Replace audio file finishes on Cancel; a folder chooser that isn't an input holds until it answers; a hold's time limit, in the sync log; in a shared library a waiting transfer shows "paused while you choose a file or folder" and carries on after |
| chkart | Check library reads artwork the library says is there from the recording (2.8.027): a track marked with artwork (version 0) that's stored nowhere gets the picture in its recording's tags, under a new version, and a device that was waiting for it receives it; changed artwork is counted, not taken; a recording with no picture is counted. Needs ./serve.sh |
| retagplaying | Editing the track in the player (2.9.004): the playing track, the same paused partway, and the next made ready ahead keep their files (the library has the new name at once; one log line each); the tone's file is written once it has ended and the next track started, the next track's once another item starts; a track not in the player is written at once; the last track, once it has ended, and it plays again from the new file. Needs only the page server |
| retagsame | A tag rewrite that would change nothing isn't made (2.9.019): a new title or picture is written as a new revision; the same again leaves the file and its revision alone, and the log says so |
| scanevents | The background scans by events, not a clock (2.9.038): idle after the start; a track entry alone starts nothing; a recording written on Playing with nothing playing is measured there (2.9.039); held by a preview playing, a 30 s look, and woken within seconds once it stops; written off screen, no timer at all until back on screen; an old track's sample rate is left to Check library, which reads it and gives back attempts an old missing AAC encoder used up (2.9.040) |
| anaturn | One recording analysed at a time (2.12.027): three recordings arriving with no waveform and no loudness are each analysed once, never two at once, the loudness kept from the analysis that made the waveform; a track with a waveform and no loudness is still the scan's, in its turn; Duplicates' measuring takes its turn too. Needs `www/ten.mp3`. |
| nativerate | A file's own sample rate from its header (2.9.041): WebM with Opus and with Vorbis, plain AAC; Check library, reading in pieces through the stand-in shell, gives tracks without a rate their files' rates, and an MP3 whose rate can't be read is counted on its own line, not as fixed; while Check library runs, the status bar starts with its stage, "3 of 8 – " (2.9.042) |
| chkincomplete | Check library's "still lack a detail" line (2.9.041, `chkIncomplete`): a track read again that still has no loudness is counted on its own line, not among the fixed, and is read again at the next run (`__aaAfter` makes the reading find none) |
| idleimport | The 10-minute return to Playing waits while a folder is looked through, gives the review a full 10 minutes, then puts it aside (status bar, Open) and brings it back with its choices on Library, after the PIN |
| bigsize | What a browser converts by itself (2.9.050): up to 4 hours long on a computer and on a tablet alike, whatever the file's size; a length not known yet by size (over 2 GB) |
| cleanrow | Library cleanup's Tracks with missing audio (2.9.073): removing one takes only its row, the others the same rows where they were, the group's count and Remove all going down; a playlist it empties offered and gone, the rows' "Used in" kept true; Remove all takes the group and the section says None |
| chksteps | Check library's steps chosen (2.9.078): nine lines, each beginning with its switch, its last run on this device and "(recommended)"; the recommended ones on to begin with; none chosen, the button off; only the chosen run and are counted ("1 of 2"), and only they get a last run; an old record counts for every step; called with nothing, all nine run |
| choosefiles | Choose audio files… in the desktop app (2.11.000, shell 2.11.0): Copy or Move only; Move takes only the files chosen (and identical ones) to the Trash, no folder; a video offered, not moved; the folder forgotten; a library's own files refused; a shell without it uses the page's input |
| moreformats | The formats added in 2.10.007 (RF64, MLP, TrueHD, an .m4r ringtone, GSM) each come in by extension and end up playing, converted where needed |
| artshrink | Artwork kept small (2.9.057): a big picture in an MP3's tags stored as a JPEG of at most 1000 px and put back into the recording; a small one kept byte for byte; rows drawn from a small picture; Check library shrinks a big stored one |
| convert-page | The converter test page (tests/convert/) headless; not in run-all's list (below, "The converter test page") |

### history-and-undo

| Test | What it checks |
|---|---|
| hist | History of a shared library (1.4.084): every version with who saved it and what it changed; restoring chosen differences saves a new version the other devices get; the Shared library page's History… and More |
| rollback | History → Roll back the library (2.5.007), drawn from two documents handed in: the three tabs, the struck-through saves, the button inside column B's box, playlists and tracks row for row (added, deleted, renamed, a split, a renamed artist's untouched albums), blank sides and their lines, the one-way lines, Only what changed, Wrap, receive-only, a narrow window. Needs only the page server |
| undohist | History in a library that isn't shared (2.5.011): this device's undo steps as the list, a step chosen, Undo back to this, Redo's order, Before these changes; Undo asking before a change over two hours old (Undo it, Cancel, View detailed history); a long press and a right-click on Undo. Needs only the page server |
| undofiles | Undo for artwork and a replaced recording (2.5.012): the old file kept aside, the step that carries it, Undo and Redo swapping the files (each twice), the new revision, History showing such a step and undoing it, a kept file that has gone. Needs only the page server |
| changes | What each version changed (2.5.015), on sync.php: the ids recorded at each save, op=changes, the device's index agreeing with the server, Build list from history for versions without a record, and timings on 2000 tracks. Needs both servers and a new library |
| bringback | History → Bring back tracks or playlists (2.5.018) on sync.php: every way of finding an item, its earlier states, Now beside Earlier, and each kind of bringing back. Needs both servers and a new library |
| undo ⚡ | Undo and Redo (1.4.084): every saved change is a step, quick saves joined; undo puts back only what's still as the step left it; a deleted track's audio comes back; steps survive a reload; a shared library's changes are steps too (2.8.004) and undoing one sends it on |
| deltidy | Deleting tracks that playlists use (1.4.177): a second question offers the playlists and folders left empty (chosen) and the ones that hold others (not chosen); one Undo brings all back; Cancel deletes nothing |
| undosync | What a sync removes can be undone, whole (2.8.004): a desktop folder library of 4 tracks (one with artwork) and a browser that deletes 3; the desktop's sync removes them as an Undo step from the shared library, their files kept where they are and not counted as audio with no track; one Undo brings each back with recording, waveform and artwork, nothing downloaded; the browser gets them back from its own kept copies; steps and kept files go after 36 hours |

### desktop-app

| Test | What it checks |
|---|---|
| openshell | The same in the desktop app (shell 2.6.0, through the stand-in shell): a file the app was started with, and one opened while it runs, are asked about; Play it now plays it where it lies; its root reads only that file; an older shell isn't asked |
| diskblob ⚡ | Big files in the desktop app (2.0): read where they lie (DiskBlob), written in pieces of at most 8 MB without the page holding all of one; copied by the shell under another name; a splitter's piece written in pieces; a backup written piece by piece |
| bigfile | Big files never held whole in the page (the desktop app): a real Blob made in pieces, a 20 MB file sent to Google Drive 1 MB at a time from the disk, details not written into a big file, no automatic conversion of one (only when asked, with a warning) |
| desktoplibs | The desktop app's libraries (2.0) and the wipe test: the first start asks where they live; the webview's storage emptied, then the app's data folder: the libraries found again by their "37 Player library.json"; two copies of one library; a missing folder asked about, never made again empty |
| typedpath | A recording whose content and extension disagree (a WebM kept as .mp3) is played from an address ending in `/.p37type.webm` (2.5.050, shell 2.5.6: WebKit on the Mac picks its player by the address's extension); its bytes come back whole; a real MP3, and a WebM named .webm, get no tail. The desktop app with the stand-in shell |
| desktop ⚡ | The desktop app's bridge (1.4.156), with a stand-in shell: closing with nothing going on quits; while playing it asks (Keep it open / Close anyway); Google Drive says it isn't available in the desktop app yet; nothing of it in a browser |
| shellupd | The desktop app updating itself: offered once a start when nothing would be stopped; Update and restart has the shell install it; Not now until the next start; Check for updates offers it again; nothing asked on an older shell |
| shellzoom | The Size setting in the desktop app: the shell zooms the webview and the page isn't magnified, from the start after a restart; an older shell keeps the page's own way |
| fileshttp | The Linux app: a track's address is the shell's local http one (files_http), by the file's place, and the player is marked cross-origin; a shell without it gives a blob as before |
| firstplay | The desktop app: the first Play after a start plays at once, though reading which tracks are used in place is slow |
| tagdisk | New details written into a recording of the desktop app's (2.5.035, 2.5.038): only the details' bytes go through the page, the rest copied on disk (`fs_append_range`); an older app piece by piece; the files play, with the new details (ffprobe) |
| piecesdisk | Receiving in pieces in the desktop app (2.5.035): each piece onto the end of one file in "receiving", copied into place, the recording through the page once; cut off and carried on; old pieces let go |
| desktopmem | Less of a recording in memory in the desktop app (2.5.035): waveforms and loudness made a piece at a time whatever the length, matching a whole decode; sending reads a recording through once |
| slowroute | Tauri's switch to its slower route (2.7.000): saves go on and read back right, logged once; a restart offered only when nothing plays; an older shell's refusal said; on Android, its only route, nothing offered (2.11.003) |
| closeseen | Closing in the desktop app (2.7.001): the page answers each close at once (`p37_close_seen`); a save before quitting that takes over 10 s asks Wait / Quit anyway |
| silenceshell | Silences from the shell's audio, made to length (2.7.007): they keep time with the page starved of turns; a piece that won't play falls back to the page's own; an older shell gets the page's own |
| appendtwice | Appends that can't land twice (2.7.008): each append says the size before it, a piece that came again refused and the writing goes on; an older shell's double caught by the size check before the rename; leftovers tidied |
| pageprogress | A downloaded page's start, said to the shell as it gets on (2.7.010): each step and call, at most every 2 s, nothing once started, nothing while stuck at a step; and while a question is open for the person (2.9.006) |
| shellupdprog | The shell's update download (2.7.011): Updating… shows how much has come, Cancel stops it, a stall says so; an older shell shows neither |
| playaddr | One way of playing in the desktop app (2.7.014): a recording of 32 MB or less played from its address, not read whole into the page; the Library's preview too |
| mp3turnshell | MP3s turned up by the desktop app as it serves them (2.8.000, shell 2.8.0), through the stand-in shell: the player gets the track's address with "/.p37gain.8.mp3" on the end (and the next track's, made ready ahead), no copy in the page, no Web Audio, the volume trimming the rest, `fs_mp3_turnable` asked once a track, the Library's player too; the shell saying no, and a shell before 2.8.0: the page's own copy |
| byteshttp | Android's file bytes by the shell's file server (2.11.004, `__fakeBytesHttp`): writes are PUTs and reads GETs there; a refusal fails with the shell's reason; a missing file asked of `fs_read`; without it nothing changes |
| saveout | Saving a file the page made in the Android app (2.11.005, `__fakeSaveOut`): into the shell's outbox in pieces, then Android's Save to…: saved, backed out of, refused; no download |
| busy | The Android app's busy notification (2.11.006, `__fakeBusy`): the page tells the app what its operation bar says, or that nothing is under way, at most every 2 s; nothing asked of an app without it |

### screens

| Test | What it checks |
|---|---|
| stop | The list of earlier names sits under the field on a touch screen |
| af | Autofill off on text fields; viewport resizes for the keyboard |
| allsettings ⚡ | Settings → All settings: grouped by whose setting it is; theme, a switch, loudness and language changed in the table take effect; PIN links to its page The server address is a box (2.13.019): empty for 37player.com's, an address that isn't one refused, another server's taken and kept among the device's settings. |
| table ⚡ | Library → Table: switching views, sorting both ways, search and chips, selecting (click, Shift, Ctrl-A), Delete asking, double-click playing, ✎ (from the ⋯), Columns, kept after a reload, an iPad's width with the name pinned |
| tablepath | Library → Table's Path column (2.12.033): in a browser, a Table view saved before the column existed doesn't get it; Columns has it, unticked; ticked, it comes after File name and a recording kept in the browser's storage says so; kept after a reload. In the desktop app (the stand-in shell): a recording of the library's own shows its file's whole path, a file that is there; one used in place shows where it lies; the cell's tooltip is the whole path; the column sorts both ways; with Wrap on a browser library's sentence wraps at its words and a real path anywhere (2.12.035), which on a phone keeps a least width (2.12.036: a path of 107 characters in 6 lines, where it took 34 in a column as wide as its heading) |
| tablewrap | Library → Table with Wrap on (2.12.035; kr37, 23 Dec 2026: "most columns could word-wrap"), at a phone's width with #, Name, Length, In playlists, Loudness and Path: no name and no heading broken inside a word, "In this browser's storage" at its words, "In playlists" and "−17.5 LUFS" on two lines, a length and a track number on one (on the page before: every word of a name broken, Name 66 px); a file's name with no spaces breaks where it must, in a column that keeps a least width (2.12.036), which Fit doesn't ask for; a name of one run of 93 letters doesn't hold Name twice as wide; Fit keeps to the window; with Wrap off every heading and cell on one line; on a computer with Wrap on nothing wraps |
| dialogq | Dialogs wait their turn (2.2.028): the person's own dialog opened during a folder import is neither replaced nor closed when it ends; the status bar says the summary is waiting; closing the dialog brings it; on its own, the summary replaces the progress dialog straight away |
| place ⚡ | Reloads keep the theme (no dark flash) and the place: Settings section, Help topic, tab; a PIN is still asked |
| phonecols | Phone: dragging the line between columns with a finger, portrait and landscape, kept after a reload |
| edtree | Edit Playlists and Playing (1.4.130): the line under an open folder, one per open subfolder; an album dragged from column C into column B |
| pldetails | Playlist details: a notes box of a few lines, with the name field's background, and Enter in the name saves |
| wrapalbum | Wrap and Album both on, a narrow window: the album wraps too and takes at most a third of the row, so the title isn't squeezed |
| helpabout | About in Help (2.5.006): Help's last topic says what Settings → About says (version, where it runs from, the converter, Check for updates); the version popover's About goes there |
| editdel | Deleting in a playlist on Edit Playlists (2.5.040): the item that took the deleted one's place is selected (or the one above, when it was last) |
| libpreviewcalm | The Library's preview doesn't refresh the bars at every position update (2.7.017), only when its audio loads or changes |
| browsefill | Library → Browse fills only the rows near the view (2.7.034), on a made-up library of 2,800 tracks: every track has its row, nearly all empty shells exactly as tall as a filled row; scrolling fills what comes into view and the list's height never changes; the place kept across a redraw; click, Shift-click across unfilled rows, Ctrl-A, 60 arrow presses; one artist's tracks drawn whole; the loudness column; Wrap names measured at the first draw and shells of their own heights from the second. Needs only the page server |
| thumbs | Artwork thumbnails (2.7.035), on a made-up library of 2,800 tracks, 1,200 with a picture: a picture already loaded goes back in at once when Browse or Playing is drawn again; in Browse the rows just below the view have their pictures before being scrolled to; after scrolling through about 1,400 pictures, the first rows' are still loaded. Fails four of its six checks on 2.7.034. Needs only the page server |
| redrawgate | The gate for background redraws (2.7.036): press Play, Next, a row, a playlist in column A, a row in the overlay, ask for a background redraw, release: no redraw while held, the click reaches what was pressed, the redraw follows; a volume drag across one keeps following the mouse; a finger on Play (tablet emulation); five asks make one redraw; an ask for another screen draws nothing; a press with no release holds it 10 s at most. Clicks are stopped before the app's handlers. Fails 12 of 19 checks without the gate. Needs only the page server |
| keepplace | A redraw keeps the list's place (2.7.037): Library → Browse with 2,800 tracks, 400 of them with a note on a second line above the view; the notes go and a redraw keeps the same first row in the same place; at the top it stays at the top; the same in Playing with a 200-item playlist; the overlay scrolled down keeps its place across a Playing redraw and as notes go (2.7.038), and starts at the top when moved to another playlist. Fails 3 of its first 4 checks on 2.7.036, and the overlay's on 2.7.037. Needs only the page server |
| hiddenwave | Playing's waveform not drawn while the window is hidden (2.9.015): drawn as it plays on screen; hidden, not drawn through a track and a silence while the time moves on and the next item starts; shown again, drawn once at once, a silence with its progress; the canvas not asked for willReadFrequently |
| previewwait | Edit Playlists' preview waits for its player at most 5 s (2.9.017): with a stand-in player that never loads, Play goes on after 5 s and the playback log says so; a click in the waveform made meanwhile seeks there once the length is known; a press whose track was replaced meanwhile doesn't play; a real player plays at once with no line |
| libmerge | Library → Browse, the Artists' bar (2.7.043): Delete first; Edit with one artist chosen, Merge with two (Ctrl-click), and Merge opens the dialog giving them one name; back to Edit with one. Needs only the page server |
| startwaits | What the start no longer waits for (2.8.013): help.json isn't fetched; a queued track whose recording is still on its way isn't downloaded before the screen is drawn (downloads never answering), and Play then fetches it (3 s, "Not here yet"; then plays it, where it was); an old WAV's tag values still recorded at the start |
| opbar | The status bar's Stop in one place (2.8.018): each job on a line of its own, its words cut short (all of them on hover), its Stop at the right edge wherever the words end; two jobs, two lines; the bar keeping its height as names change; links after Stop; Stop still stops. Needs only the page server |
| printapp | Print in the desktop app (2.9.000, shell 2.9.0; report 2026-12-05-172317-aa5b39), through the stand-in shell: the sheet goes into the window as a print-only view (a shadow root), hidden on screen and the only thing shown when printing, black on white, its @page rule in the window's style; a second Print replaces it; an older shell's refusal says to update; another failure gives its words; macOS 10.15 is told first; a browser still prints from the hidden frame |
| printopts | The Print dialog (2.9.025): its defaults, the preview following the choices, row numbers by place (stops and silences included), albums and numbers left out, fit making a long playlist one page on Letter and A4 (Chrome's own PDF) and never enlarging a short one, Print keeping the choices and printing with them under the playlist's (or folder's) name, the title back afterwards |
| mac/printpdf.swift | Not part of the run: on a Mac, `swift tests/mac/printpdf.swift [sheet.html]` prints a sheet through WebKit as the Mac app does (Fit, the app's zoom, the print view's zoom), to PDFs in /tmp, three ways (as 2.9.026, zoom only, as 2.9.027), and says the pages and where page 1's printing sits. Its sheet, mac/wishfulfilling-sheet.html, is a 26-row playlist with two stops and a silence (2.9.027) |
| startjobs | The start's jobs in one list (2.9.046–2.9.048, fix 13 home 1): only the first at once, the rest at 20 s or a press, in the agreed order; a press held holds them; a job that fails or runs past its wait is logged by name; the start's questions take turns; a slow first job doesn't hold back the 20 s or a press |
| housekeeping | Housekeeping (2.9.051, fix 13 home 2): one call every 5 minutes, its table of ten lines (name, how often, heavy); a line runs when due and not before, once; Undo's line waits while this window plays or something is pressed, and runs the next turn, the light line meanwhile; an error logged by name, a line past its wait logged and not started again while it runs; the logs no longer sent after a round, their time kept through a reload, and a turn sends them once due |
| board | The notice board (2.9.055, fix 13 home 3): with nobody waiting nothing runs; a dialog closing, a sync round ending and playing starting each call their waiters at once, playing stopping 2 s later; the gap between two tracks and the wait between items call nobody; two facts; a wait with a limit; the 30 s safety net finds a missed report (no 4 s clock while playing since 2.11.018), calls its waiter and logs it; a second part that throws is logged and the rest run |
| railhide | Playing's playlists column folds away by a tab saying Playlists (in the page's language), still stretchable, kept per browser, no tab in the ☰ layout; Auto-hide folds the toolbar and the column after a minute with nothing pressed (2.9.059) 2.11.042: open at the first start after switching library (a phone's drawer too), and only then. |
| raillibs | Several libraries on Playing's rail (2.11.021): no headers with one library; with two, a header each, the active one on top and open, nothing of the other read until its header is pressed; one open at a time; another library's playlist shown with no Edit, a missing recording marked, played; the playing bars on a closed header; the overlay across libraries; the open header after a reload; a library that can't be read, greyed with why; many headers scroll with the list; a phone's drawer; removing a library that's playing says so and stops it |
| libpin | One PIN per library, in Settings → Library (2.11.022): no PIN page; set in Library; a second library with its own PIN: switching to it and playing its playlist ask nothing, Delete… and Rename from another library ask for its PIN (a wrong one refused, Cancel, "please"), Copy to another library into it asks first; a library with none asks nothing; storage that isn't there is never made by the look |
| edlibs | Another library in Edit Playlists' columns C and D, and copying in from it (2.11.026): no choice with one library; with two, the open one first, nothing of the other read until chosen; its playlists and albums in C with no menus, its tracks in D, previewed but not edited, nothing of it offered to Export, D taking no drop; a double-click copies a track in (recording, artwork, details, its ID, the other device's marks left behind) as one Undo step; a slow copy shows "Copying…" at its place with nothing in the library, the note of what's written, the operation bar, Playing playing on; Stop and a failure add nothing and take out what was written; a track with no recording here asks first; a track already here is used at once; an album dragged; Copy then Paste after C went back; a library that can't be read; a library removed while chosen. Also with `STORE=opfs` and `STORE=desktop` |
| edbring | Whole playlists and folders copied in from another library on Edit Playlists (2.11.027): another library's rows in C have a menu with only "Copy into this library", the playlist D shows a button; a folder by its menu with a track that has no recording here (leave out those playlists), its row "Copying…" at column A's end, nothing in the library meanwhile, into the folder of the same name, one Undo step; a playlist by D's button with a Stop for the missing track, IDs kept, a track already here used; again: already here, Make new (IDs of its own, named for the library); Update while it plays, playing on; dragged onto a folder's row (into it), a playlist's row (before it), the bar under the list (the end); column B refuses it; Stop adds nothing. Also with `STORE=opfs` and `STORE=desktop` Column A's empty space takes the drag as the bar under its list does (2.13.001). |
| eddrag | A playlist or album dragged from Edit Playlists' column C into a playlist, and onto an empty column B (2.11.032), with a mouse and on a touch screen: a playlist's entries go in before the row they're dropped on or at the end, as new entries; column A refuses it and the tree is unchanged; an album the same; with no playlist in B, B says so and a drop asks the new playlist's name (the dragged one's to begin with; a track's: none), makes it at the end of column A and opens it; Cancel makes nothing; another library's playlist into a playlist (its tracks copied in), onto an empty B, and whole onto column A; a long press on a playlist's or album's row in C drags it; a tap still chooses In WebKit and Firefox only the mouse's part runs. |
| dragscroll | Edit Playlists' columns A and B scroll while a mouse drags near their top or bottom (2.11.033): a row dragged with the pointer just above the list or over its heading scrolls it up, near the bottom down, in the middle not at all; only for 37 Player's own drags; it stops by itself when the pointer's place stops being heard, and at the drag's end; column B the same |
| edfilter | Edit Playlists' Select all at the top of column D and the filters in the heads of columns A, C and D (2.11.034, 2.11.035): each head has a magnifier that gives way to a box; typing keeps its focus while the column is redrawn and the app's keys don't hear it; A and C show playlists and folders by name, a folder open on what matches inside it, one that matches itself open with all beneath it; C's albums by name or artist; D's entries under their own numbers; Escape and ✕ empty and close it; the first click or tap on a row of filtered A ends the filter with the row still where it was pressed (a long tree; a mouse, and a touch screen in Chrome only), while C's stays; a playlist made by a drag ends A's filter and scrolls A to its end; Select all and Ctrl+A take only what D shows; column B is never filtered. |
| phonetab | On a phone, Playing's Playlists tab floats at the left edge: a tap opens the drawer (sliding, the tab on its edge, a dimmed layer behind), a drag pulls it out (a third or more: open), pushing it left or tapping the dimmed layer closes it, a push picks no playlist; ☰ still opens it; no tab on Edit Playlists (2.9.062) |
| mainmenu ⚡ | ☰ is the menu on every screen (2.9.063): big, at the far left; the version, library name, ⇄, ⚙ and ◐ gone from the top bar; the items in order (the library first with two); Escape, a press elsewhere or ☰ closes it; Display opens under ☰; Settings, Import / Export, Help, About, Send feedback open; a PIN asked on Playing; on a phone ☰ opens the menu, not the drawer; Refresh reloads |
| rowmenu | A row's ⋯ menu (2.9.064): one ⋯ per row on Edit Playlists and Library, kept in place so a row keeps its height on hover; each menu's items in order, the deleting one last; Escape, ⋯ again, a press elsewhere, a scroll, a redraw and a tab change close it; arrows move through it and Delete doesn't reach the selection behind; an item chosen after the tree was replaced acts on the tree as it is now; Table's menu. Run with a mouse's hover (Blink's settings flag) |
| tabletouch | The Library's Table by touch, iPad-sized (2.9.074): a tap selects one; hold, then slide selects a run; resting near the bottom scrolls and the run goes on past the rows first drawn, stopping when the finger lifts; then a tap adds or takes one away; Done clears it; a quick swipe selects nothing |
| fmtpage | Settings → File conversion and Playback laid out (2.9.077): the explanation in an info box, Preferred format and Which files to convert in boxes of their own under bigger headings, the preferred format's drop-down as big as the text, one shared-library note above both; Playback beginning with Allow background processes, its log always shown; "Change in Playback" landing on the switch |
| dlgfast | A dialog closes first, then does its work (2.5.031): Edit details, Delete and Edit several close at once with saving held up; "Saving…" only after half a second; closing asks while one waits; Undo waits for it; a failure says so |
| emptyplay | Playing with nothing chosen: with no playlists it says where to make one, otherwise to choose one |
| devicewords | The phone and tablet apps' own words (2.11.008, `tDeviceKey`): no variant elsewhere; Mobile, Android and both; German; every variant in all nine languages with English's placeholders |

### platforms

| Test | What it checks |
|---|---|
| ipad | Touch: selecting, dragging, folders (iPad emulation) |
| crash | A track whose analysis closed the page is skipped afterwards |
| libondevice | What's on this device, from Library (2.12.024): "On this device" on Library's bar on a device that holds only what's chosen, in Browse and Table, appearing when the device switches; none on a device that holds everything; in view at an iPad's and a phone's width |
| leaving | The page on its way out (2.12.022): a round that fails after `beforeunload` logs nothing, and is logged again once the page stayed; the same for "Tauri's slower route"; a reload in the middle of a track's analysis isn't taken for a crash |
| zipwebkit ⚡ | A .zip of music imported on WebKit (1.4.173, `__p37WebKit`): each track copied into bytes of its own before it's stored, every stored track byte for byte the original; Library cleanup calls a track that starts like a .zip damaged |
| webkitstore | Re-tagging stores the new file in one piece and reads it back on Safari (pretended), and as before elsewhere: MP3 and WAV keep playing with the new tags |
| bigread | A stored recording bigger than WebKit reads in one go (2.13.005), pretended in Chrome (a read refused over a size; parts of 1,000 bytes): `blobReadThrough` reads a recording refused at once in parts, every byte counted and the stored copy the same; one refused part-way carries on from there, nothing twice; a recording stored and read back is whole; a file that ends early is still found short; parts refused too give the error, as before; not WebKit, a refused read is an error and nothing is read in parts. In WebKit itself: `timing/wkbig/run.sh`, on a Mac. Needs only the page server |
| webkitkeep | What WebKit stores as bytes of its own (2.11.012), pretended in Chrome with the limit lowered to 1000 bytes: a File stored keeps its name and date; Undo's kept copies (a recording, a picture) and a recording kept inside a state record are copied; a big File picked is stored as it is, but copied when kept by Undo; saving the library copies nothing; Undo, Redo, Undo of a replaced recording give the right bytes; not WebKit, nothing copied. In WebKit itself through the engines workflow. Needs only the page server |
| playablehere | What this device can play (2.7.013): samples tried once a device (again when the browser, app or system changes, or Check library asks); a track of a kind it can't play brings the can't-be-played dialog with Convert; Check library counts them |
| swipeback | A trackpad swipe going Back (2.9.016): html and body have overscroll-behavior-x: none, in Edit Playlists too (no trackpad headless, so the style only); leaving the page writes "the page was left" at once; Back says how it came (the back/forward cache, or a start by Back or Forward); a reload is still a reload |
| webkitbig | Safari's own copy of a big file (2.9.049, `__p37WebKit`): a 400 MB file put together from pieces, as a received one is, is copied once and stored with every byte right, and what the page holds on to in buffers meanwhile grows by far less than the file (56 MB; the old copy held 384 MB to the end) |

### testing

| Test | What it checks |
|---|---|
| logs | Getting a log off a device (1.4.077): Copy all and Share… (Save as a file) give the whole log with its header, for the playback log and the background log |
| feedback ⚡ | Send feedback (1.4.136) against the real feedback.php (`php -S` on 8874, its mail caught): kept on the server, mailed only to kr37, Reply-To, the list on the device, the rate limit; the answer doesn't wait for the mail (2.8.030) |
| sharedlogs | Devices' logs in the shared library (1.4.137): sent at most every half hour, only that library's lines and the untagged ones (2.9.052); Send feedback lists the other devices', none chosen; this device's own copy not listed |
| watchlog | What the desktop app saw that the page can't (shell 2.5.3): its window not answering, the last session's unexpected end, a reload of the window, a big file passed whole: all in the playback log |
| names ⚡ | No top-level name declared twice in 37-player.html (2.5.038). Plain Node, no servers |
| saveslow | A save that runs long (2.7.002): at 30 s the log says what it waits on and the top bar shows Still saving (amber, red at 2 minutes); closing asks first; never treated as failed; cleared when it ends |
| startwatch | The start's watch (2.7.004): from the desktop app's first wait on the shell it names the step waiting (dialog and log), never covers a question for the person, and goes once the start goes on (`__fakeHang`) |
| endwatch | An unexpected end noticed at the next start (2.7.015): the page's record of what it was doing and playing is said at once, this window's or another's (one window at a time; another's waited to see whether it was written again until 2.11.018); a reload doesn't count |
| importlog | Import's pickers write to the playback log (2.7.039): Import → Files with a file chosen ("the picker for files opened", "1 file chosen (files)", and the import's review follows), the same cancelled ("nothing chosen (files)"), and Import → a zip file cancelled; through Chrome's file chooser (fixtures/tone.mp3). Needs only the page server |
| presslog | The record of slow presses (2.8.029): quick clicks log nothing; Next clicked while the page's thread is held, and Play and Pause counted from 1.5 s before, logged with when they were seen and what was under way; a second press ends the first; since 2.9.035 (the busy watch out) a hold with no press logs nothing |
| pageerrorlog ⚡ | The page's own errors reach the playback log (2.7.024): a handler's error and an unwaited rejection, each message once a minute, twenty at most |
| sleptwatch | Watches count time awake, and locks waited on are logged (2.9.022), the page's clock moved on by a test switch: a save pending across an hour asleep isn't slow on waking, is "30 s" after 30 s awake, and "caught up"; a conversion pending across an hour asleep isn't given up, and is after 2 minutes awake; a lock waited on past the limit (2 s here) names itself and its holder (this window and its job, or another window), then says when it came; a short wait writes nothing |
| bglog | One background log per device (2.9.052): kept whether or not a library is joined, shown in About; lines tagged with their library; the old sync log removed, a plain-text playback log still read; 1,000 lines |
| twolog | Two pages don't wipe out each other's lines, in either log (2.9.052; the other is a window standing aside since 2.11.015): a save puts in its new lines by id, and an export takes in what's stored (the other window heard of it by the storage event until 2.11.018); a counted line starts again after the other page writes. The two save in turn (23 Dec 2026: two saves in the same instant can lose one's lines, accepted) |
| notes | The notes stay readable (30 Nov 2026): file sizes, the files NOTES.md and CLAUDE.md name, every function a topic file names still in the code. Plain Node, no servers; not in run-all's list. `node notes.js` |

## Measuring the page's background work (tests/timing/)

Not tests: they pass or fail nothing. They measure what the page does when
left alone and how long its library-wide work takes, for the timing audit
(desktop/AUDIT-timing.md), on a made-up library of 2,800 tracks.

```
cd tests/timing
CHROME=/usr/bin/google-chrome ./run.sh     # all of it, about 25 minutes
CHROME=/usr/bin/google-chrome ./joinprobe.sh 5   # does Chrome end the page after a join? 5 tries
```

- `build.py` makes a measuring copy of the app (the tests' hooks, plus a
  count of every timer by the line that set it) in a temporary folder;
  nothing is written in the repo. `build.py <folder> opfs` keeps the
  library as files instead of IndexedDB.
- `idle.js`: not in a shared library. The page left alone on each screen,
  with the first-run glow on and off; then single calls (the library's
  fingerprint, the sync document, a save).
- `joined.js "<join code>"`: in a shared library on a local sync.php, with
  400 tracks whose recordings are nowhere yet. A sync round that finds
  nothing new, a receiving pass with nothing to fetch, the backup
  indicator, and the page left alone.
- "x4" in the results is Chrome slowing the page's processor fourfold: a
  rough stand-in for a slow device, not a model of one. Run again after a
  fix, the same numbers show what it changed.

### Nearby, across real devices (tests/timing/nearby/)

`node trial.js wk` (or `chrome`, `pixel`, `ipad`), with `CHROME` set: this
Mac's Chrome and another browser hold a room on a sync.php started for it,
and two recordings (tests/www's ten.mp3 and long2h.mp3, or `FILES`) go from
one to the other and then back the other way, each timed and compared byte
for byte (a sum). The other is this Mac's WebKit in a plain window, a
second Chrome, Chrome on the Android phone on USB (`adb`), or with `ipad`
any browser on the same Wi-Fi opened by hand: it prints one short address
to type there, and that page takes and then gives by itself (the page and
sync.php are served to the local network while it runs). `probe.js` is what the copy of the page runs, told everything by
its address. Nothing is written in the repo.

`node trial2.js [pixel] [ipad]` is step 2's: an offering given from one
device and taken by the others at once, through the page's own giving and
taking. This Mac's Chrome imports the recordings and offers them; a second
Chrome here, the phone and the tablet take; part-way the giver's
connections are closed once and the takers carry on by themselves; then the
phone and the tablet each give what they took. `probe2.js` is what each
page runs: it takes its orders from the trial's server, so the tablet's
address is typed once.

`node trial3.js [pixel] [ipad]` is step 3's: the giver offers a playlist
of one recording, and a second Chrome here, the phone and the tablet press
"Follow it". The giver leaves its room and each follower's look says whose
device it waits for; the giver adds a recording, comes back and publishes
edition 2; each follower is told the two may have met (the phone on USB
really is sent behind its home screen and brought back) and takes it, its
recordings compared by a sum; the offering is turned off and each says so.
Then the phone and the tablet each give in turn (`ROUNDS=1` leaves that
out). `probe3.js` is what each page runs; following loads the page again
in another library, so it keeps how far it is with its orders.

## The converter test page (tests/convert/)

A page to try ffmpeg.wasm (ffmpeg compiled for browsers) on real devices
before it goes into 37 Player: load time, conversion speed and memory, and
whether converted files play without gaps. It never touches a 37 Player
library.

On the test site, once: `cd tests/convert && ./get-ffmpeg.sh` (downloads
ffmpeg.wasm 0.12.10, about 32 MB, into `tests/convert/ffmpeg/`, not kept in
git). Then open `https://playertest.37dakinis.net/tests/convert/` on each
device, and press "Copy results" at the end.

`convert-page.js` runs the same page headless: `(cd .. && python3 -m
http.server 8862)`, then `node convert-page.js [more files]`; `FMT=aac`
(or `flac`, `small`) picks the format. Speeds from it say little about a real
device.

## In WebKit and Firefox

The tests are written for Puppeteer and Chrome. `engines/adapter.js` is a
Puppeteer-shaped wrapper over Playwright (as much as the tests use), and
`engines/hook.js` swaps it in for `puppeteer-core` when `ENGINE` is set, so
the same files run in WebKit (Safari's engine: iPads, Safari, the Mac desktop
app) and Firefox:

    npm i --no-save playwright && npx playwright install --with-deps webkit firefox
    ./run-engines.sh webkit              (every test)
    ./run-engines.sh firefox e2e conv    (just these)

`./run-engines.sh chromium` runs them through the adapter in Chrome, to check
the adapter itself. On GitHub, `.github/workflows/tests-engines.yml` runs both
engines when asked (once a pull request is ready to merge); free there (public
repository). Not every test can pass in every engine: some exercise Chrome-only
things (folder access, CDP); the list of those is kept in docs/notes/testing.md.


## The iCloud test page (tests/cloudkit/)

A page to try iCloud (CloudKit JS) as a home for shared libraries on real
devices before any of it goes into 37 Player
(`desktop/RESEARCH-icloud-mega.md`): sign in with an Apple ID, save a 16 MB
piece and read it back, save a state record over a stale change tag (which
must be refused), and optionally 45 MB and 60 MB pieces to find the size
limit. It works only in the zone "P37Test" of the person's private database,
which "Delete the test data" removes, and never touches a 37 Player library.

It uses the container `iCloud.com.player37` in the development environment,
with an API token whose only allowed origin is test.37player.com, so open
`https://test.37player.com/tests/cloudkit/` (`?container=…&token=…`
override both). On an iPad, also add it to the Home Screen and run it from
there. Press "Copy the results" at the end.
