# Shared libraries (sync)

How several devices keep one library alike: the shared library and its
versions, a sync round, merging, joining, sending and receiving recordings,
Everything or Only what I choose, Receive updates only and Review changes,
leaving, the guards against losing a library, and sync.php on the droplet.
As of 2.8.011 (30 Nov 2026; sync.php 2.8.008). Google Drive as the place a
shared library is kept, and what goes wrong only there, is google-drive.md.
The words in brackets say where the full entry is: a file in docs/history/
and the version or date to search for; "as-of" is
docs/history/as-of-2026-11-30.md, which has what NOTES.md said about sync
until this file was written. The first plan and builds (1.3.000–1.3.013,
2–3 Oct 2026) are older than docs/history/: they're in the claude.ai
Project's doc `shared-library-sync.md`, not in this repository.

## What this touches

A change here can reach these; read the other file's part first.

- **Playback** (playback.md): sending and receiving wait while anything
  plays, by the switch that also holds converting and waveforms
  (`standardizeOnlyWhenIdle`, `sharedTransferHold`,
  `sharedWaitWhilePlaying`): any player, a silence and the
  2 s after (`playingLately`, 2.9.055). What waits here waits on the notice board
  (screens.md, "Redraws"). A track pressed while its recording is still
  in the shared library is fetched first, past every hold
  (`sharedEnsureAudioWithin`, `sharedFetchFile`'s now; ⏭ to one stops
  what plays: playback.md, `queueComing`).
  "Keep syncing with the screen off" is the silent loop under the phone's
  rules (`sharedAwakeCheck`), and a sync after a pause must leave the
  paused track on the lock screen.
- **History and Undo** (history-and-undo.md): what a sync brings in is an
  Undo step for 36 hours (`undoNoteReceived`, `undoFromShared`); History
  lists the shared library's versions and what each changed
  (`openSharedHistory`, `histChangeIndex`); Roll back and Bring back are
  built on the merge engine (`syncRestore`, `syncApplyDependencies`); what
  counts as a person's change (`SYNC_MEANING_TRACK_SKIP`) is one rule for
  both.
- **Google Drive** (google-drive.md): `driveFetch` answers the requests
  sync.php answers, so everything above `sharedFetch` is the same code for
  both, offerings too ("sync.php on the droplet"; an offering's row reads
  `cfg.partial`). What only Drive does
  (no lock: a save adds the next number; two saves of one version; an
  empty list; Free up space) is there.
- **Libraries** (libraries.md): only the open library syncs, with locks and
  keys of its own (`libScoped`); the others are peeked at ("The peek");
  another library's track is not fetched (libraries.md, "Playing's own library");
  joining from a library that has tracks offers a new library first; a folder library receives straight onto disk
  (`sharedReceiveOnDisk`) and finds recordings already in its folder
  (`sharedLinkKeptRecordings`); a copied library folder arrives joined
  (`askSharedDeviceCopy`); a full device. Copy to another library can give
  a joined library recordings and artwork it's waiting for, and
  `applyIncomingCopies` takes them off `sharedPending` (2.9.001); it
  copies no track whose recording isn't here (`copyMissingHere`, 2.9.081),
  which would name this device its sender (nor a drag in,
  `bringInRun`). A folder used
  in place that can't be reached has its tracks fetched from the shared
  library, once asked (`placeFetchFromShared`, 2.9.080).
- **Files** (import-and-files.md): a shared library holds only MP3 and M4A
  (`trackMatchesPolicy`, `shareCheckConvert`); what a file is travels with
  it (`SYNC_AUDIO_FIELDS`); a damaged recording is never sent
  (`audioLooksWrong`, whose first bytes are read as a stream in Chromium:
  platforms.md, "A slice of a blob read from IndexedDB"). Sync knows a recording by its revision and size
  (`sharedSameAudio`; one coming from an offering counts as the same:
  google-drive.md), so anything that rewrites a track's `fileSize`
  (Check library's size step) can make other devices download it again.
  Loudness travels in the document, waveforms beside it.
- **Backups** (backups.md): a shared library is a joined device's backup
  ("In sync", `sharedCoversLibrary`); restoring on a joined device
  (`rejoinSharedLibraryFresh`); the devices that keep backups travel in the
  document (`syncMergeKeepers`); a round that finds nothing new
  goes by the save's own hash of the library (`lastLibraryHash`), not the
  backup's fingerprint, which leaves out much a sync carries (2.9.005).
- **Screens** (screens.md): what a sync changes is redrawn through the gate
  (`redrawSoon`, `sharedRefreshSoon`); a round doesn't start while a dialog
  is open, and the questions a sync asks wait for the open dialog; the top
  bar's button (In sync, Not syncing, "2 new in the shared library", Sign
  in to Google). "Not syncing" (amber) is also a Drive library's folder
  gone, opening Settings, and a library gone back, asking again (2.9.070);
  Settings' status line is bold rust for any of these and for an error
  (`.sh-error`). Receive updates only shuts the rail's lock and dims the
  editing tabs (`readOnlyMark`).
- **The desktop app** (desktop-app.md): a recording is read where it lies
  to be sent (a `DiskBlob`) and received onto one file (`fs_write`
  appending, `fs_copy`); no whole recording passes through the page.
- **Testing** (testing.md): the background log (the device's, in Settings
  → About) is the first thing to ask for;
  each device's logs go to the shared library (`sharedSendLogs`, only that
  library's lines and the untagged ones) and into feedback reports.
- **sync.php and the droplet:** a change to sync.php sets its
  `SYNC_VERSION` and takes effect only when kr37 deploys it, so the page
  must work with the older one. A change to what's kept on the server
  changes privacy.html too (30 days of versions, 90 of logs).

## How it works now

### The shared library

- **Where it's kept:** on a server running `sync.php` (37player.com's
  droplet, for Centers) or in a folder of a Google Drive (`cfg.kind`
  "gdrive"). sync.php is one plain PHP file, no framework or database; a
  library is a folder under DATA_DIR (`/var/lib/37player/<library>/`):
  `meta.json`, `latest`, `state/000123.json.gz` (each version) with
  `state/000123.json` beside it (who saved it, what it changed),
  `audio/`, `artwork/`, `peaks/` (files named `<id>.<rev>`), `logs/`.
- **Joined by a code:** "<library> <passphrase>"; capitals, spaces and
  punctuation in the passphrase don't matter (`passphraseKey`), and the
  server keeps only its hash. Every request carries it (`X-Library`). A
  library on a server is made by whoever runs it (`php sync.php create`);
  37 Player can only join one there. On Drive, 37 Player makes it.
- **The document** (`sharedDocFromLibrary`): the tracks (sorted by ID, so
  two documents never differ by order alone), the tree of folders and
  playlists, the library's format settings (`policy`) and who keeps
  backups (`keepers`). This device's own fields stay off
  (`SYNC_LOCAL_TRACK_FIELDS`: waveforms, Standardize's notes), left out
  before each track is copied (`syncTrackForDoc`; copying the waveforms
  and deleting them after was most of the document's time, 2.8.014), and
  are stripped from what's received. A recording and its details travel as
  one field (`SYNC_AUDIO_FIELDS`: revision, sender, name, kind, size,
  length, loudness, tags), and so do the artwork and its flag
  (`SYNC_ART_FIELDS`).
- **Recordings, artwork and waveforms** are files of their own, named
  `<id>.<rev>` and never overwritten: a new recording is a new revision
  (`audioRev`, `artRev`), which begins with the time it was made in base
  36 (`revTime`). `audioFrom` names the device that has to send it. A
  waveform is a small file per recording; a flat stand-in
  (`isStandInPeaks`; the server's list names its own, `flatPeaks`) is
  never sent, and a device with only a stand-in asks the server first,
  else makes the waveform and sends it with `replace=1`, the one file ever
  replaced (`repairStandInPeaks`).
- **On each device:** the join is in the library's settings
  (`sharedConfig()`): where, this device's name, and its choices
  (`cfg.partial`, `cfg.receiveOnly`, `cfg.reviewMode`, `cfg.keepAwake`,
  `cfg.autoNew`, `cfg.installs`). The version this device last agreed
  with the shared library, and that document, is `sharedBase`
  (`sharedLoadBase`, `sharedSaveBase`); the files still to fetch,
  `sharedPending`; what's been seen as new, `sharedSeen`. All per library.

### A sync round

- **When:** 3 s after the library opens, 8 s after a change here
  (`SHARED_AFTER_CHANGE_MS`), every 3 minutes (`SHARED_SYNC_EVERY_MS`),
  1.5 s after the window comes back on screen or back online, and at Sync
  now (`runSharedSync` with `force`, which also clears the waits below).
  In the Android app, leaving the screen with a change no round has
  taken yet (`sharedChangeWaiting`; a round's own saves don't count)
  starts the round at once, under the busy notification
  (`sharedSendOnLeaving`; desktop-app.md, Busy off screen). [2.11.010]
  One window at a time: the lock `37player-sharedsync`, and a window that
  can't have it skips the round.
- **Not run:** in a window that has heard of a newer 37 Player in another
  (`newerVersionElsewhere`: it asks to be reloaded); on an install not
  confirmed as this device (`sharedDeviceUnconfirmed`); after the save
  brake; while Review changes or any dialog is open (`sharedSyncPutOff`:
  set up again 1.5 s after both are closed, by the notice board); with `?nosync` in the address (that
  session only).
- **What a round does** (`sharedSyncOnce`): notes the files still to come
  (`sharedRefreshPending`) and the tracks with no recording here
  (`sharedFindAbsentAudio`); on Drive, settles whose save counts
  (`sharedDriveSettleBase`); gets the newest version (`sharedGetState`);
  merges; stops if the brake holds; applies the result here
  (`sharedApplyDoc`); if it differs from the shared one, saves it as the
  next version (`sharedPostState`: a 409 means someone saved first, so
  their version becomes the base and the round goes again, up to five
  times); saves the new base; queues what to fetch
  (`sharedQueueAbsentAudio`); then receiving and sending carry on in the
  background (`sharedDownloadPending`, `sharedUploadInBackground`). If the
  library changes here while the shared one is on its way, the round
  starts over. The device's logs go up at most every half hour, a line of
  housekeeping (`sharedSendLogs`).
  "still running" goes into the background log every 10 minutes, another
  line, on every device, joined or not (`bgStillRunning`).
- **A round with no progress for 10 minutes is given up** (2.9.024; the
  timing audit's fix 11): `sharedRoundBegin` watches it every 15 s while
  it runs; progress is a step begun (`sharedRoundLive`, which names the
  step), any request to the shared library answered or a piece of one
  arriving, or a save done (`sharedRoundProgress`), counted in time awake.
  Given up, the log names the step and what was under way, the status is
  an error, the round's lock is let go and the next comes in 3 minutes.
  If what it waited on answers later, it stops at its next step, before
  any write of its own (`roundGivenUp`). Before, a round that never ended
  stopped syncing until a reload. A request of a receiving or sending pass
  counts as progress too, so a round stuck while files move isn't given
  up until they stop. [2.9 · 2.9.024]
- **A round that finds nothing new ends early** (2.9.005): a round that
  finishes notes what it left (`sharedRoundLeft`: the version, which is
  also the base's; the library's hash as the round merged it, or as
  `sharedApplyDoc` brought the result, so an edit saved while the round
  finishes goes in the next round; the choices that shape
  a merge, `sharedHowKey`).
  The next round, told "not modified" to that version, with the base still
  that version and the library and choices as they were
  (`sharedNothingChanged`), makes that one request and ends
  (`sharedEndEarly`): the status and "Last synced", the library counted as
  in the shared library again (`sharedSyncedFp`, for "In sync", as a full
  round with nothing new did), the "checked: nothing new" line (counted on
  one line, 2.9.008), the repair of a recording gone from this device
  (`sharedQueueAbsentAudio`, reading the base only if one is still to be
  listed), receiving, and sending only when wanted (below). What runs
  first runs whatever the answer
  (another window's fetches, the stored recordings, Drive's settling).
  Never early: Sync now, `useShared`, the brake held or its "put them
  back", no base (joining), Review changes mode (its own branch), and the
  round after any that didn't finish. So a change to the library has to be
  saved (`saveState`) to count: it's compared with the save's own hash
  (`sharedLibraryHashNow`: `lastLibraryHash`, made afresh while a save
  waits or fails).
- **The sending pass after a round that ends early** (2.9.010,
  `sharedSendWanted`): only when the library isn't counted as all in the
  shared library ("In sync"), the last pass failed or stopped, or an hour
  has passed since a pass last went through the shared library's list to
  the end (`SHARED_SEND_LOOK_MS`, `sharedSendLookedAt`). The hour is for
  what only that list shows: a file gone from the shared library (deleted
  by hand on Drive, the droplet restored from a backup) is sent again
  within it. A full round, so a start and Sync now, always sends.
- **Details first, recordings after:** the version is saved before its
  recordings are sent, so every device sees the change at once and fetches
  each file as soon as it's there. A device that wants a file not sent yet
  waits for it.
- **Nothing new costs almost nothing:** `sharedGetState` keeps the list it
  last received (`sharedStateCache`) and asks with `?have=N`; sync.php
  answers 304 with no body, and Drive's backend answers the same when the
  newest file listed is that version. A save still posts the whole list.
  Since 2.9.005 a round told so, with nothing changed here, ends there
  (above). [2.5 · 2.5.043]
- **Each save says who and what** for History: `X-Saved-By` and
  `X-Change` (`syncChangeSummary`: tracks, playlists and folders added,
  deleted and changed, with a name each). sync.php works out the ids that
  changed from the version before (`changed_ids`, the same rule as
  `syncChangedIds`) into the version's info file; on Drive the saving
  device writes `<version>.changes.json`. Only what a person changes
  counts: a track is compared without `SYNC_MEANING_TRACK_SKIP` (sender,
  loudness, length, tags, size, dates…), a folder or playlist without its
  order and marks (`syncMeaningTrack`, `syncMeaningNode`; sync.php's
  `meaning_track`). [2.5 · 2.5.015, 2.5.020]

### Merging

Three versions meet in the merge engine (the `SYNC-MERGE:BEGIN/END` block:
pure functions, tested in Node): the base (the shared library as this
device last agreed it), this device's library, and the shared library now.
Comparing each with the base says who changed what.

- Changed in one place only: taken, no question.
- A track changed in both: field by field (`syncMergeFields`), so a rename
  here and new artwork there both survive; the same field changed in both,
  the shared library's wins.
- A playlist's contents changed in both: both kept, the shared one under
  its name and this device's beside it as "Name (device)", marked ⚠
  (`needsAttention`); the status and the log name them. A name or a place
  changed in both: the shared one.
- Edited in one place, deleted in the other: the edit wins. A sibling
  merely moving isn't an edit, so it never revives a deletion. A track a
  playlist still uses is never deleted. A folder moved inside itself by two
  devices at once lands at the top.
- The format settings merge as one field (`syncMergePolicy`); who keeps
  backups, per device, the later time (`syncMergeKeepers`).
- No base (joining, rejoining): where both have a track with different
  recordings, which to keep is decided first (`sharedReconcileAudio`,
  under Joining).
- A device holding part merges with `syncMergePartial`; Receive updates
  only takes the shared document as it is.

### Joining

- **One dialog** (`openSharedJoinDialog`), from Settings → Shared library,
  the Install guide and New library: where it's kept (**I have a join
  code**, or **Google Drive**), then only what that needs. Every step
  before anything happens says **Next**; the one that acts says **Do it
  now**. Weighty choices are radio buttons (`askRadio`). The status bar
  says "Joining “name”…" while the first sync runs (`sharedJoiningNamed`).
  [1.x · 1.4.071, 1.4.075; 2.0-2.4 · 2.2.009]
- **From a library that has tracks** (`askJoinWhere`): having looked at the
  shared library with the code, it names and counts both, and offers **Make
  a new library on this device for “X”** (recommended) or **Join from “My
  library”**; then **Use the shared library here** / **Combine** / **Only
  what I choose** (on an empty device, Everything / Only what I choose),
  each with the sizes to download and send. Partial is chosen there, once.
  This step is the only one that mentions mobile data. A library that's
  only the starter prayer counts as empty (`libraryIsJustStarter`), and
  the starter is removed before the first sync, not sent (2.12.018); an
  empty shared library (`sharedDocEmpty`) is joined as new, everything
  here going up. The library takes the shared library's name
  (`libraryAdoptSharedName`, into its folder's marker too).
  [1.x · 1.4.012; 2.0-2.4 · 2.0.001]
- **Receive updates only, asked in the join** (2.12.018, 31 Oct's joining
  fixes): a box under the choices that take the shared library as it is
  (Use the shared library, Everything; on a device with nothing of its
  own, Only what I choose too), set before the first sync, so nothing of
  this device's goes up first.
- **A join code that only reads** (desktop/PLAN-sharing.md, step 6;
  droplet libraries): sync.php's first answer says so (`sharedGetState`'s
  `readOnly`), and the device gets Receive updates only, held on
  (`cfg.readCode`), with Everything or Only what I choose asked before
  anything downloads, into a library with nothing of its own
  (`readCodeNeedsEmpty`). It sends no change and no waveform (`sharedFetch`
  won't send a write with it), only its logs (`readCodeSendsLogs`). Made
  in Settings → Shared library → More, by a device that sends changes
  (`readCodeFill`, `readCodeMake`): shown with Copy, there and afterwards
  on every such device; one serves any number of devices; a new one stops
  the last. (kr37, 23 Dec 2026: "we've gone overboard on the limitations":
  until 2.12.021 it sent no logs, took the whole library, and was shown
  once.) [2.12 · 2.12.018, 2.12.021]
- **Matching on Combine:** tracks by name, album, artist and length;
  folders and playlists by name and place; playlists with the same tracks
  become one, otherwise this device's is kept as "Name (device)" ⚠. A
  matched track whose file is the very same (same size, same first and
  last 64 KB, read with `sharedServerHead`) keeps this device's recording
  under the shared ID (`sharedAdoptSameFiles`): nothing downloads.
  [2.0-2.4 · 2.2.025]
- **Two copies of one recording** (`sharedReconcileAudio`, with no base):
  (1) the same recording: take the shared revision, nothing moves; (2) the
  shared one never reached the server (`op=list`): this device's, sent;
  (3) the server's is damaged (wrong size, a .zip or a doubled WAV at its
  start): this device's; (4) both good and different: the newer revision,
  this device's older copy kept a day in Undo's trash; (5) this device's
  missing or damaged: the shared one. Each in the background log; if the server
  can't be listed, the shared one. [1.x · 1.4.190]
- **Other kinds converted first:** when this device's tracks will go up,
  any that aren't MP3 or M4A are offered for converting (`shareCheckConvert`),
  and the join waits, so each goes up once, converted. [2.5 · 2.5.060]
- **Which device this is:** the join lists the installs that are this
  device (`cfg.installs`; each install's ID is `installId`, in localStorage
  and the desktop app's device.json). A library opened by another install
  (a copied folder, a reinstall, another browser) doesn't sync until it's
  asked **Is this another device?** (`askSharedDeviceCopy`): another
  device, under a new name, or **This is still “X”**. Device names are how
  devices tell each other apart ("waiting for X", kept-both copies, logs).
  There's no way to rename a device later. [2.0-2.4 · 2.2.021]

### Sending

- **What goes** (`sharedUploadInBackground` → `sharedUploadFiles`): one
  window at a time, with separate locks for sending and receiving
  (`sharedFilesLock`), three files at once
  (`SHARED_UPLOADS_AT_ONCE`), only files named in the version agreed, so a
  tidy never deletes a file still on its way. Any device holding the very
  recording a version names sends it, whatever `audioFrom` says; a file
  already on the server isn't sent again. [1.x · 1.4.013; 2.0-2.4 · 13 Nov]
- **Big files** go in 16 MB pieces: to sync.php from 48 MB
  (`sharedSendInPieces`; `put_piece` adds a piece only when the part holds
  exactly the bytes before it, and answers how much it has, so a break
  carries on), to Drive by its resumable upload. A desktop recording is
  read from the disk a piece at a time as it goes, never held whole. The
  status bar names the file and how much has gone, and, at the end, how
  much is left to send in all ("12.34 GB to go.", `sharedBarToGo`: the
  recordings' sizes, each taken off when done with, the one going in
  pieces counting down; artwork left out). kr37, 5 Dec 2026, sending many
  GB of teachings. [1.x · 1.4.187; 2.0-2.4 · 2.2.010, 2.2.011, 2.4.001;
  2.9 · 2.9.003]
- **Not sent:** a file the server refused as too big (413) until Sync now;
  a file this device can't read, said once in the log, and the library
  isn't counted as all in the shared library meanwhile (2.2.017); a
  damaged recording, ever (`audioLooksWrong`); artwork marked here with
  nothing stored here, passed over each round, the set named once in the
  log (`sharedNoteArtNotHere`, 2.8.026: what's here, what versions the
  shared library has; Check library's step 7 reads them from the
  recordings, 2.8.027). Drive full waits half an
  hour (`sharedDriveFullAt`); sync.php's 507 says the server is out of
  space.
- **Sending gives way to receiving:** a small request (a sync, a download)
  given up while a file is being sent means the sending is in the way
  (`sharedNoteStarved`, from `fetchWithLimits`). The send under way stops
  (`netUploads`; pieces already there stay), and nothing more goes
  (`sharedWaitForSending`) until a receiving pass gets through without a
  request given up (`sharedSendYieldDone`), or for an hour at most
  (`SEND_YIELD_MAX_MS`, one timeout); the notice board carries the
  sending on (`sendingsTurn`). On a good connection nothing changes.
  [2.8 · 2.8.011; 2.9 · 2.9.055]
- **Leaving while sending:** switching library asks in words (Still
  sending audio: Cancel / Switch anyway, `leavingOnPurpose`), not with the
  browser's "Leave this page?"; closing the window asks too.
  [1.x · 1.4.087]

### Receiving

- **What's fetched** (`sharedDownloadPending` →
  `sharedDownloadPendingHere`, one window at a time): a recording or
  artwork here that isn't the revision the version names (`sharedSameAudio`:
  revision and size), and a track with no recording stored at all
  (`sharedFindAbsentAudio`; queued at once when joining, at Sync now and
  when What's on this device is applied, otherwise once absent two rounds
  running, since an import stores the recording a moment after the
  track; the stored recordings are looked at again just before, so one
  received during the round isn't listed again, 2.9.007). It sees the
  recordings' records, not their files: a recording moved out of a
  folder library's `music/` keeps its record and isn't noticed here. A press on a track with no recording here that isn't listed yet
  lists it and fetches it (`sharedTrackComing`), if the version last
  synced has the same recording. Bringing a version here
  (`sharedApplyDoc`) first takes off that list whatever has arrived since
  the round made it, or a recording received meanwhile counts as a
  different one and is fetched again (20 twice in a Choose, report
  2026-12-04-040740-93ce86). [2.0-2.4 · 2.2.018; 2.8 · 2.8.020, 2.8.021]
- **Recordings already here are used again:** a folder library first looks
  in its folder for each recording, by ID or by readable path, at exactly
  the size wanted, and links what it finds (`sharedLinkKeptRecordings`);
  artwork too. Each is looked for once: what wasn't there
  (`sharedDiskMisses`, by ID, revision and size) is looked for again only
  at Sync now or when the window comes back on screen
  (`sharedDiskLookAgain`). The log says why each one not found wasn't,
  once for the same ones (2.8.028). A recording
  still waiting that already has a file here is taken as "a new revision
  is coming" and is downloaded, never compared with the file here: after
  kr37's MacBook lost its per-track files in files/audio (29 Nov), about
  2,170 recordings it had were received again over days, while Library
  cleanup listed 3 waiting. Left as it is (kr37, 3 Dec 2026: "I don't want
  to build anything for just this one circumstance"); comparing the first
  and last 64 KB before downloading was the idea. [2.8 · 3 Dec, report
  2026-12-03-225111-7135f0]
- **How often** (2.8.028; the timing audit's fix 2, finding 2.2): a pass
  that ends with anything still on its way sets up the next, every 30 s
  for ten minutes after something lively (a file arrived, a new version,
  Sync now, a press, a Choose or Review, the start: `sharedReceiveBrisk`),
  then every 3 minutes (`sharedReceiveDelay`), when the sync round runs
  one too; the log says so once. Nothing a
  person asks for waits on this: a press, Get them now and a Choose fetch
  at once (2.8.019, 2.8.020; kr37, 1 Dec 2026: joining a big library
  anywhere and playing a playlist within a minute must stay as it is). A
  file that becomes available after ten quiet minutes comes up to 3
  minutes later than it would have: the sender sends a recording after
  the version naming it, so only asking finds it. [2.8 · 2.8.028]
- **In pieces** of 16 MB by Range requests (`sharedReceive`). In a browser
  each piece is a state record until the file is put together (on WebKit
  copied 32 MB at a time, platforms.md, 2.9.049) and checked
  (its length, and Safari's doubling unless the first piece already showed
  it, `doubledAlready`). In the desktop app's folder libraries each piece
  is appended to `receiving/<id>.<rev>.part` and the finished file copied
  into place on disk (`sharedReceivePlace`, `sharedReceiveOnDisk`): one
  piece in memory. A cut-off download carries on; pieces of files no
  longer wanted go (`sharedDropStalePieces`). [1.x · 1.4.067, 1.4.082;
  2.5 · 2.5.035]
- **A received file is typed by its content** (`typedAudioBlob`,
  `sniffAudioFormat`): sync.php sends everything as octet-stream, and
  Safari won't play an untyped file it doesn't recognise. [1.x · 1.4.082]
- **When storing fails:** a full device stops the pass and waits 2, 4, 8
  … 30 minutes (`sharedStoreBackoff`) or for Sync now; one file that can't
  be stored for another reason is skipped till next time, and three in a
  row stop the pass. A download that closed the page is noted before it
  starts, named at the next start, and not fetched again by that version
  until Sync now (`DOWNLOAD_CRASHED_KEY`), unless someone presses for it.
  A clean end (a reload, a page update, the desktop app's own Quit) takes
  the note away (`sharedDownloadMarkClear`). [1.x · 1.4.060, 1.4.066; 2.8 · 2.8.019;
  2.6-2.7 · 2.7.024]
- **While playing:** transfers wait between pieces (the "During playback"
  switch), but a track pressed is fetched first, one download per file
  (`sharedEnsureAudioWithin`); only the latest press counts (playback.md).
- **A pressed track first** (2.8.019): a track someone pressed for (Play,
  ⏭, Get them now: `sharedFetchFile`'s now, `sharedFetchUrgent`) doesn't
  wait between its pieces for any hold, and while it comes everything else
  waits as the "pressed" hold, for 10 minutes at most. kr37, 3 Dec 2026:
  background work gives way to playback, and playback to the operator's
  own press; a Center's devices are rarely catching up, so this matters
  mostly for a new device's first sync. [2.8 · 2.8.019]
- **Holds by name** (2.8.015): `sharedTransferHold` says why sending and
  receiving wait, before each file and each piece
  (`sharedWaitForTransfers`): "playing", "review", "choose" (What's on
  this device, from the moment its page opens, `chooseHolds`; kr37, 12
  Dec 2026: a way to step in when a file gives trouble; 2.9.056), then
  any hold set by name (`sharedHoldSet`, `sharedHoldClear`, `sharedHoldNow`), each with a
  time limit (one timeout, set with the hold), so a missed end can't stop
  the sync for good; it's logged when it starts and ends while files are
  moving, and when its limit runs out. Held, sending and receiving stop
  at that line and nothing of theirs runs: the notice board carries them
  on when the fact for the reason that holds comes true
  (`sharedWaitUntilFree`, `SHARED_HOLD_FACT`: `freeOfPlaying`,
  `noReview`, `noChoose`, `noHolds`; they looked again every 2 s before
  2.9.055). "picker": a file picker is open (`pickFiles`, `pickerHeld`;
  import-and-files.md), for 3 minutes at most (`PICKER_HOLD_MS`; kr37,
  2 Dec: "background processes of syncing should behave themselves"). The
  status bar and Settings say each in its own words (`SHARED_HOLD_WORDS`).
  "pressed": a track someone pressed for is being fetched (below).
  "feedback": a Send feedback report is going, for its 2 minutes at most
  (`FEEDBACK_LIMIT_MS`; testing.md, Send feedback; 2.8.030). A piece already
  under way finishes first. [2.8 · 2.8.015]

### Time limits

Every request to the shared library goes through `fetchWithLimits`: 30 s
until the answer starts for the small ones (`NET_SMALL_MS`), an upload 60 s
plus its time at 32 KB/s, and a download given up only after 60 s with
nothing more arriving (`NET_QUIET_MS`), never for its length. Given up, it
fails as a network failure does (Firefox too, 2.11.014), is tried again,
and the log says why.
Before 2.7.009 a silent server held the sync lock and sync simply stopped.
[2.6-2.7 · 2.7.009] The page's other requests have the same limits
through `fetchLimited` (`fetchWithLimits` with `outside`), logged in the
background log untagged (they name nothing in a library), and never make
sending give way: the checks for a newer
version, the converter's download and VERSION, the starter track, the
page's own file (Set up locally, Update now, the backup folder's copy) and
token.php's status. Send feedback and restore.php keep their own limits.
[2.9 · 2.9.021]

### Tracks that haven't arrived

- **Marked big and clear:** the name bold, the reason under it. "On its
  way" when the shared library has the file; "waiting for X to send it"
  when it doesn't (`sharedTrackMissing`, `sharedNotOnServer`); "it was to
  send this copy, but no longer has it" when X is this device
  (`sharedMissingNote`, `showAudioMissing`). The named sender, if it still
  has a good copy, takes a new revision from it and sends that. Playing
  says how many can't play yet, with Get them now. Library cleanup groups
  them (`renderMissingGroups`): missing with nothing on its way, waiting to
  download, waiting for each device. [1.x · 1.4.189; 2.5 · 2.5.033,
  2.5.053]
- **Here, with another version on its way** (2.9.002): a recording listed
  to fetch that's here all the same (the shared library has another
  revision or size, after a change on another device) isn't "not on this
  device". It's worked out from the stored files' names whenever the list
  is saved or read (`sharedPendingHere`, `sharedPendingHereRefresh`);
  `sharedTrackMissing` leaves it out, so it isn't bold, counted, filtered or
  warned of before a session, and its row says plainly "Playable here; the
  shared library's version is on its way" (`sharedNewerComing`,
  `hereNewerComing`). A press plays what's here at once: `sharedTrackComing`,
  `sharedEnsureAudio` and `sharedEnsureAudioWithin` look at the file itself
  (`sharedRecordingHere`) and don't fetch first, and the shared library's
  version comes in its turn (kr37, 5 Dec 2026: "make the notice more
  precise and less bold, so people don't think they can't play it";
  reports 2026-12-06-051449-97860f, -051533-253c0a). Before, playing waited
  for the download, from the Library's preview as long as it took. So a
  recording replaced on another device plays here as it was until the new
  one arrives: kr37's decision, 5 Dec 2026, "Temple first - play at once".
- **Deleting one still to come** on a device holding everything
  (`confirmDeleteNotArrived`) names the sender and offers **Only on this
  device** (the device switches to Only what I choose), **Delete
  everywhere** (from the sending device too), or Cancel. [2.5 · 2.5.041]

### Everything, or Only what I choose (partial sync)

- **What it means:** a LEFT JOIN with this device on the left. Everything
  on the device is also in the shared library; the shared library may hold
  more. Once up to date, the shared library has every file the device has,
  as with a device holding everything. Nothing on it is device-only.
- **The merge** (`syncMergePartial`): the device's part is what it agreed
  with the shared library (its base); all of it syncs both ways, new
  tracks in its playlists included. Its own numbering of folders and
  playlists is put into the shared library's first, so it never looks like
  a reorder. `sharedApplyDoc` frees the recordings and artwork of tracks
  that leave.
- **What's on this device** (`openSharedChoose`): the whole shared library
  as a tree with sizes; select to bring, clear to take off this device (the
  shared library keeps it). Albums open into their tracks; a track that
  comes with a selected playlist shows selected, "comes with a playlist".
  Apply (`sharedApplySelection`) runs the review's steps
  (`syncReviewRows`, `syncClassifyPartial`, `syncApplyDependencies`,
  `syncApplyReview`), so the engine is the same. Opened by a join (Only
  what I choose, `openSharedChoose({afterJoin: true})`), the button says
  **OK** while nothing has changed and just closes, the join's round having
  agreed what's here already; opened any other way, Apply waits for a
  change (kr37, 16 Dec 2026: rejoining with the same selection, there was
  no way to say OK). [2.9 · 2.9.072] What comes is placed by
  the shared library's order, after the nearest thing before it that's
  here (`syncApplyReview`'s `withNew`). Clearing something on a
  device holding everything switches it to partial, after asking. The
  tracks chosen whose recordings aren't here are listed to fetch in the
  same save, so they show as on their way at once. The log line says how
  long each part of the save took, and the parts of bringing it here
  (`sharedApplyDoc`'s parts). A Choose closes once its playlists are here,
  and the new tracks' waveforms come just after (`sharedPeaksLater`); an
  ordinary sync still fetches them in its round.
  A slow waveform answer is logged with the wait for the server and the
  answer's size (`sharedFetchPeaks`). [2.8 · 2.8.020, 2.8.022, 2.8.023]
- **New playlists from others** wait, marked New (bright green, beside the
  name); the top bar counts them and opens What's on this device, and
  looking clears the count (`sharedSeen`). With **New playlists from other
  devices come here by themselves** (`cfg.autoNew`), `sharedBringNewOnes`
  selects them before an ordinary round. [1.x · 1.4.062, 1.4.063]
- **Deleting asks** Remove from this device / Delete everywhere (kept in
  `cfg.deleteEverywhere` until a sync has carried it). Anything else that
  takes something off the device counts as removed from it. After Delete
  everywhere, tracks still used by playlists this device doesn't hold
  (`sharedPlaylistsElsewhereUsing`) ask: from those playlists too
  (`cfg.purgeFromPlaylists`), or kept for them (`partialKeptElsewhere`
  says which). [1.x · 1.4.185]
- **With Receive updates only** (2.12.021; agreed 31 Oct 2026 as "Mirror
  only what I choose", refused until then): the round asks
  `syncMergePartial` with the device's base on both sides, so its part
  comes as the shared library has it, nothing of its own goes in, and
  nothing is sent. What's on this device and "come by themselves" work as
  ever (`sharedApplySelection` saves nothing there).

### Receive updates only, and Review changes

- **Receive updates only** (`cfg.receiveOnly`): each round takes the shared
  document as it is and sends nothing (a waveform made here aside; with a
  join code that only reads, not even that, and the switch is held on). Nothing in it can be changed here
  (2.12.013, kr37; until then a change was made and put back at the next
  round): it says no at a followed
  offering's doors (`libraryReadOnlyWhy`, `readOnlyRefuses`;
  google-drive.md, "Following one") and in Settings' Library cleanup and
  File conversion (`RECEIVE_NO_SECTIONS`), with where the switch is
  (`receiveOnlyExplain`; past the PIN, `settingsFromPlaying`). Switched on
  from an editing tab, Playing comes when Settings closes
  (`refreshCurrentView`). A copy into it from another library here is
  refused too (`otherLibraryOnlyReceives`; libraries.md).
- **Review changes before syncing** (`cfg.reviewMode`; not with Receive
  updates only): a round only looks, and nothing changes here or there
  until Synchronize; recordings already agreed still travel. The top bar
  says "N shared changes". FreeFileSync-style rows, one per track, folder
  or playlist and one per folder's order: → send, ← take, ✕ skip (a
  skipped row keeps the old base and comes back); a row changed on both
  sides starts at "?", and Synchronize waits for it; new tracks a chosen
  playlist needs are locked ("Needed by …"); if either side changed
  meanwhile, the list is made again, keeping choices on unchanged rows
  (`syncReviewRows`, `syncDefaultChoice`, `syncApplyDependencies`,
  `syncApplyReview`). Automatic syncing waits while it's open. "Checking…"
  has Close at once and gives up after 90 s (`rvWithin`,
  `RV_LOAD_LIMIT_MS`). Review changes and What's on this device show
  their page at once, then wait up to 10 s for a sync round under way to
  end (`rvAfterRound`, `sharedRoundEnded`: the notice board's `noRound`,
  as History does). [1.x · 1.4.145; 2.8 · 2.8.032]
- Both switches, Keep syncing with the screen off and the server's
  version are under a closed **More** in Settings → Shared library
  (`sharedMoreOpen`). On this device (Everything / Only what I
  choose) stays as radio buttons. [1.x · 1.4.084]

### The peek: the other shared libraries on this device

Only the open library syncs; another shared or followed library said
nothing until opened (kr37, 19 Dec 2026: peek, "Then they know there's an
update, but still need to switch into the library"). A heavy line of
`housekeeping` (`peekOthers`, 2.12.015) looks at each one that's due: a
shared library hourly, by its newest version (sync.php's `changes`, whose
`kept` lists them; on Drive `driveLatest`'s one list), a followed
offering six-hourly as its own look (`offeringRead`), not one ended for
good. One read each, nothing changed there. What's newer than
this device has marks its header on Playing's rail (screens.md, "Several
libraries on the rail"). What it compares with is noted in the device's
list by the library itself while open (`peekNoteHere`, from
`sharedSaveBase`: `{kind, v}`, nothing secret); what it asks with is that
library's own settings, read from its storage once a session
(`peekAskRead`) and kept in memory only. Drive's `cfg.peek` keeps the
open library's `driveNeedsSignIn` and `driveLibraryGone` as they are, and
a peek's requests are outside its round. A sign-in run out or a refusal
is passed over quietly, logged once. Never while anything plays, never a
dialog.

### Leaving, and restoring on a joined device

- **Leaving** (`leaveSharedLibraryAsked`; not `leaveSharedLibrary`, which
  restores and rejoins use): says first how many of this device's tracks
  were never fully sent, and takes those promises back from the shared
  library (`sharedUnsentHere`, `sharedWithdrawUnsent`; offline, it leaves
  anyway), and how many never arrived here. Those are removed
  (`sharedLeaveCleanup`, `sharedTracksNotHere`), and the playlists that
  used them asked about: left empty, Remove them / Keep them, empty; some
  missing, Remove the missing tracks / Remove these playlists. Closing a
  question takes its default. The other devices let the withdrawn tracks
  go at their next round, unless a person there changed one; details they
  filled in by themselves don't keep it (`syncMerge`, 2.9.060).
  [2.0-2.4 · 2.2.027, 13 Nov; 2.9 · 2.9.060]
- **Restoring a whole backup** on a joined device would bring back, for
  everyone, what was deleted since it was made, so it offers **Get the
  current shared library** (`rejoinSharedLibraryFresh`), or leaves first.
  Joined to an empty shared library, the restore runs between leaving and
  joining again (`sharedKeepForRejoin`, `rejoinWith`). A backup records
  which shared library it's from (name and server, never the code).
  [1.x · 1.4.004, 1.4.012]

### The guards against losing a library

Built after report 2026-11-29-211719-bc7517 (desktop/PLAN-protections.md):
the droplet's disk filled, sync.php wrote `latest` empty, and kr37's Mac
took version 0 for a shared library someone had emptied. Its merge removed
2,790 of its 2,794 tracks.

- **A shared library that goes back is never merged** (`sharedGetState`):
  a version older than this device's base (`sharedBaseVersionKnown`) stops
  the round with nothing changed here or there ("went back from version N
  to M", `sharedFailWentBack`; on Drive, look in Drive's trash,
  `sharedFailWentBackDrive`). [2.8 · 2.8.002, 2.8.006]
- **Put this device's library up,** when the later versions are gone for
  good (`askSharedWentBack`, `sharedPutUp`): asked each time it's seen;
  this library goes up numbered after the version it had (`?next=`), so
  every device that had that one or an earlier one carries on. The dialog
  says to do it on the device that synced last. Not from a device holding
  part or only receiving. [2.8 · 2.8.008]
- **The brake on big removals** (`syncRemovals`, `syncRemovalIsBig`,
  `sharedBrakeCheck`): a round that would take more than 20 tracks from
  this device, or 5 or more that are a tenth of its tracks (playlists:
  more than 10, or 3 or more that are half), stops before anything is
  applied or sent and asks (`askSharedBrake`), naming the version that
  took them and the device that saved it: **Keep them, and put them back
  in the shared library** (`syncBaseWithout`: merged as if this device had
  never known them), **Remove them here too** (an Undo step), or Decide
  later (not syncing; "Not syncing" in the top bar). Never at joining, nor
  for what a person deletes here. Held in memory only. [2.8 · 2.8.005]
- **What a sync brings in is an Undo step** for 36 hours, a removed
  track's recording and artwork kept where they are (history-and-undo.md).
  Not on a device holding part or only receiving. [2.8 · 2.8.004]
- **sync.php checks its writes** (`write_whole`): a version counts only
  once `latest` names it; no version is written over; `latest()` falls
  back to the newest version kept; uploads leave 1 GB free
  (`RESERVE_BYTES`, else 507); PHP's warnings stay out of the answers.
  [2.8 · 2.8.002]
- **The save brake:** a device that saves 30 times in 2 minutes stops
  syncing (`sharedSaveTimes`, `sharedHalted`) until Sync now.
- **Old windows:** a window that hears of a newer 37 Player
  (BroadcastChannel `37player-version`) stops syncing and asks to be
  reloaded (NOTES.md, "Old windows"); only one with the library says it
  (2.11.015, libraries.md).
- Drive's own cases (two saves of one version, an empty list when
  joining): google-drive.md.

### "In sync": the shared library as this device's backup

When everything here, recordings included, is in the shared library, the
backup button reads **In sync** and nothing asks for a backup
(`sharedCoversLibrary`: the library's fingerprint after a round,
`sharedSyncedFp`, confirmed by `sharedNoteCovered` once the uploads finish;
meanwhile "Syncing…", `sharedAboutToCover`). The upload pass says in the
log why the library isn't counted yet, once each time the reason changes.
Until it's counted, every round sends, early ones too (2.9.010): the pass
is what counts it.
Not covered for 3 days (`noteSyncPending`, `SYNC_STUCK_AFTER_MS`): **Sync
isn't finishing** in red, and a dialog once a day (`openSyncStuckDialog`).
[1.x · 1.4.004, 1.4.092; 2.0-2.4 · 2.2.009]

### Phones and tablets: Keep syncing with the screen off

`cfg.keepAwake`, on touch screens only: while there's something to send or
receive and nothing plays, the silent loop keeps the page awake, with the
progress on the lock screen (`sharedAwakeCheck`). Playing comes first: it
stops the loop, and syncing carries on the moment playing stops (0.3 s
after, while the page is still awake). Whether the loop should start is
asked where the answer can change, with no clock (2.9.055): a round
ending, sending or receiving starting, playing stopping, the window
hidden or shown, the setting. It isn't on
the notice board: it never finishes waiting. The lock
screen's pause holds it off until the app is next on screen or plays,
as does the phone taking the sound (2.11.036). A track
paused part-way stays on the lock screen ("Paused · Receiving 2 of 5"),
shown paused (said again as the loop plays: 2.11.013); play resumes it.

### Messages and logs

- **What Settings and the top bar say** fits the cause (`sharedFailText`):
  this device full; no answer ("Couldn't reach the shared library"); the
  server's error; Google Drive full, naming the account; went back; held by
  the brake. A full device with files still to come from the shared library
  says that's probably 37 Player's own doing and offers What's on this
  device (`sharedStillToComeHere`, `storeFull`). [1.x · 1.4.064;
  2.5 · 2.5.044]
- **The background log** (`bgLog`, Settings → About; 2.9.052, kr37,
  11 Dec 2026): sync's lines are in the device's background log, with
  everything else that goes on behind playing, tagged with the library.
  Each file sent or received, each save, errors, and a line every 10
  minutes, so a gap shows when 37 Player stopped; quiet rounds share one
  line, counted, and so do failed rounds in a row with the same words
  (testing.md, "The logs"). A failed round is tried again at the usual 3
  minutes, no longer (kr37, 8 Dec 2026: a round already runs when the
  device is back online or on screen). [2.9 · 2.9.020] Kept through
  crashes; Copy all and Share… with a header (version, device, browser,
  storage, the shared library and its settings). The first thing to ask
  for. [1.x · 1.4.077; 2.9 · 2.9.052]
- **Logs in the shared library:** at most every half hour, a line of
  housekeeping (screens.md, "Redraws"), not
  in the first two minutes, and not where no round would run (a newer
  window syncing, a copy not yet named, whose logs would replace the
  original device's, syncing stopped), each device's playback and
  background logs replace its last copy there (`sharedSendLogs`; sync.php's
  `op=log`, kept 90 days; a "logs" folder on Drive), with only that
  library's lines and the untagged ones: a device's logs span its
  libraries, and a personal library's names don't belong in a Center's
  shared library (kr37, 11 Dec 2026). Send feedback lists them
  (`sharedOtherLogs`; a device's old sync log isn't listed once it has sent
  a background log). [1.x · 1.4.136]

### sync.php on the droplet

- **Requests** (`?op=`): `state` (GET, with `version=N` or `have=N`; POST
  with `base=N`, and `next=N` to put a library up), `list`, `file` (GET
  with Range; PUT whole, or a piece with `at` and `total`), `peaks`,
  `history`, `changes&since=N`, `log`, `logs`, `offerings`, `offering`,
  `readcode`, `board`.
  The page sends what an older
  sync.php would refuse only when the server's version says it can take
  it. Setup, the data folder and Apache's upload limit (`LimitRequestBody
  0` on both sites): SYNC-SETUP.md.
- **Command line,** as www-data (`create` and `newcode` refuse anyone
  else, so the web server can always write the library): `version`,
  `create`, `newcode`, `readcode <library> [off]`, `list` (the space the newest version needs, and all
  the library takes), and `cleanup [library] [days] [--versions N]
  [--dry-run] [--list]`: keeps every version of the last 30 days and at
  least the newest 300 (`KEEP_DAYS`, `KEEP_VERSIONS`), deletes the files no
  kept version uses and stale `.part` pieces, never a file less than an
  hour old. To free a big recording: delete its track in the app, then
  clean up with few enough days and versions. [1.x · 1.4.197]
- **Its version:** `SYNC_VERSION`, and the comment at the top, set to the
  app's version whenever sync.php changes, not otherwise. Settings → Shared
  library shows it; `php sync.php version` prints it.
- **Offerings** (2.12.016; TODO.md #15, step 4): a droplet library gives
  them as a Drive library does (google-drive.md, "Offerings": what one is,
  editions, Import and Follow). sync.php keeps each one's own file,
  `offerings/<id>.json`. `PUT op=offering` writes it (made, an edition,
  turned off: `dropletOfferingPut`), filling in each file's size from the
  disk and refusing one not there (409). `op=offerings` lists them for Settings (`dropletOfferings`).
  With no join code, `op=offering&lib&id` gives the file and
  `op=offeringfile` a file it lists, only while it's current; turned off
  or past its expiry (sync.php keeps the date, so nothing has to close
  one), only that it ended and when. Nothing else of the library is read
  so. The link is `d.<id>_<library>`, plus `_<the server's address>` in
  base64url when it isn't 37player.com's (`offeringToken`,
  `offeringDropletOf`). A taker needs no sign-in, key or shell change
  (`offeringReadDroplet`, `offeringKeyFetch`).
  `cleanup` keeps what a current offering lists. An older sync.php: making
  says so (`offerNeedsServer`).
- **A join code that only reads** (2.12.018): meta.json's `readHash`
  beside `hash`, at most one, and the code itself (`readCode`, 2.12.021),
  which `op=readcode` gives a device with the full code. With it every
  read but the logs is answered, saying `X-Read-Only: 1`; anything that
  writes but its device's own log (2.12.021; no new one past 200,
  `MAX_READ_LOGS`), the other logs and `readcode` are refused (403, "This
  join code only reads"). POST makes a new one; `&off=1` removes it.

### Meeting another device (the Wi-Fi share's step 1)

Built of desktop/PLAN-wifi-share.md so far: two devices of a library find
each other and connect directly; no file travels that way yet. Only with Settings → Shared library → More's switch on (`peerMeets`),
on sync.php 2.13.000 or newer, not on Drive. [2.13 · 2.13.000]

- **The noticeboard** (sync.php, `board/`): a round's first request names
  the device and when its next round is due (`sharedGetState`); the
  answer's headers say who else is in and whether a note waits
  (`peerHeard`). `op=board` checks in, leaves and takes notes
  (`peerBoard`, `peerTakeNotes`). Kept: a name, when heard, a hash of its
  network, never the address. In for 7 minutes, or until the switch
  goes off or the page closes (`peerLeaveOnClose`).
- **Connecting** (WebRTC, no STUN or TURN): `peerConnect`'s offer carries
  its looks (`peerLooks`: when it asks for the answer, after the other's
  round is due); the other answers just before a look still to
  come, never after the last (`peerOffered`). Both at once: the earlier
  name's stands.
- **On the channel:** `peerAsk`, with a request's limits (`netGivenUp`);
  one given up at a limit closes the connection (`peerReqWatch`, 2.13.006);
  answered one at a time (`peerServe`), not while playing where During
  playback holds transfers; closed when idle 3 minutes.
- **The panel** (`peerFill`, `peerTest`): who's in, Look now, Connect and
  test; its lines go to the background log as "meeting: …". Each
  device's way (`peerChromeOnAndroid`): platforms.md.

## Decisions, and why

- **Two-way, and any joined device can edit; no master and followers**
  (Oct 2026): IKRC's iPad already got small playlist tweaks, and those
  should travel back up. A device nobody should edit on uses Receive
  updates only. [the Project doc shared-library-sync.md; NOTES.md, "Tried
  and abandoned"]
- **Two people's reordering of one playlist isn't merged:** that's where
  automatic merges go wrong, so both are kept. [NOTES.md, "Tried and
  abandoned"]
- **Self-hosted plain PHP, joined by a code** (Oct 2026): exact conflict
  detection under a lock, no Google setup for a Center, easy to keep up.
  Centers on the droplet; individuals on their own Google Drive.
  [1.x · "Hosting"]
- **Partial sync is a LEFT JOIN** (kr37's design, 3 Oct 2026), written
  out "since this keeps being forgotten": "Partial" only ever means the
  device holds less, never that the shared library does. [as-of, "Partial
  sync"]
- **Library integrity over data use** (3 Oct 2026): sharing uses mobile
  data like any other connection (no Wi-Fi-only switch since 1.3.009). Only
  joining, the one big transfer, warns. [as-of, "Mobile data"]
- **Transfers wait while playing:** they made phones crackle. One switch
  for that, converting and waveforms; on phones and tablets it starts at
  "Only when not playing". [1.x · 1.4.025, 1.4.026]
- **A missing track must be big and clear** (3 Oct 2026), saying where
  it's coming from; and it names the sending device only when the shared
  library doesn't have the file (kr37, 16 Nov 2026: his new Mac was told
  another device still had to send a file that arrived moments later).
  [2.5 · 2.5.033]
- **A shared library is a joined device's backup** (1.4.004): a joined
  device gets no backup advice. [1.x · 1.4.004]
- **Files promised and never sent** (kr37, 13 Nov 2026): any device holding
  the very recording sends it, and a leaving device takes back its
  promises. A sender that vanished: under Agreed, not built. Only the
  named sender replaces a recording it no longer has with its own copy
  (`sharedDownloadPendingHere`; kr37, 9 Dec 2026: only the person really
  knows). [2.0-2.4 · 13 Nov, "Files promised and never sent"; 2.9 · 2.9.018]
- **Deleting a track still to come** (kr37, 17 Nov 2026): mostly a
  sender's library gone, so the recording may never come; the notes say
  so in his words. [2.5 · 2.5.041]
- **Leaving cleans up after itself** (kr37: tracks left that never
  arrived are a bug). [2.0-2.4 · 2.2.027]
- **Joining with plain files keeps this device's copies** (a USB stick's
  music isn't downloaded again), matched by their bytes. [2.0-2.4 · 2.2.025]
- **Two copies of one recording: kr37's five cases** (6 Nov 2026).
  Device clocks are trusted for "newer". [1.x · 1.4.189, 1.4.190]
- **Only what a person changes counts** (15 Nov 2026): a device filling in
  loudness, lengths and senders had made hundreds of tracks read as
  changed. The merge goes by it too: a track deleted on one side comes
  back only if a person changed it on the other (`syncTrackFieldsMeaning`);
  a device that had only tried to measure a track still on its way brought
  it back after its sender left. [2.5 · 2.5.020; 2.9 · 2.9.060]
- **A sync with nothing new downloads nothing** (kr37, 18 Nov 2026: about
  170 MB a day for a device left open). Sending only the changes wasn't
  worth its cost. Drive has no "latest" file on purpose: it can't make two
  writes one, so the listing is the truth. [2.5 · 2.5.043]
- **A round with nothing new ends after its one request** (kr37, 26 Nov
  2026; 2.9.005): "nothing changed here" is the save's hash of the whole
  library, not the backup's fingerprint (`sharedSyncedFp`), which leaves
  out what a sync carries. [2.9 · 2.9.005; desktop/AUDIT-timing.md, 2.3]
- **A shared library holds only what plays everywhere** (kr37, 20 Nov
  2026): the importing device converts, where the person knows the files.
  Receiving devices aren't asked: they can't tell what they can play,
  several converting one album would each send a new version, and they're
  often playback machines nobody watches. [2.5 · 2.5.060]
- **No whole file through the page** (11 and 16 Nov 2026: kr37's Mac mini
  froze sending a 2.7 GB WAV, his new Mac receiving a 51 MB recording):
  sending reads from the disk a piece at a time, and the desktop app
  receives onto one file. [2.0-2.4 · 2.2.010; 2.5 · 2.5.035]
- **The device's name is its identity in the library,** so a copied
  library must be told which device it is before it syncs.
  [2.0-2.4 · 2.2.021]
- **Delete everywhere from a device holding part** (kr37's answer, 6 Nov
  2026): it asks about playlists it doesn't hold that use the tracks;
  unreachable, they're kept for them. Playlists the tidy-up empties go
  everywhere too. [1.x · 1.4.185]
- **Joining's weighty choices are radio buttons, and Next until Do it
  now:** buttons that act at once could be taken for options.
  [1.x · 1.4.034, 1.4.075]
- **Protections** (kr37, 29 Nov 2026): "Most important is that we're
  learning from this and building in protections." Nothing goes in only to
  recover that one episode, and what applies to the droplet is looked at
  for Drive too. [desktop/PLAN-protections.md; 2.8 · 29 Nov]
- **The brake's line** (kr37, 29 Nov 2026): a sync that would remove more
  than 20 tracks, or a tenth of the library, stops and asks first, on the
  other devices; a deliberate tidy isn't told from a mistake (a fault
  would pass too), so each other device asks once. [2.8 · 2.8.005]
- **Putting a library up after it went back** (kr37, 30 Nov 2026).
  [2.8 · 2.8.008]
- **Receiving first** (kr37, 30 Nov 2026). [2.8 · 2.8.011]
- **sync.php's cleanup** checks every word: given a library's name, it had
  read the name as 0 days, and only file permissions stopped it.
  `create` and `newcode` run only as www-data, after three libraries made
  as kr37's own user couldn't be saved into (2.2.001). [1.x · 1.4.197]

## Agreed, not built

- **"Stop waiting"** for a sender that vanished (kr37, 13 Nov 2026):
  part of desktop/PLAN-sync-cleanup.md. [2.13 · 2.13.000,
  "Moved"]
- **Housekeeping's lines still to come** (the rest of what was talked
  through on 31 Oct 2026 is built): a daily Drive tidy by one device,
  other Drive libraries included, and the shares' clean-up. The backup
  keepers' note stays set off by a backup written (`noteBackupKept`).
  [2.13 · 2.13.000, "Moved"]
- **Each stored recording records the revision it is** (direction to
  explore; kr37, 20 Nov 2026). [2.13 · 2.13.000, "Moved"]
- **A shared library's storage filling up** on the droplet (kr37, 30 Oct
  2026): a quota and a warning; Drive's parts are built.
  [1.x · 30 Oct; 2.13 · 2.13.000, "Moved"]
- **Shared Library Management inside 37 Player** (kr37, 7 Nov 2026): what
  `sync.php list` and `cleanup` show and do, for the droplet and Drive,
  from the app. [2.0-2.4 · 7 Nov]
- **Droplet shares behind a switch in All settings,** Google Drive the one
  offered (desktop/PLAN-protections.md, "Later").
- **The Wi-Fi share** (no cloud copy): desktop/PLAN-wifi-share.md;
  steps 0 and 1 are built (above).
- Things to try on a device and older loose ends (a QR join code, new
  items highlighted): TODO.md.

## Tests

Run the ones for what you changed (tests/README.md: most need sync.php
served and a new library, `new-library.sh`).

- The merge engine, in Node after `extract-engine.py`: tests/engine
  (part-test, part2, rev-test, hist-test, keepers-test, brake-test,
  doc-test).
- Joining and two devices: share, e2e, fold, dup, emptyshared, reconcile,
  rejoin, copied, carry; readcode (a join code that only reads, and
  the joining fixes).
- Partial and review: part, choose, rev, rvopen.
- Tracks not arrived: miss, missdel, missreplace, plmiss.
- Leaving: leave, leaveunsent; engine/filled-test (a track deleted
  elsewhere isn't kept for its filled-in details).
- Transfers: presscoming, receivepace, pieces, piecesup, piecesdisk, dlcrash, dbl, netlimits, outlimits,
  sendyield, relink, switchsend, bigfile, pickerhold.
- A full device: full, fullowned.
- The guards: latestgone, wentback, brake, undosync, twowin; earlyend
  (a round with nothing new: one request, "not modified").
- Meeting another device: meet.
- What each version changed: changes, hist.
- The screen off: pausesync. Logs: logs, sharedlogs, failline.
- Google Drive (the fake Google): drive.
- The other libraries on the device: peek, receiveonly.
- Offerings from a droplet library: dropoffer, offerpart.
