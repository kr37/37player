# Playback

How 37 Player plays: items and the queue, silences and stops, loudness, the
screen off and the lock screen, interruptions. As of 2.8.011 (30 Nov 2026).
The words in brackets say where the full entry is: a file in docs/history/
and the version or date to search for; "as-of" is
docs/history/as-of-2026-11-30.md, which has what NOTES.md said about
playback until this file was written.

## What this touches

A change here can reach these; read the other file's part first.

- **Sync** (sync.md): sending and receiving wait while anything plays
  (`sharedTransferHold`, `sharedWaitWhilePlaying`), by the same switch as
  converting and waveforms.
- **The notice board** (screens.md, "Redraws"): whatever waits for
  playing to stop is called by it, and this file's code is what tells it.
  "Playing" has one meaning there (2.9.055; kr37, 12 Dec 2026): any of
  the players (Playing's, Library's, Edit Playlists', an import review's, the
  Splitter's: `playingHere`), a silence, the wait between two items off
  screen (`playBridge`; with these, `playingAnywhere`), and the 2 s
  after (`playingLately`). Other windows counted until 2.11.018 (one
  window at a time). `sayPlaying` must be called wherever that
  changes: each player's events (`playerSaysPlaying`), a silence
  starting, pausing and ending (by the iOS app's player too,
  `iosNativeSync`, 2.14.008), the bridge. A change it isn't told of is
  found by the board's net (a 4 s clock while playing also looked until
  2.11.018), and logged ("the notice board wasn't told: playing …").
  "still playing" has its minute only while Playing's player plays. A track pressed while its audio is still in
  the shared library is fetched first (one put back at a start, only when
  Play is pressed). "Keep syncing with the screen off"
  lives by the same phone rules about a page that makes no sound.
- **Files** (import-and-files.md): loudness and waveforms are measured at
  import (`analyzeAudio`, `measureTrackLoudness`); a track's kind decides
  how it can be turned up (an MP3 by its frames, the rest through Web
  Audio); what a device can play is found once with samples (2.7.013), so
  a kind it can't decode gets the can't-be-played dialog and not silence.
  The Splitter's pieces copy the original's loudness. New details aren't
  written into the file of the track in the player until it has left it
  (`trackInThePlayer`, 2.9.004): in WebKit that file went from under the
  player.
- **The desktop app** (desktop-app.md): recordings, silences and turned-up
  MP3s all come from the shell's addresses (p37lib on the Mac and Windows,
  http://127.0.0.1 on Linux). A change to how the shell serves a file is a
  change to playback.
- **Platforms** (platforms.md): WebKit's Web Audio faults, Safari before
  15, what iPadOS allows a page off screen.
- **Screens** (screens.md): Playing's toolbar and loudness picker, the
  overlay for another playlist, All settings; a redraw must never lose a
  press on Play (desktop/PLAN-redraws.md).
- **Libraries** (libraries.md): a track used in place whose drive is gone
  (`placeAwarePlay`); deleting a track that's playing. Playing can play
  from a library that isn't the active one (libraries.md, "Playing's own
  library"): every lookup here may be given an ID that carries another
  library. One window at a
  time (2.11.015): a window asked to let go of 37 Player for another stays
  while anything plays in it (`oneWindowPlayingHere`: any player, a
  silence, the wait between two items), so "Use it here instead" never
  stops playing.
- **Diagnosis:** the playback log (below) is the first thing to ask for.

## How it works now

### Items and the queue

- **Highlighted and queued.** "Highlighted" (`selectedItemId`) is the
  screen only. "Queued or playing" (`currentItemId`) changes only through
  `activateItem()`. A click highlights; a double-click or Enter plays from
  the start.
- **A library and an item** (2.11.020): what's queued or playing may be
  another library's, its ID carrying the library (`~<library>~<id>`,
  `isOtherId`), found in that library's read-only copy by the same
  lookups (`findItemContext`, `findLibraryTrack`); nothing else here
  changes for it. Its track with no recording on this device is never
  fetched: come to by a track's end, Next or Previous it's passed by
  (`passByNotHere`, `activateItem`'s `opts.passBy`); pressed itself, a
  dialog says where it is. Reached from the rail's library headers
  (2.11.021; screens.md). [2.11 · 2.11.020; libraries.md]
- **A track's length, not only the player's** (2.13.002): Playing's
  progress and times, a press on its waveform, its hover time, ±10 s, a
  position put back and the lock screen go by `playingLength()`, the
  previews' by `lengthFor` (the shorter of the player's `duration` and the
  track's stored length; either alone). Safari's player on an iPhone or
  an iPad says double for some .m4a files while their sound ends at the
  real time (platforms.md); a length stored double before 2.12.019 is no
  worse than before on a device whose player is right. The playback log's
  "the player has the track" adds the library's length where they differ.
  [2.13 · 2.13.002]
- **Each step is looked up fresh.** When an item ends (`audioEl` "ended" →
  `skip(1)` → `activateItem`), the next is found then, so edits made
  mid-session take effect.
- **Only the latest press counts.** If a track's audio must be fetched
  first, a press still waiting is dropped when another is made. Playing
  never starts by itself minutes later.
- **The read before playing has a limit** (`PLAY_READ_MS`, 10 s;
  `playReadWithin`, `playReadLate`; the timing audit's fix 11, 2.9.023): a
  press, Next or a track's end reads the recording's record, its first
  byte and an MP3's turned-up copy before anything is stopped. Storage
  that doesn't answer in 10 s changes nothing (what plays carries on), the
  log says so, and a dialog says the storage didn't answer
  (`playReadStuckBody`); a read that answers later is dropped. A track
  still on its way gets its 10 s to arrive and 10 s more for the reads.
  Only Playing's player: the previews are as they were (kr37, 9 Dec 2026).
  [2.9 · 2.9.023]
- **A track still on its way, pressed** (`queueComing`, 2.8.019): a press
  to play it, ⏭ to it or the end of the track before means "this one is
  done": what plays stops, it becomes the one queued at 0:00 (or where a
  session put back left it), and it's fetched first (sync.md). It starts
  if it comes within 10 s (`PRESS_WAIT_MS`; kr37, 3 Dec 2026: "I like the
  10 second grace period to play, even if slightly delayed"); if not,
  "Not here yet", and it waits for Play. Queued without playing (⏭ while
  paused), it's fetched first and waits. A track still coming from an
  offering is pressed the same way, in any library (2.11.038;
  google-drive.md, "Offerings"). Before, nothing changed and the
  track before played on (report 2026-12-04-000724-632f46). A track
  waiting for another device, or failing, still changes nothing. One with
  no recording here that the list to fetch hasn't caught up with yet is
  listed there and fetched the same way (`sharedTrackComing`).
  [2.8 · 2.8.019, 2.8.020]
- **The next track is ready ahead** (`prepareNextTrack`, 5 s after any
  item starts: `NEXT_READY_AFTER_MS`): the first track after this one, past
  silences but not past a stop; only one already on this device. Its
  address is kept (`objectUrlCache`, `nextReadyId`) until it plays, and its
  turned-up MP3 copy is made then too. The log's start line says ", ready
  ahead". [2.5 · 2.5.036; 2.6-2.7 · 2.7.041]
- **A track that's deleted while it plays:** a delete someone makes here
  warns first ("…is playing right now. Deleting it stops it.") and stops
  it; one that arrives from another device or window lets it finish.
  [1.x · 1.4.162]
- **A session put back at a start** shows the playlist of the item put
  back (`restoreSession`). [2.6-2.7 · 2.7.028] If its recording is still
  on its way from the shared library, the start doesn't download it (it
  used to, before drawing the screen, with no limit): the item stays the
  one queued, and Play fetches it as Play does anywhere, 3 s then "Not
  here yet", and starts it where it was (`sessionAudioWaiting`). [2.8 ·
  2.8.013] The same for one still coming from an offering
  (`offeringMissing`), in any library: until 2.12.009 a start in a
  library that isn't shared fetched it whole first (report
  2026-12-22-012224-974ca6: 10 s). [2.12 · 2.12.009] If its file is gone from the disk, nothing is loaded (the
  record comes back with no blob, and `getAudioUrl` gives null), and a
  failure in putting it back is logged and the start goes on: it can't
  leave the theme and Playing undrawn, or keep the desktop app from being
  told the page started; Play on it then goes through `playItem`, which
  says the recording is missing. [2.10 · 2.10.008; 2.11 · 2.11.001]
- **Play inside the click.** In the desktop app the first Play doesn't
  wait to learn which tracks are used in place: it starts, then looks.
  Only a track used in place there is ever marked "stuck"
  (`p37stuck`), and `playing` or `loadstart` clears it.
  [2.5 · 2.5.004; 2.0-2.4 · 2.3.001]
- **A track that won't load is read again** (`playerReadAgain`): one that
  fails before it has played (the player's error, code 3 or 4) is read
  again once from this device's storage, its address and MP3 copy made
  afresh, and played if it was meant to play; a second failure says so
  (`showAudioMissing`). Play on a failed track reads it again too, from
  where it was; before, Play only asked the failed player again, and was
  refused for as long as anyone pressed (Safari, a recording just arrived:
  report 2026-12-03-224745-559cfb). A failure mid-track isn't read again
  by itself, so a session doesn't start over; a track used in place keeps
  its own way. The log line gives the stored file's and the copy's sizes:
  why that first read was bad isn't known yet.
  A player whose source fails (code 3, won't decode; 4, can't be used) is
  paused by the page itself (`stopWhenUnplayable`, every player):
  WebKit and Firefox, as the standard says, leave it "not paused" with its
  error, and Play then showed ⏸ and the lock screen said playing. Not a
  network error (2), whose buffered sound may still be playing.
  [2.8 · 2.8.016; 2.11 · 2.11.011]

### Silences and stops

- They live only inside playlists, each one independent, never shared.
  Portable exports write them as `STOP - name.wav` / `SILENCE - name.wav`.
- A stop waits for a click. A silence's time is real time
  (`advanceSilence`).
- **On a computer** (`useSilenceClock()`), a silence also plays a silent
  recording exactly as long as the time left, in pieces of up to 30 s
  (`runSilenceClock`); each piece's `ended` looks at the clock. A covered
  or hidden window gets timers late (a 60 s silence took up to 69 s), but
  `ended` comes on time. In a browser the page makes the pieces
  (`silentWavBlob`); in the desktop app the shell serves them
  (`…/_silence/<ms>`, `desktopSilenceUrl`), and the page makes its own
  only if one won't play or the shell is older.
  [as-of, "A silence's clock on a computer"; 2.6-2.7 · 2.7.007]
- **On a phone or tablet** (`silentLoopUsed()`), the silent loop carries a
  silence along (below).

### Loudness

- **Even out loudness:** By album (the default, "recommended"), Off, or By
  track (`levelKind`, `setLevelMode`), to a reference of −18 LUFS
  (`LEVEL_REFERENCE_LUFS`). By album is one gain for the album (its name
  and artist), from its tracks' loudness averaged by energy and length,
  leaving out any track more than 10 LU below that average
  (`albumLoudness`, `ALBUM_RELATIVE_GATE_LU`): a sadhana's silence tracks,
  whose soft bell measures about −48 LUFS, would otherwise make the album
  look quieter and its chanting play louder; they still take the album's
  gain, so their bells stay soft. Silence inside a track doesn't lower an
  album (a track's level is measured without it); its length only weighs
  that level against the album's other tracks. Albums are gathered once
  per task (`albumTracksByKey`). A track's own Volume (✎, `volumeDb`) is
  added on top in either mode, and with evening out off. [2.9 · 2.9.011,
  2.9.012]
- **No limit at the peak** (`trackLevel`, `over`): evening out and a
  track's own boost go past the peak if that's what it takes; the details
  say how far, and loud moments clip.
- **Every player the same.** Playing's, the Library's, Edit Playlists' and
  the duplicates page's players all follow the setting and Playing's
  slider (`applyLevel`, `setMainVolume`).
- **Turning down** is the player's own volume. Where a page can't set it
  (iPhone, iPad: `VOLUME_CONTROLLABLE`), an MP3 is turned down in a copy,
  to the nearest 1.5 dB step; anything else plays at its own level there,
  and the log (once per track) and its details say so (`levelCantDownSaid`,
  `editVolumeCantDown`). An iPhone or iPad is told by what it is
  (`APPLE_TOUCH`: its name, or "Macintosh" with a touch screen), not by
  reading a set volume back: iPadOS 16 on a Center's iPad kept the value
  and ignored it, so until 2.9.057 nothing was turned down there (kr37,
  12 Dec 2026: "-22 sounds the same as -2"). Playing's slider is hidden
  there (`no-volume-control`). [2.9 · 2.9.057]
- **Turning an MP3 up** changes each frame's global gain, in steps of
  1.5 dB, to the step at or above what's wanted (`mp3GainSteps`); the
  volume trims the rest. Nothing is decoded and the file itself never
  changes.
  - In the desktop app (shell 2.8.0 on) the shell turns it as it serves
    the file: the track's address with `/.p37gain.<n>.mp3` on the end
    (`mp3ShellGainUrl`; the page asks `fs_mp3_turnable` first). Any size,
    nothing held in the page. [2.8 · 2.8.000]
  - Elsewhere the page plays a copy in memory (`mp3GainPatch`,
    `playerSourceFor`, `loadPlayerSource`; `mp3GainTidy` keeps only the
    copies in use), up to `MP3_GAIN_MAX_BYTES` (120 MB on a phone or
    tablet, 400 MB otherwise). [2.6-2.7 · 2.7.040]
- **Turning anything else up** (M4A, FLAC, WAV, Opus, an MP3 too big for
  a copy) routes the player through Web Audio (`levelCtx`,
  `createMediaElementSource` into a gain). Once routed, a player stays so
  until the window is reloaded. Settings → Playback → "A quiet track that
  can't be turned up by itself" can say "Play it at its own level"
  (`turnUpVia`), and then Web Audio is never used. The log names the track
  that caused the routing and why. [2.6-2.7 · 2.7.040, 2.7.042]
- **Web Audio's rules:**
  - A track that wants turning up never plays until it can be
    (`guardLevelOnPlay`): it's paused before any sound, the engine is
    asked to start, and it plays from the same spot once hooked in. If
    the engine isn't running within 3 s (`LEVEL_HOLD_MS`) it stays paused
    with a note asking for one click in the window. If hooking in itself
    fails, it plays as it is. [2.6-2.7 · 2.6.008; 2.8 · 2.8.001]
  - The first click or key hooks in every player holding such a track
    (`hookInLoadedPlayers`). The desktop app starts the engine as it opens
    (`ensureLevelCtx()` at start). [2.6-2.7 · 2.6.005, 2.6.009]
  - A track once heard without its boost keeps that level until it's
    replaced (`el._heardUnboosted`): no jump of 18 dB after a pause.
    [2.6-2.7 · 2.6.007]
  - A recording from the shell's address is marked
    `crossOrigin = "anonymous"` before routing (`isP37libUrl`,
    `isDesktopHttpUrl`), or Web Audio may give silence. [2.5 · 2.5.057]
  - While a routed track plays, the engine is looked at every second and
    restarted from any state but running (`levelRoutedPlaying`,
    `levelWatchTick`). The watch runs only then: a routed player's "play"
    starts it (`levelWatchArm`) and it stops at the first look that finds
    none playing (2.9.037, the timing audit's fix 12). [1.x · 1.4.188;
    2.9 · 2.9.037]
  - No routing at all in Safari before 15, or a web view as old
    (`LEVEL_ROUTE_ALLOWED`): tracks play at their own level there.
    [2.6-2.7 · 2.7.022]
  - In the Linux app a routed player's clock runs about a second ahead of
    its sound after a start or seek; `holdClockForSound` holds the clock
    (speed 0, never `pause()`) until the sound catches up. [2.5 · 2.5.005]

### Interruptions (a call, Siri, an alarm)

Only a track playing through the sound engine can be silenced by one, so
only it counts (`levelRoutedMain`). The engine is first asked to run
again; a lock or a hidden page lets it at once. An engine still held 3 s
later pauses Playing, keeping its place (`levelInterruptionPause`), and
Playing carries on by itself when the sound is back
(`levelInterruptionEnded`), unless something else was chosen meanwhile. A
silence, or a track not routed, plays on. [2.6-2.7 · 2.7.012, 2.7.020]

### Phones and tablets: the screen off and the lock screen

- **The problem** (October 2026): on Android and iPadOS a track that
  starts while the app is off screen plays for a couple of seconds, then
  goes silent with its time still running.
- **The silent loop:** while the app is off screen and playing, a silent
  10-second recording loops on its own player (`silentKeepAlive`,
  `updateLoopHold`), so the page never stops making sound in the phone's
  eyes. It also carries silences along.
  - It stays on between items (`playBridge`), through a stop
    (`stopHold`), and for up to 30 minutes after a pause off screen
    (`pauseHold`), so the lock screen's play still works. The setting is
    "Keep the lock screen ready at stops and pauses (mobile devices)".
  - It must be **made ready by a tap** (`primeSilentLoop()`): iPadOS lets
    a player start by itself only once a tap has started it.
    [2.6-2.7 · 2.7.029]
  - **Off screen, never stop the last sound the page makes, even for a
    moment:** a `play()` right after a `pause()` doesn't happen there.
    [2.6-2.7 · 2.7.032]
- **The lock screen's buttons:** "play" only plays and "pause" only
  pauses (they never toggle); a pause while paused is ignored, under the
  pause hold and while syncing goes on too (it resumed until 2.11.036:
  an iPhone sends one as another app takes the sound). Under the pause
  hold the lock screen is told "paused" again as the loop really starts
  (WebKit sets "playing" then), so it shows play. Back and forward 10 s move the track by the
  lock screen's `seekOffset`, or in a silence the silence's own time;
  forward past a silence's end ends it at once. A silence paused part-way
  off screen sets the pause hold (`pausedPartway()`).
  [2.6-2.7 · 2.7.030, 2.7.031, 2.7.032]
- **The phone taking the sound lets 37 Player go** (2.11.036; report
  2026-12-20-053053-6f1bb1, an iPhone recording a WhatsApp voice
  message): a pause of the loop 37 Player didn't make ends the pause
  hold, and a pause of a playing track it didn't make
  (`mainPauseIntendedAt` older than the last `playing`) sets none, so
  the loop isn't started into the other app; screen-off syncing is held
  the same way. Then the lock screen may let 37 Player go, and play
  needs the app opened. Temple first is untouched: a dedicated iPad
  isn't recording.
- **The player plays only when 37 Player asks** (`mainWantsPlaying`):
  iPadOS sometimes starts the player by itself at an unlock. A `play`
  event the page didn't ask for, after a pause it did ask for, is paused
  again at once and logged. A start after a pause the page didn't make (a
  call, headphones) is the system resuming, and is left alone.
  [2.6-2.7 · 2.7.019]
- **A phone that pauses a track within 5 s of its start,** off screen and
  with no press, gets it restarted once. Later pauses are respected.
- **Known, cosmetic:** whenever the track isn't sounding, what the lock
  screen shows as playing is the loop, so a paused track or a silence can
  show the loop's time. iPadOS chooses whether to show previous and next
  or ±10 s.

### Computers

- **No silent loop** (`silentLoopUsed()` is false): no pause or stop
  hold, and the lock-screen setting isn't shown.
  [as-of, "Not on computers"]
- **A "play" on waking is ignored:** a Media Session "play" that comes
  more than a minute (`WAKE_PLAY_AFTER_MS`) after a "pause" that found 37
  Player already paused, with nothing played since. A second press plays.
  [as-of, "A computer's "play" on waking is ignored"]

### The desktop app

- **One way of playing:** every recording plays from its address, whatever
  its size (`audioRecordForPlay` asks the store `{whereItLies: true}`;
  `audioObjectUrl`). Nothing the page holds in memory is played: not
  recordings, not silences, not turned-up MP3s. A library still in the
  browser's storage plays from there. A way back without a new page:
  `window.__playFromMemory = true` in the console, until the next start.
  [2.6-2.7 · 2.7.014]
- **The iOS app (2.10.003, shell 2.10.3):** off screen, WebKit
  suspends the page once nothing of its own plays, so the app's own player
  (AVAudioEngine) is Playing's player all the time: the page's `audioEl` is
  a stand-in for it (`iosNativeElement`), and only it moves from one item
  to the next; the page follows it (`iosNativeSync`, `iosNativeFollow`). A
  track's level and the slider go with the playlist in dB, so it turns
  tracks up without Web Audio. No silent loop, no Web Audio there, and the
  page's clocks for it start only there. Off screen, the 5 s save
  (`snapshotIfProgressing`) asks the player where it is
  (`iosNativeSnapshot`). [2.10 · 2.10.003; shell · "A bare iOS test"]
- **Its known cost:** a kind the Mac can't decode runs its time in silence
  from an address, where from memory it would fail. The check of what this
  device can play marks such a kind first.
  [2.5 · 20 Nov, "The silent WebM, settled"]

### Work while playing

One switch ("Only when not playing" / "Any time",
`standardizeOnlyWhenIdle`) decides whether converting, a shared library's
sending and receiving, and waveform making go on during playback. Never
set, it's "Only when not playing" on phones and tablets.
[1.x · 1.4.025, 1.4.026]

### The playback log

Settings → Playback (`playLog()`, 400 lines): track starts, the app
leaving and returning to the screen, pauses the phone made, lock-screen
presses, the sound engine's states, what was turned up and how, a "still
playing" line each minute, the page opening, closing and freezing, and the
page's own script errors. Keep it. Ask for it first whenever playback
misbehaves on a device. Since 2.9.052 (kr37, 11 Dec 2026) it holds only
that: what goes on behind playing (sync, imports, conversions, backups,
the start's jobs) is in the device's background log (testing.md, "The
logs"). A line that names a track carries the track's library
(`playLog(msg, libOfId(id))`: on Playing it may be another than the open
one), so a shared library is sent only its own.

## Decisions, and why

- **Temple first** (kr37, 26 Nov 2026): "the principal use for 37 Player
  on a mobile device is a dedicated iPad in a meditation room that is not
  receiving phone calls … our design should make that use case perfect, if
  possible, and worry less about phone interruptions … If, during a puja,
  the screen locks, playback proceeds well, and coming out of lock doesn't
  resume a paused playback." It narrowed the interruption pause: the
  engine reads "interrupted" whenever a page is hidden and nothing sounds
  through it, so a locked iPad in a silence could have paused a puja.
  [2.6-2.7 · 2.7.020]
- **An interruption carries on by itself afterwards** (kr37, 23 Nov
  2026): his case is his phone in the car, hands-free. It can't cut into
  a call: the system holds the sound for all of it. [2.6-2.7 · 2.7.012]
- **Evening out is followed every time** (kr37, 20 Nov 2026): "If
  loudness is on, then we need to play according to loudness, and if it's
  off we don't. Not willy nilly." So a track that wants turning up waits
  for the engine. Considered and not done: playing it quiet, or switching
  evening out off for the session; both make the level depend on how
  playing was started. [2.6-2.7 · 2.6.008]
- **All players follow Playing's loudness and slider** (kr37, 20 Nov
  2026: "I'd like all the players to follow the loudness setting on
  Playing"). [2.6-2.7 · 2.6.005]
- **By album is the default** (kr37, 6 Nov 2026): most sound-desk people
  don't know replay gain; Tharpa's albums differ in level, but within an
  album the levels suit each other, and playlists mix albums. Since
  2.2.005 a dropdown with "By album (recommended)" first.
  [1.x · 6 Nov, "steer people to Loudness By album"; 2.0-2.4 · 2.2.005]
- **No cap at the peak.** kr37: loud enough on small speakers, with a
  warning, beats too quiet (1.4.098). And on 29 Nov 2026: "Some tracks
  have a few wildly louder moments - metal water bottle banged into the
  mic, etc. Those moments should just clip." [as-of, "No peak limit";
  2.8 · 29 Nov, "Loudness without Web Audio"]
- **Away from Web Audio where we can** (kr37, 29 Nov 2026): "Web Audio
  comes up as an issue or likely issue so often that I think we ought to
  be looking for an alternative." That morning every routed track on his
  Mac was silent until the app was quit. Weighed: (A) only ever turn
  down, to a lower reference; (B) turn up in the file's own frames; (C)
  the shell turns it as it serves. B and C were built for MP3. Ruled out:
  turned-up copies kept on disk (about 90 GB more for his library), and a
  Blob of pieces with only the changed bytes (minutes to make; it crashed
  Safari on the iPad). A file too big for a copy falls back to Web Audio,
  with his switch to play it at its own level instead.
  [2.8 · 29 Nov, "Loudness without Web Audio"]
- **One way of playing in the desktop app** (kr37, 23 Nov 2026: "one way
  of playing, not one for big files and one for small"). On 16 Nov he had
  decided against it (32 MB is small, and moving most tracks to another
  way of playing risked the main function for no seen gain); the freeze of
  18 Nov showed what a recording held by the page can cost.
  [2.5 · 2.5.035, "Less of a recording in memory"; 2.6-2.7 · 2.7.014]
- **Steady playing, in this order** (kr37 and Claude, 16 Nov 2026): no
  whole files through the page; close the gaps in "wait while playing";
  the next track ready before it's needed; measure; only if sound still
  stops, native playback in the app.
  [2.5 · 2.5.035, "The desktop app receives a recording onto one file"]
- **No silent loop on a computer** (18 Nov 2026): his MacBook froze after
  two hours with the lid closed. The media process hung by itself inside
  Apple's framework at the loop's last stop; the loop had started and
  stopped 60 times since the morning before, all for a lock screen a
  computer doesn't have. Not done (kr37: no more background work): a
  watch on the page from the shell. [as-of, "Not on computers"]
- **Silences come from the shell in the desktop app** (kr37, 23 Nov
  2026), so no audio the page made plays there. [2.6-2.7 · 2.7.007]
- **Deleting a track that's playing asks, then stops it** (kr37's design,
  4 Nov 2026). He first read past the warning in a busy dialog, so it's a
  strip at the top in the colours of what's playing. [1.x · 1.4.162]
- **A turned-up track waits up to 3 s for the engine, not 1.5 s:** a slow
  computer's engine took just over 1.5 s, and giving up costs the play
  itself. [2.8 · 2.8.001]
- **Lock-screen "play" and "pause" never toggle:** a stray "play" from
  the phone used to pause a playing track. [as-of, "Lock-screen commands"]

## Agreed, not built

- **A silence played in front on the iPad** (kr37, 28 Nov 2026: at a
  temple "the most likely thing anyone would want to skip past is a
  silence … put this fairly high on the list"). Plan: play each silence
  on the main player as a silent recording of its own length, the loop
  going on behind; then the lock screen shows the silence playing, with
  its own time, pause means pause, and forward skips it. It touches the
  guard, saving the place, ready ahead and the level route. Open: whether
  forward in a silence should go straight to its end. A paused track
  under the pause hold needs the same thought.
  [2.6-2.7 · 28 Nov, "First after the release"]
- **Other kinds turned up without Web Audio:** Opus by its header's
  output gain (the test page does it; whether Apple's Safari applies it
  is still to try), WAV and AIFF sample by sample in a copy, AAC by a
  parser. [2.8 · 29 Nov, "Loudness without Web Audio"]
- **Personal use mode** (kr37, 26 Nov 2026): a fairly hidden setting for
  what individuals want and a temple never does: phone interruptions
  given more weight, playback speed. [2.6-2.7 · 2.7.020]
- **The lock screen's time while paused:** keep the media session on the
  track (`playbackState` "paused", `setPositionState`), if cheap.
  [2.5 · 17 Nov, "iPad lock screen after pausing"]
- **The Linux clock hold** isn't tried by ear on the previews, and a
  turned-up track's last second there isn't measured. [2.5 · 2.5.005]
- Things to try on a device are in TODO.md, "For kr37".

## Tests

Run the ones for what you changed (tests/README.md).

- The queue and steps: play, stop, nextready, restoreview, firstplay,
  stuckpause, delplaying, deltidy, readagain, presscoming, playread;
  another library's playlist: playlib.
- Silences: silclock (no animation frames or timeupdates from page load),
  silenceshell (the shell's silence, the fallback, an older shell).
- The screen off and the lock screen, run as an iPad: ph, stoplock,
  bridge3, lockguard (the guard, the tap, ±10 s, a silence paused off
  screen), awk2, pausesync, phonetakes (the phone taking the sound). Computers: noloop, wakeplay.
- Loudness: playloud, hookin (the hold, hooking in, the engine at start),
  levelwatch, soundinterrupt, mp3turnup, mp3turnshell, mp3gain and
  opusgain (the test page, against ffmpeg), clocklead.
- The desktop app's address: playaddr.
- A track's length over the player's: lengths (a player made to say double).
- The log: pageerrorlog.
- These tests check the logic only. What a phone really does off screen
  has to be tried on the phone, with the playback log.
