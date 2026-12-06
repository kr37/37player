> **The first timing audit, of 28 November 2026 (Opus 5.5, page 2.7.033), kept as the record.** It was replaced on 1 December by `AUDIT-timing.md`, which was made separately and says where the two differ. Nothing below was changed when it was brought over from the branch `timing-audit`; its fixes and its scheduler are not the plan.

# Audit: timing in the page (background work, waits, and the person's presses)

A report for kr37's review, 28 November 2026. **Nothing in the code was
changed.** Fixes come after his decisions, each in a small step on its own
branch, as for the page–shell audit (`AUDIT-boundaries.md`).

Read against `main` at 91d595a (page 2.7.033). This draft covers the page
(`37-player.html`). The shell's own loops were covered by the page–shell
audit, and are only mentioned here where the page depends on them.

Why now: a press that didn't answer has come up again and again, and each
time it was found by chance and fixed on its own:

| When | Device | What happened | Why | Since |
|---|---|---|---|---|
| 14 Nov | T470 (desktop app) | The first Play after a start didn't respond for a click or two | Play waited for a read of every track's record (`placeRefs`) | fixed in 2.5.004 |
| 15 Nov | Mac mini (desktop app) | Save waited most of a minute | Renaming recordings read every audio record after every save, holding the library's lock | fixed in 2.5.021 |
| 16 Nov | A friend's MacBook (report 2026-11-16-073224-ac98ab) | Laggy deleting; a spinning wheel for about 30 s | Delete did its work before the screen changed | 2.5.031 |
| 27 Nov | kr37's Pixel 6a (report 2026-11-27-160847-a161b2) | Play didn't respond to taps for about 26 s after opening | The page was taking in the shared library's changes; the details can't be read from the logs (section 2.6) | open |
| 28 Nov | kr37's Surface (report 2026-11-28-060602-63e90a) | The first save after a reload took 139 s | The tidy read every record while holding the library's lock | fixed in 2.7.026 |

What these have in common: a person's press shares two things with the
background work. One is the page's **main thread**. The other is the
library's **storage and its lock**. Whenever library-wide work holds either
of them, the press waits.

## The goals (kr37, 28 Nov 2026)

1. **A press is answered at once, whatever runs in the background.** Play,
   Pause and Next never wait for a lock or a library-wide read. Background
   work comes in small pieces, steps aside when someone presses something,
   and says when it held the page up.
2. **Nothing waits forever.** Every wait has an end, or at least a watch that
   says so in the log and offers a way out.
3. **Quiet when idle.** With nothing playing and nothing changing, the page
   does almost nothing: no timers waking it every second or two to find
   there's nothing to do.
4. **Simple and manageable.** One scheduler that every background job goes
   through, instead of about twenty timers each with its own rules. kr37
   asked for the same on 31 Oct ("one home for periodic work", NOTES.md,
   Housekeeping); this applies it to all of the page's background work.

The order is the order of importance: 1 and 2 are about the operator at a
puja; 3 is mostly about the iPad's battery and how iPadOS treats the page;
4 is how 1 to 3 stay true as 37 Player grows.

## How to read this

- **The main thread.** The page runs its code one piece at a time. While a
  piece runs, nothing else on the page can run: not a tap, not a timer, not
  the code that answers Play. The sound itself is played by the browser's
  media process, so a busy page doesn't stop a track that is already
  playing. It stops the page from *answering*: Play, Pause, Next and the
  screen all wait for the piece to finish.
- **A timer** is code asked to run later (`setTimeout`) or again and again
  (`setInterval`). A browser slows the timers of a hidden window, and a
  sleeping computer runs none.
- **A lock** (Web Locks, `navigator.locks`) lets only one window, or one
  job, do a thing at a time. Some of 37 Player's locks say "if it's busy,
  skip a turn". The others say "wait until it's free", and those wait with
  no time limit.
- **Storage.** IndexedDB in browsers. In a folder library, the files store,
  and in the desktop app, the shell. A read can wait behind a write already
  under way in the same part of storage.
- **"From the code"** means read in the source. **"Measured"** means seen in
  kr37's reports or samples. **"Inferred"** means likely, not yet seen.

## Part 1: the inventory

Counted with a parser (acorn) over the page's scripts: 21 `setInterval`, 181
`setTimeout`, 11 `requestAnimationFrame`, 18 `navigator.locks.request`
(including the library store's own), and about 690 `addEventListener`, most
of them buttons. Most of the 181 timers are small delays in the screens (a
message fading after 4.5 s, a search waiting for typing to pause, a click
told from a double-click). They're not background work and stay as they are.
What follows is the background work.

### 1.1 Running all day, every few seconds

| Job | How often | Runs when | What it does |
|---|---|---|---|
| Level watch | 1 s | always | Looks at the Web Audio engine; acts only if it was stopped while a track plays |
| "Library not loaded" check | 1.5 s | always | One flag; puts the dialog back if needed |
| `measureMissingLoudness` | 2.5 s | screen on, not on Playing, nothing playing | Searches every track for one missing loudness or a waveform, twice. When it finds one, it decodes that recording, in pieces, and saves every 20 tracks. When it finds none, it has still searched the whole library |
| `rescanNativeSampleRates` | 3 s | the same | Filters every track for any not yet looked at. When it finds some, it reads up to 40 recordings' headers from storage, then saves |
| `sayPlaying` | 4 s | always | Tells other windows whether this one plays |
| Place snapshot and end watch | 5 s | always | While playing, writes the place (small) to storage; notes what's under way in localStorage |
| `sharedAwakeCheck` | 5 s | shared libraries | A quick check; on phones it may start screen-off syncing |
| Desktop watch (`p37_watch`) | 20 s | desktop app | One call to the shell |
| Backup indicator | 60 s | always | Redraws one button; for a library in browser storage, it first makes a fingerprint of the whole library (`libraryFingerprint`) |
| "Still playing" line | 60 s | hidden and playing | One log line |
| Sync round (`runSharedSync`) | 3 min, a chain | shared libraries | Section 2.17: library-wide work, even when nothing changed |
| "Still running" line | 10 min | shared libraries | One log line |
| Undo's trash purge | 1 h | always | Lists the keys in `state`, deletes old ones |
| Files tidy | 6 h | folder libraries, desktop app | Goes through the library's files |

Taken together, these wake the page several times a second all day, whether
or not anything is happening (measured on kr37's MacBook during the page–shell
audit's fix 10).

### 1.2 Running while something is going on

| Job | How often | While |
|---|---|---|
| Start watch | 500 ms | the start |
| `saveSlowCheck` | 5 s | a save is waiting or running |
| Converter watch | up to 5 s | the converter works |
| Conversion watch | 1 s | a conversion runs (it stops if playing starts) |
| Standardize watch | 500 ms | a re-encode runs (the same) |
| Settings page refresh | 4 s | Settings is open |
| Dialog queue | 150–300 ms | dialogs are waiting their turn |
| Screen-off syncing | 5 s | a phone syncs with its screen off |
| Transfer waits | 2 s | sending and receiving are held |
| Retries | 30 s to 60 s | downloads after a failure; fetching the converter while playing; the shell update's question; the "what can this device play" check while playing |
| Silence | every frame | a silence runs, on screen (plus the silence clock on computers) |
| Waveform and time | about 4 times a second (`timeupdate`) | a track plays, **on screen or not** (section 2.16) |
| Splitter, drags, the Library table | every frame | while used |

These are mostly fine: each runs only while its reason lasts.

### 1.3 At the start

Everything below is started by the page's own timers in the first minute and
a half, whatever the person is doing:

| After | Job | Cost |
|---|---|---|
| at once | the backup check (an automatic backup, if one is due); the check for a new version of the page | storage, the network |
| 2.5 s | (desktop app) `placeRefs` | reads every track's record through the shell |
| 2.5 s | (copies of a library) the "which device is this" question | a dialog |
| 3 s | the first sync round | section 2.17 |
| 4 s | the M4A repair pass, the folders used in place | storage reads |
| 8 s | `reconcileFileSizes` | **every track's stored size** (2,800 reads; shell calls in the desktop app), then a save. Already planned to be dropped (NOTES.md, "The 8-second size check") |
| 15 s | what this device can play | tiny samples loaded into a muted player |
| 20 s | folder libraries: the tidy, the recording renames, the playlist files; the spare copy of the library; the converter fetched if it isn't on the device yet; Drive's account note | the whole library written again (the spare); files gone through; a download |
| 60 s | conversions left unfinished | the converter |
| 90 s | (desktop app) the shell's update check | network |
| off Playing | the loudness and sample-rate scans | above |

This is when an operator opens 37 Player and presses Play. The Pixel's 26
seconds (section 2.6) were in this window.

### 1.4 Set off by events

| Event | What follows |
|---|---|
| **Every save that changes the library** | A fingerprint of the whole library (`libraryHashOf`: every track to text, then a hash of it); the library written; Undo's comparison (`undoNoteSaved`: two more copies of the whole library as text); the backup indicator's fingerprint; then on their own timers the backup check (4 s), the sync round (8 s), the renames (2.5 s, folder libraries) and the spare copy (up to 3 min). One edit starts four more rounds of work |
| The window shown | a sync round in 1.5 s; the screen-off sync check |
| Back online | a sync round in 1.5 s |
| The first tap or key | Web Audio started, and the player hooked into it if its track is turned up |
| A file received | the list of files still to come saved; the screen redrawn within 1.5 s (`sharedRefreshSoon`) |

## Part 2: findings

Each finding says what it is, what it risks, and a proposed fix. The fixes'
order is at the end.

### Goal 1: a press is answered at once

**2.1 The Play button is rebuilt by every redraw of Playing (from the
code).** `renderPlayer()` rebuilds the whole Playing screen each time, its
transport and `#btnPlay` included, and attaches the click handlers again. A redraw comes with every
file received (`sharedRefreshSoon`, at most every 1.5 s during a batch), every
change from the shared library, every track change and more. A tap whose
finger goes down on one button and comes up after a redraw has replaced it
can be lost: the browser's click needs the press and the release to land on
the same element (inferred; to be confirmed with a test, below). The same
goes for a row in the list: a double-tap whose two taps straddle a redraw
isn't a double-tap. This fits "the play button didn't respond to taps"
during a burst of arriving files.
- **Fix:** build the transport once and update it in place (the icon, the
  times), so the button under the finger is never replaced; redraw only the
  list. A test: press down on Play, redraw, release; Play must happen.
- **Risk:** small; the transport's code is in one place.

**2.2 Library-wide work on the main thread (from the code; measured on the
MacBook).** Every save makes a fingerprint of the whole library, and each
save that changes it adds Undo's two more whole copies as text; every sync round clones, merges and
compares three copies of the library document; taking in changes copies
every track and saves. In kr37's samples (26 Nov, 2,800 tracks), a sync round
that found nothing new took about 0.7 s of this on the MacBook, in several
pieces. On a Pixel 6a or an older iPad it is likely several times that
(inferred; to measure). While one piece runs, a tap waits.
- **Fix:** two kinds. (a) Do less: the sync round stops early when neither
  side has changed (section 2.17); the backup indicator and saves reuse one
  fingerprint instead of each making their own; Undo compares only the
  records the change touched where the caller knows them. (b) Break what's
  left into pieces with `yieldToPage()` between them, as the analysis loops
  already do, so a tap gets in between.
- **Risk:** (a) touches saving and syncing, so each step is tested on its own
  and the sync step gets the careful treatment NOTES.md already asks for.

**2.3 Background jobs look at "is anything playing" only when they start
(from the code).** The loudness and sample-rate scans, the size check, the M4A
repair and the tidy each check their conditions once, at the start. Once
started they finish, even if Play is pressed meanwhile. The sync round
doesn't ask at all: it runs while playing, on purpose, so changes reach the
device. Only conversions and re-encodes watch while they run (every second)
and stop.
- **Fix:** the scheduler (goal 4) gives every job one question to ask
  between its pieces, "should I step aside?", which is true for a couple of
  seconds after any press and while a track is starting.

**2.4 Play reads storage at the moment of the press (from the code).**
`activateItem` (pressing a row, Next, the end of a track) fetches a missing
file with a 3-second limit, which is good, but then reads the track's audio
record from storage (`getPlayableAudioUrl`) and its first byte, with no time
limit. In IndexedDB a read waits behind a write already under way in the
same store, and receiving a file, a conversion and a split all write to
`audio`. "Ready ahead" (2.5.036) covers the move on at a track's end, but not
a press of another track or the first Play of a session. Playing's own Play
button on a loaded track doesn't read storage in a browser (`placeAwarePlay`
goes straight to `play()`); in the desktop app it may ask the shell for the
file's place.
- **Fix:** while a press is being answered, background writes to storage
  wait their turn (the scheduler); and the read gets a time limit (2.8).

**2.5 The start crowds the moment the operator presses Play (from the
code).** Section 1.3: within 20 seconds, a sync round, a read of every
track's size, the M4A pass, the tidy and the spare copy all start, and in the
desktop app a read of every track's record. Each was added for a good reason,
each on its own timer, and nothing makes them wait for the person.
- **Fix:** start-up jobs wait until the first Play has started (or a minute
  has passed with nothing pressed), then run one after another. The 8-second
  size check goes, as already planned.

**2.6 The Pixel's 26 seconds can't be read from the logs (measured).**
Report 2026-11-27-160847-a161b2, Chrome on Android, 1,979 tracks:

- 10:56:13 opened; the screen drawn at 2.7 s.
- 10:56:20 the first tap started the sound engine and hooked the player in;
  the same second, the shared library's version 1027 arrived and was taken
  in.
- 10:56:22–10:56:25 eight files received (four recordings, four pictures of
  1.3 MB each), with the screen redrawn at most every 1.5 s.
- 10:56:38 "everything sent and received; screen-off syncing stopped". That's
  three quiet five-second checks after the last file, not work. So the
  page's timers were running on time by then.
- 10:56:46 "playing at 0:00".

The playback log records the player's own events, but not a press, nor a
call to `play()`, nor the page being too busy to answer. So the time between
10:56:25 and 10:56:46 can't be explained. The candidates are a page too busy
to take the taps (2.2), taps lost to redraws (2.1), or the player slow to
start once routed through Web Audio. On the Pixel, Play on a loaded track
doesn't read storage, so 2.4 is unlikely here.
- **Fix:** the record below (2.7), first, so the next such report can be
  read.

**2.7 No record of a press, or of a busy page (from the code).**
- **Fix, two small additions to the playback log:**
  - **Each press of Play, Pause, Next, Previous and a row:** a line only
    when it took over a second to take effect ("Play pressed: playing after
    3.4 s"), and a line for a press that never took effect within 10 s. A
    press answered at once writes nothing, so the log doesn't fill up.
  - **A busy-page watch:** a timer every half second notices when it ran late
    by over a second while the window is on screen, and logs how late and
    what was under way (the save step, the sync round's step, the active
    operations, which already have names). The timer itself costs nothing
    worth measuring, and with the scheduler (goal 4) it becomes the
    scheduler's own clock.
- **Risk:** none to behaviour. This mirrors fix I of the page–shell audit:
  first, because it makes every later step measurable.

### Goal 2: nothing waits forever

**2.8 Storage has no time limits (from the code).** IndexedDB requests
(`IdbLibraryStore`) and opening a database wait for the browser's answer for
as long as it takes, and `indexedDB.open` has no `onblocked`. The start watch
(8 s) covers the start only. After that, if storage stops answering:
- saves pile up behind the first. That *is* noticed: `saveSlowCheck` logs at
  30 s and 2 minutes, and the indicator turns.
- Play waits on its read with nothing said (2.4).

WebKit has had bugs where IndexedDB stopped answering until the page was
reloaded. Whether any current iPadOS version still does isn't known here.
- **Fix:** Play's read gets a limit (say 5 s), after which it says the
  library's storage isn't answering and offers Reload. Every other storage
  call gets the same treatment the network got in 2.7.009: an outer limit
  that logs and gives up, so no single wait can hold a chain forever.
- **Risk:** a limit too short for a slow disk would give false alarms; the
  limit is generous and logged first, acted on second.

**2.9 A sync round that never finishes stops syncing for good (from the
code).** `runSharedSync` sets `sharedSyncRunning` and schedules the next round
only in its `finally`. The network has limits since 2.7.009, but the round
also waits on storage, the shell and locks (2.8, 2.12). If one of those never
answers, no round runs again until a reload, and only the "still running"
lines every 10 minutes would hint at it.
- **Fix:** the scheduler logs any job running past its limit, by name; a sync
  round with no progress for 10 minutes is given up and the next one
  scheduled.

**2.10 Chains that end when one step hangs (from the code).** A
`setInterval` keeps going after an error; a chain of `setTimeout`s keeps going
only if the next one is set in a `finally`, and never if a step never ends.
- `desktopWatchPoll` sets its next call after `await desktopWatchAsk()`. Errors
  are caught inside, but a call to the shell that never answers ends the
  chain. The shell notices the page's silence (fix 9), so this is logged on
  that side.
- `runSharedSync`: above. Its early returns (another window is newer; a copy
  not yet named; halted) stop the chain on purpose.
- **Fix:** jobs in the scheduler can't end their own schedule by failing.

**2.11 Watches timed with the wall clock misfire after sleep (from the
code).** `converterWatch` compares `Date.now()` with the converter's last word,
and `saveSlowCheck` compares `Date.now()` with when a save was asked. After a
Mac sleeps in the middle of a conversion or a save, the first check on waking
sees hours: the conversion is given up as stalled (since fix 6 it's tried
again once at the next start), or a false "saving has taken 2 minutes" is
logged. The page–shell audit found the same kind of false alarm in the
shell's silence watch (fixed in 2.7.016).
- **Fix:** each watch counts only the time it was awake to see: when the gap
  since its own last check is far longer than its period (three times, say),
  that gap was sleep, and isn't counted as time waited. (Changing to
  `performance.now()` alone isn't enough: whether it moves on during sleep
  differs between browsers.)

**2.12 Locks that wait, with no time limit (from the code).** Of the 18,
five say "skip a turn if busy": the sync round, sending and receiving,
backups, re-encodes, and a dead copy's cleanup. The other thirteen wait:
- the library store's write lock, taken by every write in a folder library or
  the desktop app (`locked`);
- `37player-convert` (conversions, the splitter, the converter's analysis,
  exports), `37player-converter-fetch`, `37player-tagsnapshot`,
  `37player-mp4repair`, `37player-incoming`, a copy into another library, and
  Drive's tidy (`37player-sharedsync`);
- moving a library into a folder takes six locks, in a fixed order, before
  it writes.

A holder that never finishes holds everyone behind it, and nothing says so
except the save watch. Whether any code holds one lock while asking for
another in an order someone else reverses (two jobs each waiting for the
other) is **still to check** in full: the obvious pairs (the sync round then
the store's lock; the move's six in order) are safe.
- **Fix:** each waiting lock is logged when it has waited over a minute, with
  its name and the holder's job if known; then decide case by case.

**2.13 One wait on the player with no limit (from the code).**
`ensureEditorPreviewSource` waits for `loadedmetadata` with no limit
(Edit playlists' preview only). The duration probe already has 5 s.
- **Fix:** a limit of a few seconds. Low priority.

### Goal 3: quiet when idle

**2.14 Timers that wake the page all day (from the code; measured).** Section
1.1: a level watch every second, a flag every 1.5 s, the two scans every 2.5
and 3 s, the other windows every 4 s, the place every 5 s, and so on. Each is
cheap; together they wake the page several times a second. On a computer
that's nearly free. On an iPad each wake costs battery, and a page that's
always busy counts against it when iPadOS decides what to keep running.
- **Fix:** each moves into the scheduler, which sleeps until the next job is
  really due; and most become events instead of clocks (below).

**2.15 Done work keeps being looked for (from the code).** The loudness and
sample-rate scans search every track every 2.5 and 3 seconds, forever, long
after the last track was measured. Work only appears when a track arrives,
changes, or fails.
- **Fix:** run them when a track is imported, received, converted or
  replaced (an event), and once after the start; never on a clock.

**2.16 The waveform is drawn about four times a second while playing, also
with the screen off (from the code).** Every `timeupdate` redraws all 720
bars and the times, and sets Now Playing's position, whether the window is
on screen or not. The canvas is asked for `willReadFrequently`, which keeps
it off the graphics chip in Chrome, although nothing reads it back (no
`getImageData` in the page).
- **Fix:** skip the drawing while the window is hidden (draw once when it's
  shown again); drop `willReadFrequently`; keep Now Playing's position.
- **Risk:** very small; the lock screen's position isn't touched.

**2.17 A sync round that finds nothing new still does the whole round
(measured).** The server answers "not modified" (304) when the shared library
hasn't changed, but the round still clones the cached copy, builds this
library's document, makes two fingerprints, merges the three copies,
compares them, and writes the base back to storage. That's about 0.7 s on the
MacBook every 3 minutes, and likely much of the page's memory churn
(NOTES.md, Planned).
- **Fix:** when the server says "not modified" and this library's fingerprint
  equals the one last synced (`sharedSyncedFp` already holds it), the round
  ends there. This touches how libraries stay in step, so it's its own
  careful step with its own tests, as NOTES.md already says.

### Goal 4: simple and manageable

**2.18 Twenty schedules, twenty sets of rules (from the code).** Each
background job decides for itself how often it runs, whether the screen must
be on, whether playing stops it, and what happens after an error. They were
added one at a time, each for a good reason, and no one place lists them.
That's how the start became crowded (2.5) and how three of the five
incidents above happened.

## Part 3: the scheduler (proposal)

One small part of the page that every background job goes through.

**Each job is one entry**, in one table near the top of the page:

| Field | Example |
|---|---|
| Name | "loudness", "sync round", "files tidy" |
| When | every 3 min; or on an event ("a track arrived"); or once after the start |
| Only if | screen on; nothing playing; not a phone; a shared library |
| Limit | how long it may run before the log says so |
| The work | a function that does one piece and says whether there's more |

**The rules, the same for every job:**
- **One at a time,** and never the same job twice at once.
- **Presses first.** For two seconds after any press, and while a track is
  starting, no job starts. A job working in pieces asks between pieces and
  waits.
- **The start waits for the operator.** Start-up jobs wait until the first
  Play has started, or a minute has passed with nothing pressed.
- **Quiet when hidden.** With the window hidden and nothing playing, only jobs
  marked for it run (screen-off syncing on phones).
- **Nothing dies quietly.** A job's error is logged with its name, and it
  keeps its schedule. A job past its limit is logged by name.
- **Sleep and wake.** The scheduler sees the clock jump. After a wake, jobs
  that came due are spread out, not all started at once.
- **It sleeps.** One timer, set for the next job really due. With nothing due,
  nothing wakes the page.
- **The busy-page watch** (2.7) becomes its clock while the window is on
  screen.

**What stays outside it:**
- **Playback's own timing:** the silence clock, the silent loop, the
  position and waveform updates, the next track made ready. These are the
  player, not background work, and they're already well tested.
- **Small delays in the screens** (most of the 181).
- **Time limits** on the network, the converter and the shell: they're limits
  on a wait, not jobs.

**How it gets there:** the scheduler first, with nothing in it but the
busy-page watch; then one job at a time, each its own version and test. The
first to move are the ones that matter most: the two scans (made event-driven
at the same time), the start-up jobs, then the sync round. The 31 Oct
housekeeping tasks (sending logs, the backup-keeper note, Drive's tidy) become
jobs in it when they're built.

**Risk:** moving working code is a risk of its own. That's why each job moves
by itself, its old timer removed in the same version, with its own test, and
the playback timing isn't touched.

## Measurements to make (kr37, no code)

Most of the measuring comes from the record (2.7) once it's in a version:
using 37 Player as usual for a few days shows how often, and for how long,
the page held up a press, and what it was doing.

Before that, two things are worth a few minutes each:
1. **The Pixel, again:** open 37 Player while another device has just changed
   the shared library (an edit is enough), and press Play at once, a few
   times, and once by double-tapping a row. Send a report.
2. **The iPad:** the same, on the Playing screen of a long playlist.

## The fixes, in order (proposed)

| # | Fix | Goal | Size |
|---|---|---|---|
| 1 | The record: slow presses and the busy-page watch (2.7) | 1 | small |
| 2 | The transport built once, updated in place (2.1) | 1 | small |
| 3 | The scheduler, with only the watch in it (Part 3) | 4 | medium |
| 4 | The two scans into it, run by events (2.15) | 3, 4 | small |
| 5 | The start-up jobs into it, waiting for the operator; the 8-second size check dropped (2.5) | 1, 4 | medium |
| 6 | Presses first: jobs ask between pieces (2.3) | 1 | small, once 3 exists |
| 7 | Storage time limits, Play's read first (2.8, 2.4) | 2 | medium |
| 8 | Wall-clock watches (2.11) | 2 | small |
| 9 | The waveform while hidden (2.16) | 3 | small |
| 10 | The sync round into the scheduler, with its limit (2.9) | 2, 4 | medium |
| 11 | The sync round ends early when nothing changed (2.17) | 1, 3 | careful |
| 12 | Less library-wide work per save (2.2) | 1 | careful |
| 13 | Waiting locks logged (2.12), the lock order checked in full | 2 | small, then to decide |
| 14 | The rest of the jobs into the scheduler, one at a time | 3, 4 | small each |
| 15 | The preview's wait (2.13) | 2 | small |

## Still to check

- The lock order in full (2.12).
- Every wait on the save path, step by step (`doSaveState`, the store's
  writes, the shell's).
- How long the library-wide work takes on the Pixel and the iPad (2.2), from
  the record once it's in.
- The shell's side, briefly: what the page asks of it on a timer (the watch,
  the update check), which the page–shell audit already covered.
- Windows and Linux: nothing found that differs, but nothing measured there.

## Decisions (kr37)

None yet.
