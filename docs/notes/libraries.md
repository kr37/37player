# Where a library lives

Where a library is kept and how it's stored: the storage layer, several
libraries on one device, libraries kept as files (in Chrome and Edge, and
always in the desktop app), readable names, Use in place / Copy / Move,
copying between libraries, taking a library off the list, a full device
and storage that comes back empty. As of 2.8.011 (30 Nov 2026; shell
2.8.0). The words in brackets say where the full entry is: a file in
docs/history/ and the version or date to search for; "as-of" is
docs/history/as-of-2026-11-30.md, which has what NOTES.md said about
libraries until this file was written ("Where a library lives:
Architecture in brief"). The plans behind it are desktop/FILES-DESIGN.md
(the files backend, 5–7 Nov 2026) and desktop/PLAN-library-backups-sync.md
(each way of running, what survives what, 11–12 Nov 2026).

## What this touches

A change here can reach these; read the other file's part first.

- **Sync** (sync.md): only the open library syncs (the others are peeked
  at, one read each: "The peek"), with channels, locks and
  keys of its own (`libScoped`). A folder library receives straight onto
  its disk (`sharedReceiveOnDisk`) and looks in its folder for recordings
  it already has before downloading (`sharedLinkKeptRecordings`,
  `FolderLibraryStore.findRecording`). A copied library folder arrives
  joined, and asks whether it's another device (`installId`,
  `askSharedDeviceCopy`). Receiving stops on a full device
  (`sharedStoreBackoff`, `sharedStillToComeHere`). A recording being sent
  isn't moved meanwhile (`trackFileReaders`). Anything that rewrites a
  track's `fileSize` (Check library's size step) can make other devices
  download it again (`sharedSameAudio`). A copy into a joined library can
  fill in files it's waiting for, which `applyIncomingCopies` takes off
  its `sharedPending`; a track with no recording here isn't copied
  (`copyMissingHere`), since the other library would wait for it for
  ever; a track dragged in from another library ("Copying in from
  another library", below) is in `root` only once its recording is here,
  this device named to send it. A folder used in place that can't be
  reached puts its tracks on `sharedPending`, once asked
  (`placeFetchFromShared`).
- **Backups** (backups.md): a library kept as files is its own safe copy
  (`autoBackupActive`, `libraryNeedsBackup` false, `libraryProtected`
  true), with the "ordinary files" notice (`maybeFilesNotice`); a
  restore's Replace clears the library first (`idbClearAll`,
  `REPLACING_KEY`); deleting a library can delete its backup folder;
  Automatic restore remembers each library on the device.
- **Files** (import-and-files.md): a recording's readable name follows its
  details, so an edit that rewrites tags moves or rewrites its file
  (`rewriteFileTagsIfPossible`, `renameRecordings`, `noteSuperseded`); a
  file's extension comes from its content (`recordingExtFor`); a file in
  the converter's queue isn't moved (`canMove`); a track used in place is
  never re-tagged, and converting one keeps its original where it is; big
  files are `DiskBlob`s (`DISK_BLOB_MIN`, `BIG_FILE_BYTES`). Library
  cleanup's "Audio not in the library" and Check library's size step
  read every stored recording's record.
- **Playback** (playback.md): a track used in place whose drive is gone
  (`placeAwarePlay`, `watchPlaceDrive`, the `p37stuck` mark); a file a
  player holds is copied, not moved, when its name changes
  (`trackHeldByAPlayer`, which counts the track loaded ahead); switching
  library while something plays asks (`playingHere`). In the desktop app
  every recording plays from the shell's address. Playing can play from a
  library that isn't the active one (below, "Playing's own library"): what
  is queued, shown or in the player may carry another library's ID.
- **History and Undo** (history-and-undo.md): Undo moves a recording back
  to its old name; a deleted track's recording is kept aside 36 hours for
  Undo (`undoTrashPut`), longer than the files store's day
  (`FILES_GRACE_MS`); a copy into another library is one Undo step there,
  and tracks dragged in from one, with their entries, one step here.
- **The desktop app** (desktop-app.md): every file command (`fs_read`,
  `fs_write`, `fs_copy`, `fs_append_range`, `fs_find_libraries`,
  `fs_root_trash`, `fs_files_choose`, …), the roots a library or a folder used in place is
  known by, the `p37lib://` address, the slow route (`desktopNoteRoute`).
  A change to the shell's files.rs is a change here.
- **Screens** (screens.md): Edit Playlists' columns C and D can show
  another library, and `insertItemsAt` may put nothing in yet (below,
  "Copying in from another library"); Settings → Library and All libraries, the
  library's name in the top bar (`updateLibrarySwitch`), the In a folder
  button, the questions at a start (they wait their turn:
  `myModalTurn`); the page of a window standing aside for another
  (`oneWindowAsidePage`, below, One window at a time).
- **Playback** and **sync** again: a window asked to let go stays while
  anything plays (`oneWindowPlayingHere`); a window standing aside says no
  version (`versionAnnounceStart`).
- **Platforms** (platforms.md): which browsers can keep a folder
  (`showDirectoryPicker`: Chrome and Edge on a computer; Brave with its
  flag), Safari erasing a site's storage after 7 days unused, a full iPad
  handing the page empty storage.
- **The start** (screens.md, "Redraws"): the folders used in place (read
  ahead, then `tidyPlaces`) and the library's files tidied run from the
  start's list (`startJobsRun`, 2.9.046).

## How it works now

### Where a library can be kept

- **In the browser's storage** (IndexedDB): everywhere a page runs; the
  only choice on phones and tablets, in Safari and in Firefox.
- **In a folder the person chooses:** Chrome and Edge on a computer (Keep
  it in a folder…, or a new library's first question).
- **In the desktop app,** always in a folder of its own: there's no
  browser storage for libraries there (`STORAGE_KIND` is `"desktop"`).
- **In the browser's private file system (OPFS):** the files store run
  without a folder, chosen per device by localStorage `37player.storage`
  = `opfs`. Nothing in the app offers it; the tests use it (`STORE=opfs`).
- desktop/PLAN-library-backups-sync.md, section 2, has a row for each way
  of running, with where the library should live and what keeps it safe.

### The storage layer

- **Nothing outside it touches IndexedDB or the disk** (1.4.151). A
  library's storage is a *library store* with one small interface: `get`,
  `put`, `del` (one key or several, all or none), `keys` (optionally by
  prefix), `update` (read some records and write or delete in one step),
  `clear` / `pruneExcept` (keeping `STATE_KEPT_ON_CLEAR`: backup,
  converter, libraryInfo), `writeRootIfCurrent` (the library record, only
  if its revision is unchanged) and `close`. [as-of, "The storage layer"]
- **Two implementations:** `IdbLibraryStore` (reconnecting when the
  browser closed the connection; `settleTx` resolves only once a write is
  really done) and `FolderLibraryStore` (below). This window's library is
  `libStore`; another library's is `storageOpen(id)`; the device's
  libraries are `storageLibraryIds()` and `storageRemove(id)`.
- **The app's own rules stay above it,** in `idbPut`, `idbDelete` and the
  rest: revisions, backups to redo, a library that didn't load.
- **A quick save** (2.2.035): IndexedDB keeps the library's revision in a
  small record of its own (`rootRev`, written with `root` by
  `keepRootRev`); a folder's root.json starts with its revision, which
  `rootRevQuick` reads from the first 64 bytes. A save that changed one
  track takes about the write itself; one that changed nothing, a few
  milliseconds. The library's hash counts a waveform by a fingerprint made
  once per array (`peaksPrint`). [2.0-2.4 · 2.2.035]

### Several libraries on one device

- **Each library is its own database** (1.4.001): the first is
  `temple-sound-library` (ID `main`), the others
  `temple-sound-library~<id>`; in a folder library, its folder. The list
  is localStorage `37player.libraries` (names, sizes, the last one chosen,
  the IDs of ones deleted); each library also holds its own name (state
  record `libraryInfo`), so a lost list is rebuilt from
  `indexedDB.databases()` (`rediscoverLibraries`). Every browser's first
  library is `main`. [as-of, "Several libraries on one device"]
- **Switching reloads the page** into the other library (`switchLibrary`),
  so nothing in memory carries over. The page opens the library last
  chosen, the list's "last" (`pickLibrary`). Switching while something
  plays, while audio is being sent (1.4.087) or while a copy runs asks
  first, in words, and Switch anyway skips the browser's own "Leave this
  page?"
  (`leavingOnPurpose`). It saves first only a library that was read
  (`libraryWasRead`), and waits on that save 8 s at most, then asks
  (Cancel / Switch anyway). [1.x · 1.4.087; 2.0-2.4 · 2.0.002; 2.8 · 2.8.033]
- **Per library:** everything in its storage (the library, view
  settings, session, backup record, `sharedBase` and the rest), and the
  channels, locks and localStorage keys about its contents, through
  `libScoped()`, which adds `~<id>`. The first library keeps the old
  names, so an older window still agrees with a newer one.
- **Per device:** `DEVICE_SETTING_KEYS` (language, display, screen-off
  playback, the default device name, server addresses) in localStorage
  `37player.device`, laid over each library's settings on load. The
  converter stays in the first library's database (`mainStateGet`); in the
  desktop app the device's own records are in the webview's database
  `37player-device` (a cache, fetched again when missing). Device-wide
  channels: `37player-window`, and `37player-version` for windows from
  before 2.11.015 (`37player-convert` is a lock).
- **A new library** starts empty (the starter prayer is only for the
  first). New library → Join a shared library joins at once after the
  reload (sessionStorage `37player.pendingJoin`; Google Drive too,
  `runPendingLibraryJoin`) and takes the shared library's name. Joining
  from a library that already has tracks offers a new library first.
  [1.x · 1.4.027]

### Playing's own library

Playing can play from a library that isn't the active one (2.11.020; TODO
#14, desktop/PLAN-playing-libraries.md). Library and sync know only the
active library (`root`); Edit Playlists shows another only to copy from
it (below). [2.11 · 2.11.020]

- **A read-only copy.** What Playing has of another library is a copy of
  its library record (the tracks' details and waveforms, the folders and
  playlists), read once from that library's own store (`otherLibLoad`,
  `otherLibRead`: `storageOpen(id)`; which recordings are on this device
  comes from the store's keys), kept in `otherLibs` and never saved.
  Nothing writes another library: `idbPut` and `idbDelete` refuse its IDs.
- **An ID from another library carries its library:** `~<library>~<id>`
  (`otherId`, `otherIdParts`, `isOtherId`, `libOfId`), given to its tracks,
  folders, playlists and items as the copy is read. Copied tracks and
  playlists keep their IDs, so one ID can be in two libraries; with its
  library in front it names one thing. `findNode`, `findItemContext`,
  `findLibraryTrack`, `findAncestorFolderIds` and `breadcrumbFor` find
  such an ID in its library's copy (`treeOfId`, `otherLibOf`);
  `trackCantPlay` and By album's loudness (`albumLoudness`'s list) go by
  its own library. So `currentItemId`, `viewedPlaylistId`, the session,
  the address cache (`objectUrlCache`) and an MP3's turned-up copy need
  no second variable, and the active library's IDs go through the same
  code as before.
- **Its recordings and artwork** are read from its own store, one at a
  time (`idbGet` for audio and artwork, `audioRecordForPlay`,
  `otherStoreGet`); in the desktop app the shell serves them from that
  library's folder, and a track used in place from where it lies.
- **Never fetched.** Only the active library talks to its shared library
  (another's one read is the peek's: sync.md):
  `sharedTrackComing`, `sharedEnsureAudio`, `sharedEnsureAudioWithin`,
  `sharedEnsureArtwork`, `sharedTrackMissing`, `sharedNewerComing` and
  `sharedFetchTracksNow` answer nothing for another library's ID. Its
  track with no recording here is passed by when come to by a track's
  end, Next or Previous (`passByNotHere`; the log says so); pressed
  itself, nothing changes and a dialog names its library
  (`showAudioMissing`, `otherLibNotHereBody`). One that can't be played
  stops the playlist there, with no Convert or Library cleanup offered.
- **Few library records:** the active one, the one playing, the one
  looked at (the rail's open header, `railOpenLib`: screens.md, "Several
  libraries on the rail"; an offering taken opens the active one's,
  google-drive.md; a playlist shown), and the one Edit Playlists'
  column C shows or copies from (`editorLibC`, `bringIns`; with All
  libraries, each, while on that tab). A copy nothing
  points to (`otherLibsInUse`) is let go when another header opens, or
  when Playing is next drawn, after one drawing's grace (`otherLibsTidy`:
  no clock); the background log says when one is read and let
  go, under its own ID (`bgLogLib`).
- **A library that can't be read** (off the list; its folder or database
  not there, which the read never makes, `libraryStorageThere`; no answer
  within `OTHER_LIB_READ_MS`, 10 s, or `OTHER_LIB_START_MS`, 4 s, at a
  start) rejects, and nothing changes but its header on the rail. A
  library that isn't active can't change meanwhile (one window at a
  time), so its copy isn't read again.
- **The session** is kept with its library (the ID says it): a start reads
  that library's copy first (`restoreSession`); gone or unreadable,
  nothing is put back, the log says so, and the start goes on.
- **May a library be edited from here?** `libraryCanBeEdited`, asked of
  the library, decides Playing's Edit button: only the active one, and
  not a followed offering (google-drive.md, "Following one") or one this
  device only receives (`libraryReadOnlyWhy`; sync.md).
- **Not covered:** a file used in place by two libraries, taken by Move
  in the active one while the other library's track plays from it (the
  players are asked by the active library's IDs).

### One window at a time

kr37's decision of 19 Dec 2026 (his words: NOTES.md, "Standing
decisions"). Built in 2.11.015. The mitigations for
several windows went in 2.11.018 (kr37, 19 Dec): live updates of the library, library changes and device
settings and playing heard from other windows, each window's own
library, the logs' storage event, the unexpected end's 15 s wait (the
version announcement too, back in 2.11.019 for windows from before the
guard).
Kept, as cheap guards: a library write needs this window's copy current
(`idbWriteLibraryIfCurrent`), a log save merges what's stored
(`deviceLogMerge`), a database asked to close closes (`onversionchange`).
(desktop/PLAN-one-window.md.) [2.11 · 2.11.015, 2.11.018]

- **The start's first step** (`oneWindowFirst`, before anything of the
  library is read): the window takes the device's window lock (Web Locks,
  `ONE_WINDOW_LOCK`, for every library), which the browser lets go of when
  the window closes, crashes or reloads. One that can't have it asks
  (BroadcastChannel of the same name) and stands aside: a page of its own
  (`oneWindowAsidePage`, over everything, in the device's language and
  theme) says 37 Player is open in another tab or window, with **Use it
  here instead**, and the start waits until this window has it. Nothing of
  the library is read, and the other windows' channels are ignored
  meanwhile (`oneWindowRole`). A reload's own page, not quite gone, is
  waited for a moment in the lock's queue (`ONE_WINDOW_ASK_MS`), so a reload
  shows no page.
- **Use it here instead** (`oneWindowUseHere`) asks the window that has it
  to let go (`oneWindowRelease`). If anything plays there
  (`oneWindowPlayingHere`: any of its players, a silence, the wait between
  two items), or a copy into another library runs (`copyRunning`: it can't
  carry on later), it stays, and this page says why; nothing there is
  stopped (stability question 1). Otherwise it saves within a switch's wait
  (`oneWindowStandAside`; a save that doesn't finish, or a device that
  isn't saving, keeps it there too), reloads into the same page standing
  aside ("now open in another tab or window"), and the lock goes to the
  window that asked (it waits in the lock's queue for this, and only this,
  `ONE_WINDOW_RELEASE_MS` at most: `oneWindowLockWithin`). Sending and
  converting carry on there, as after a switch of library. No answer within
  `ONE_WINDOW_ANSWER_MS`: the other may be asleep in the background, so go
  and close it.
- **A window standing aside doesn't wait in the lock's queue** (2.11.016):
  the window that has 37 Player reloads now and then (Update now, a switch
  of library, a refresh), and a tab left standing aside, next in the queue,
  took the lock at that moment, leaving the person's own window aside. It
  looks for itself instead when it's shown again or given the focus, and at
  its button (`oneWindowLook`, `oneWindowTryTake`): a lock that's free by
  then is its, so it opens once the other has closed and you come back to
  it. Found taken, it waits for it a moment while asking
  (`oneWindowLockOrAnswer`): closing the tab in front shows the one beside
  it before the closing tab lets go (2.11.017); the other's "here" ends the
  wait at once; a window leaving (pagehide) no longer answers "here"
  (`oneWindowLeaving`, 2.11.018), so it waits for the lock rather than
  standing aside for a window that's going. A window that has just given
  37 Player away doesn't ask for it at its next start (2.11.017).
- **The library last used:** a window that takes over opens the list's
  "last", reloading into it if the other had switched library since this
  page chose (`oneWindowOpenLast`).
- **Safari before 15.4** (no Web Locks, no BroadcastChannel): the windows
  ask through localStorage (`oneWindowSay`, the storage event). The window
  that has it answers; with no answer the asking window takes it and says
  so (`oneWindowClaim`, the owner record); one that has it says "gone" as it
  closes. A window that was asleep and finds another took it stands aside
  once nothing plays there (`oneWindowOwnerLook`). platforms.md.
- **A tab opened by an offering's link** passes it to the window
  with the library (`oneWindowOfferPass`).
- **Not in the apps** (`IN_DESKTOP_APP`): the desktop, iOS and Android
  apps run one copy.
- **A window from before 2.11.015** takes no lock; the window that has the
  library still tells it it's older, and it stops syncing (NOTES.md, "Old
  windows"; sync.md). Only a window that has the library says its version
  (`versionAnnounceStart`). Taken out in 2.11.018, back in 2.11.019 for
  the windows open when the guard reaches main (kr37, 19 Dec 2026); to go
  once those are gone (TODO.md).
- **The start's watchdog** doesn't count time standing aside
  (`window.__37aside`; backups.md, "The saved copies").

### A library kept as files (`FolderLibraryStore`)

The same promises as IndexedDB, kept with files (1.4.152). Used for
Chrome and Edge folder libraries, the desktop app's, and OPFS in tests.
[as-of, "The files store"]

- **The folder:** `37 Player library.json` (`FOLDER_MARKER`: format,
  library ID, name, and while a copy is being made `copyToken`) and a
  README at the top; `music/` and `playlists/` (below); everything else in
  `37 Player's own files/` (`ownFiles`): `state/`, `audio/`, `artwork/`,
  one `<key>.json` per record. A library made before 1.4.174 keeps
  `state/`, `audio/` and `artwork/` at its top. Keys keep a–z 0–9 _ -;
  anything else, capitals included, is %XXXX (Windows and Mac folders
  ignore case).
- **A record's files** (blobs) stand in its .json as `{"$blob": name,
  type, size}`; a recording kept under a readable name is `{"$path": …}`;
  one used in place is `{$place: root, $at: path, …}` (below).
- **Every write gives a file a new name,** files first and the .json
  last, so an interruption leaves the record as it was. The replaced or
  deleted file waits a day on the waiting list, `orphans.json`
  (`FILES_GRACE_MS`), before it's removed: a browser can't read a file
  that changed after it was opened, and a track playing while its
  recording was replaced carries on. A readable recording replaced by a
  new version of the same track (its details written in again) goes about
  a minute later instead, once no player here holds it (`noteSuperseded`,
  `dropSuperseded`); a deleted track's still waits its day.
  [2.0-2.4 · 2.2.033]
- **The tidy** runs once from the start's list (screens.md, "Redraws")
  and every 6 hours while open
  (`FILES_TIDY_EVERY_MS`), a heavy line of housekeeping (`filesTidyAgain`,
  2.9.051: never while anything plays or is pressed): it removes what has waited its day and finds
  leftovers of an interrupted write. It reads every record without the
  library's lock and takes the lock only to weigh and remove; if anything
  in this window took the lock meanwhile (`lockedCalls`), nothing is
  removed that time (2.7.026: on the Surface, 2,791 tracks, the tidy held
  saves up for two minutes). **Only a window's own library tidies**
  (`opts.tidies`, 2.5.056): another library's store is a quick look. In
  the desktop app the same run removes `.p37part` and `.p37tmp-` files
  more than a day old (`desktopTidyLeftovers`, `fs_tidy_leftovers`).
  [2.6-2.7 · 2.7.026, 2.7.008; 2.5 · 2.5.032]
- **One writer at a time per library,** across windows (Web Locks,
  through `lockWait`: a wait of a minute is logged, testing.md); reads
  unlocked, since each .json is swapped in whole.
- **Files kept apart from records** (2.5.021): the store keeps each
  recording's file details in memory (`recordingList`, read once;
  `noteRecording` from its own writes, `rekey` and moves), so a save
  doesn't read every audio record. With one window nothing else writes
  them.
  [as-of, "Read once"]

### Readable names, and playlists/

- **Recordings are `music/<Artist>/<Album>/<NN> <Title>.<ext>`** (1.4.174,
  under `music/` since 1.4.179), named as the portable export names them
  (`recordingPathFor`, `recordingPathPart`: `Unknown Artist` / `Unknown
  Album`; what Windows and the Mac refuse becomes "-", device names get
  "_", parts kept to 80 characters); a clash gets " (2)". The extension
  comes from the file's first bytes when its name or type disagrees
  (`recordingExtFor`, 2.5.048). Only the window's own library gets names
  (`storageOpen` for `LIBRARY_ID`, and the move into a folder).
  [as-of, "Readable recording names"; 2.5 · 2.5.048]
- **The name follows the details:** `renameRecordings` runs 2.5 s after
  each save (`scheduleRecordingRenames`) and once after opening. A
  recording whose details changed is moved, so Undo moves it back. One a
  player holds, one in the converter's queue, and one being sent to the
  shared library is copied instead and the old file waits its day
  (`canMove`, `trackHeldByAPlayer`, `trackFileReaders`, 2.6.001). A change
  of capitals only is left alone. Emptied album and artist folders go too.
  [2.6-2.7 · 2.6.001]
- **Nothing in the folder that 37 Player didn't write is ever deleted:**
  a readable file goes on the waiting list before it's written, so an
  interrupted write is tidied, and nothing else is.
- **`playlists/`** (1.4.179): an .m3u8 for each playlist, in its folders,
  pointing into `../music/`, written as the portable export writes them
  (`buildPlaylistEntries`), tracks only. A courtesy for other players;
  37 Player never reads them. Kept in step after each change
  (`syncPlaylistFiles` → `FolderLibraryStore.keepFiles`, which rewrites
  only what changed and removes only files it wrote itself, remembered in
  `37 Player's own files/written.json`). The README is kept the same way.
- **Recordings misnamed before 2.5.048** (a WebM called .mp3) keep their
  names on disk; they play from an address that says their real type
  (`playbackTypeTail`). [2.5 · 2.5.048]

### Folder libraries in Chrome and Edge

- **Keep it in a folder…** (Settings → Library → Kept in;
  `moveLibraryToFolder`, 1.4.153): explains (where, about how much,
  automatic backups stop), the person picks a place
  (`showDirectoryPicker`, starting in Music), and 37 Player makes a folder
  named after the library there. A folder that's this library's, or empty
  and named like it, is used as it is; another empty folder asks "Use “X”"
  or "Make “Name” inside", the latter suggested when X looks like a holder
  (1.4.180). It writes the marker and README, copies audio and artwork,
  then the state records last, holding the sync, transfer, backup,
  standardize and incoming locks; checks every key arrived and the
  revision didn't move; marks the list entry `folder`, keeps the folder's
  handle in its own database `37player-folders`, and reloads. Then
  `offerRemoveBrowserCopy` offers to delete
  the browser's copy. A stopped or failed copy leaves the browser's
  library as it was; choosing the same place again carries on.
- **A folder that already holds a library is never written into**
  (2.2.019): only this library's own unfinished copy is carried on into,
  known by the marker's `copyToken` (also kept in the library's own
  storage, state record `folderCopy`) or by having no library record yet
  (`folderHasLibraryRecord`). Another library's folder is refused
  ("already holds a 37 Player library"), with **Open that library**.
  A sub-folder of another library's folder can't be noticed: a browser
  can't look upward from a chosen folder.
  [2.0-2.4 · 11 Nov, "The plan for where libraries live"]
- **A new library made in Settings** asks "Where should this library be
  kept?": **In a folder** chosen already, or **In this browser's
  storage** (2.2.022). `newLibraryFolderIn` applies the rules above, and
  `createLibrary(name, join, {parent})` writes the marker, README and the
  list entry's `folder` before the library first opens, so it starts
  there. [2.0-2.4 · 2.2.022]
- **Find a library folder…** (Settings → Library → All libraries;
  `openLibraryFolder`, `canOpenLibraryFolder`, 2.2.020): opens a library
  folder that's already there (Chrome's data cleared; a folder copied from
  another computer). Nothing in it is written by opening it. The library
  keeps the folder's ID (`libraryFolderDir` finds a folder by it), so when
  this browser already has that ID:

  | This browser's library with the same ID | What happens |
  |---|---|
  | none | added to the list |
  | kept in another folder | asks; **Use “X”** runs it from the new folder, the other stays |
  | in browser storage, still only the starter (`libraryJustStarterIn`) | the folder's library takes its place and name; the browser's copy is left alone |
  | in browser storage, with tracks or playlists | refused, nothing changed |

  A desktop app's folder opens too; its tracks used in place show as not
  connected. [desktop/PLAN-library-backups-sync.md, 5.2]
- **At a start** (`ensureLibraryFolder`, before anything is read): no
  permission → **Open it** (asks); folder gone or handle lost → **Find
  the folder…** (refusing a folder whose marker isn't this library's); or
  **Open another library**. An installed app keeps the permission; a tab
  may ask after a restart. The check has a time limit (`FOLDER_CHECK_MS`,
  5 s, before the start's 8 s watch): no answer → **Try again**, Find the
  folder…, Open another library; an answer while asked closes the question
  (kr37's Pixel, 4 Dec 2026). [2.8 · 2.8.033]
- **Backups:** a folder library is its own safe copy. The top button reads
  **In a folder** (its tooltip: back it up with the computer, or export a
  .37p; clicking still offers a manual backup).

### The desktop app's libraries

- **Every library is a folder** (1.4.193, 1.4.196; `libraryInDesktopFolder`,
  `desktopLibraryDir`: root `lib-<id>`), in the libraries' place, asked at
  the first start: **Where should your libraries live?** with
  `Music/PujaPlayer Libraries` suggested ("37 Player Libraries" to shell
  2.14.0, and still where only that is there). [1.x · 1.4.193, 1.4.195]
- **A library's folder follows its name:** at a start, before the library
  opens, the shell renames its folder (`fs_root_rename`; " (2)" when the
  name is taken). Not while it's open: Windows won't rename a folder whose
  files are in use. Renaming the library, and taking a shared library's
  name on joining, write the name into the marker too
  (`desktopMarkerName`). [2.0-2.4 · 2.0.002, 2.0.001]
- **Found again** (`desktopLibrariesAtStart`): with no list, or folders
  the shell doesn't know, the shell looks directly inside the libraries'
  place for folders with a marker (`fs_find_libraries`) and lists them.
  Elsewhere: Settings → Libraries → **Find a library folder…**
  (`fs_root_choose_library`; in the phone and tablet apps, which have no
  folder chooser, the place's library folders that are off the list, by
  name: `desktopFindInPlace`, 2.13.021; with none there it says where it
  looked). A folder without a marker (a backup from before 2.0; Android's
  copy to a new phone, platforms.md) isn't a library.
- **Copies of one library** in the place (2.2.041): of folders with the
  same ID the shell takes one that can be saved in, then the newest
  (`best_copy`), and the page asks **Copies of “…”**, with each folder's
  date and a read-only mark (`askWhichLibraryCopy`). [2.0-2.4 · 2.2.041]
- **A folder that can't be found** (a drive unplugged, a folder moved) is
  asked about before the library opens (`ensureDesktopFolder`), never
  made again empty. The only library's question offers **Start a new
  library** (`startNewLibraryInstead`, 2.14.010); the lost one stays
  listed. [1.x · 1.4.195]
- **The webview's storage wiped** (the wipe test, 2.0.004): a library's
  own small values in localStorage are kept in its folder too, as
  `37 Player's own files/local.json` (`libraryMirrorKeys`), and put back as
  it opens; the shell puts back the folders used in place that the
  library's own record names (`fs_places_restore`), before the library
  opens. [2.0-2.4 · 2.0.004]
- **Big files are read where they lie** (1.4.194): a file over
  `DISK_BLOB_MIN` (32 MB) is a `DiskBlob`, read from the shell in pieces
  only when read, and played from its address. Deliberately not a
  Blob (its `toString` throws, so a missed place fails loudly); where a
  real one is needed, `realBlob()` reads it 8 MB at a time.
  [1.x · 1.4.194; 2.0-2.4 · 2.2.010]
- **Writing:** a whole `DiskBlob` is copied by the shell (`fs_copy`), never
  through the page. Anything else over 8 MB goes in pieces into
  `<name>.p37part`, each saying the size it expects before it (`p37-at`,
  so a piece that comes twice is noticed), checked for the whole size, and
  renamed onto the file. New details written into a big MP3 or M4A are
  joined from stretches of the old file on disk (`fs_append_range`).
  [2.6-2.7 · 2.7.008; 2.5 · 2.5.035]
- **A save refused** (`isDeniedError`: a read-only folder, access denied)
  says 37 Player may not save in the library's folder, names it
  (`libraryFolderShown`) and suggests permission or another copy
  (`notSavingDeniedBody`), not a full device.
  [2.0-2.4 · 2.2.041]
- **No backup prompts:** `libraryIsFolder` is true for every desktop
  library. Settings → Library shows the folder (with Show), its count of
  recordings and of those used in place, and "None needed from
  37 Player" under Backups. [2.0-2.4 · 2.0.002]

### Use in place, Copy and Move (the desktop app)

- **Import / Export → Choose a folder…** (`desktopImportFolder`, 1.4.199)
  makes the folder a root on the shell's list (`in-<library>-<n>`) and
  asks how to take its recordings: **Use in place**, **Copy into the
  library**, **Move into the library**. A folder on another drive
  (`fs_root_info`'s `other_drive`) makes Copy the suggestion and says why.
  Its files are listed through the shell (`placeLookThrough`), then the usual
  import review. [1.x · 1.4.199]
- **Only that import is in place:** dropped files, files picked in a
  browser or by an older shell, and anything imported on Edit Playlists,
  are copied. [2.0-2.4 · 2.0.004]
- **Choose audio files…** in an app whose shell can (`desktopCanChooseFiles`,
  shell 2.11.0's `fs_files_choose`; `desktopImportFiles`) uses the app's
  own file dialog, by path: the nearest folder holding every file chosen
  goes on the shell's list as an `in-` root for the import (marked `files`
  on the page's list while it's there), and the question offers **Copy**
  or **Move** only (`askPlaceMode`'s `files`). Move takes only the files
  chosen (and those identical to the library's) to the Trash: no folder
  is taken (`placeTrashEmptied`) or looked through (`placeLeftInFolder`),
  and `placeIntoLibrary`'s `filesOnly` says so; Settings shows no Look for
  new files for such a folder, kept only while a recording that failed to
  copy points into it. Videos among them are offered for their sound and
  never moved, as from a folder. kr37, 18 Dec 2026: choosing files
  "implies that we're not interested in the folder structure"; no Use in
  place for files ("if we're adding complication, maybe best not to give
  that option": it would be a second kind of folder used in place);
  "dropping files is always just copy in - they could come from all
  manner of locations". [2.11 · 2.11.000]
- **Used in place, a recording is a reference:** this window's store
  (`keepsPlaces`) writes it as `{$place, $at}` in any record (audio, a kept
  original, Undo's trash); it's never orphaned, renamed or deleted, and
  its file is never re-tagged (`rewriteFileTagsIfPossible`): edits live in
  the records, and exports, .37p and the shared library's copy get them
  written into their own copies. Anything made from one (a split's piece,
  a conversion) is the library's own; converting one keeps its original
  as a reference (`showKeepOriginals` leaves it out). Deleting such a
  track only forgets it. Another library's store copies it instead.
- **Copy and Move** are the same import, then `placeIntoLibrary`, and
  only then the import's conversions (`finishPlaceImport` runs
  `convertAfterImport`, held for it), so the converter reads the
  library's own files, never the folder (2.9.076): each
  reference made the library's own file (the shell copies it into
  `music/`), read back at its size, and with Move the original taken away
  (below). One that fails stays in place; the folder is forgotten
  only when none is left. A conversion reading one of the folder's files
  is waited for before the folder is forgotten (`convertReadingId`, held
  until its result and kept original are stored; `converterFree` on the
  notice board), and before Move deletes that file; an original kept meanwhile, itself a
  reference into the folder, is copied too, before the folder is
  forgotten (2.9.075).
- **Move takes it all to the Trash** (2.10.000 with shell 2.10.0, kr37 17
  Dec 2026: "maybe everything should be Move to trash"; decided up
  front, `desktopCanTrashFiles`): each original
  once its copy is checked; the files the import found identical to one
  the library has (the review's "already in your library": the same size,
  then every byte, `sameFileBytes`), kept as `pendingPlaceImport.dupes` and
  taken where the library's copy is its own and still that size, or, where
  the library had it only as a reference into another folder used in place,
  once the track has taken this copy as its own, the reference dropped and
  the other folder's file left as it was (`placeTrashDupes`, 2.10.002); then the
  folders that leaves empty (`placeTrashEmptied`): the folder itself when
  nothing of the person's is left, else each topmost emptied folder
  (`placeEmptiedFolders`, `placeLeftover`; an empty folder of the
  person's keeps its parent). All
  through the shell's `fs_trash`, which takes a folder only when it holds
  nothing more (`only_empty`) and never deletes: where there's no Trash (a
  network drive) the file stays and is counted.
  A file stored as the library's own at once, with no reference to copy (an
  AIFF comes in as a WAV made from it), has its original taken afterwards
  (`placeNoteTaken`, `placeTrashTaken`, 2.10.004). The review says it
  before ("With Move, …", `reviewMoveTrash`); nothing is asked after; what
  went, how much space until the Trash is emptied, what stayed for want of
  a Trash, and whatever else is still in the folder (a kind of file it
  doesn't take, `placeLeftInFolder`; videos counted apart, since their
  sound is offered next, 2.10.007) join the import's summary
  (`placeTrashReport`, `importDoneAdd`).
  A library's own folder inside the folder chosen isn't looked in
  (`placeListFiles`). **An older shell** (no `trash_files`) deletes the
  originals and asks about the folders, as 2.9.079 did
  (`fs_remove_if_empty`, `offerRemoveEmptiedFolders`).
- **A folder used in place that can't be reached, in a shared library**
  (2.9.080): its tracks' recordings are in the shared library too. At the
  start, once `tidyPlaces` has found it unreachable, 37 Player asks once
  for each folder (`placeAskFetchGone`, `fetchAsked` in its `places`
  entry) whether to fetch the ones the shared library has in this version
  (`placeGoneFetchable`, how many and how big); a drive may just be
  unplugged, so Not now is never asked again, and Settings → Library's
  line for a folder not connected offers **Fetch from the shared
  library…** after. Fetched (`placeFetchFromShared`), they go on
  `sharedPending` and arrive as the library's own recordings in place of
  the references; the folder keeps its `seen` list, so if the drive comes
  back Look for new files doesn't bring them in twice.
- **The folders** are the library's state record `places` (root, its path,
  when added, and every file it gave the library and the track it became:
  `placeRemember`, `placeKnownPaths`). Settings → Library lists them
  (`renderPlaceFolders`): **Look for new files** (`placeLookForNew`),
  **Copy into the library**, **Move into the library**, and **Find this
  folder…** when it can't be reached. `tidyPlaces` (from the start's list,
  screens.md, "Redraws"; not while a folder's question is open, `placeChoosing`) forgets
  folders nothing points into. [2.0-2.4 · 2.0.003, 2.0.002]
- **A recording that can't be reached:** if its folder can't be reached,
  "On a drive that isn't connected"; if the folder can but the file is
  gone, "Its recording isn't in its folder" (`placeMarkMissing`), with how
  to put it right. Neither counts as missing audio
  (`tracksWithMissingAudio`). A drive unplugged while a track plays: the
  three players are watched (`watchPlaceDrive`), Play says so while it's
  gone and loads the file again once it's back (`placeAwarePlay`).
  [2.0-2.4 · 2.2.029, 2.0.003]
- **playlists/** reaches them with `../` from the library's folder, or the
  full path on another Windows drive (`placePathFrom`).

### Copy to another library

Import / Export → Copy to another library, shown with more than one
library (`openCopyToLibraryDialog`, `copyToLibrary`, 1.4.126): what to
copy as for Export, then the library. One this device only receives
takes nothing in and says so (`copyIntoReceiveOnlyRefused`; sync.md);
one with a PIN is asked for it first (`askOtherLibraryPin`, 2.11.022).

- **Version marks stay behind** (2.9.003, `COPY_DROP_TRACK_FIELDS`):
  `audioRev` and `artRev` are this library's shared library's own, and
  mean nothing to another's; copied unmarked, a track never replaced
  matches the other shared library's (unmarked, the same size) and isn't
  fetched again. Before, every track copied into a joined library that the
  shared library had was fetched once more (kr37: "version marks should be
  dropped during the copy"; report 2026-12-06-051533-253c0a).
- **Tracks keep their IDs:** one the other library already has is left as
  it is there, except that a recording or artwork it hasn't got yet (a
  shared library's details come before its files) is given this
  library's, when it's the same file: a recording by its size (the same
  track to the byte), or by its version mark where a size is unknown;
  artwork by its mark (`artRev`). The dialog counts them (`copyLibFilled`),
  and the entry names them at the other library's own marks. kr37, 5 Dec 2026
  (report 2026-12-06-042753-82e043: 204 tracks "already there" with their
  recordings still to come from Google Drive). A playlist with the same ID is brought up to date; playlists
  go into the same folder path by name; a different playlist of the same
  name gets "(library)" added. Nothing stays linked.
- **How:** the copying window writes only the new tracks' audio and
  artwork into the other library's store (`storageOpen`), noting first
  what it's about to write (`COPY_PARTIAL_KEY`), then adds an entry to its
  state record `incomingCopies` (with `filled`: the files given to tracks
  it had); it never writes the other library's library record or its list
  of files to fetch. The other library applies it with its own code
  (`applyIncomingCopies`) at its next start, under a lock (it's never open
  in another window: one window at a time); the files filled in come off its
  `sharedPending` where it waits for that revision, so they aren't
  downloaded. So Undo (one step), sync and backups treat
  it as anything added there.
- **Tracks with no recording here aren't copied** (2.9.081, TODO Next #7;
  kr37's MacBook, 11 Dec 2026, "sending 45 files", 39 never arriving):
  a track a shared library hasn't sent yet, or used in place from a folder
  that can't be reached (`copyMissingHere`), arrived with no recording and
  this device named as its sender, so the other library's shared library
  waited for it for ever. Asked first (`copyAskMissing`): with none in the
  copied playlists, Copy the others; otherwise, as radio buttons (kr37's
  three): a Stop named "Not copied: …" in each one's place (the
  suggestion), take them out, or leave out the playlists that use them,
  with their other tracks unless the whole library is copied
  (`copyPlacesWithout`); Cancel copies nothing. A track copied without the
  artwork it's marked with arrives unmarked (`noArt`). The summary says
  what was left out.
- **Interruptions** (1.4.129): while copying (`copyRunning`), closing or
  refreshing asks first, and switching lists the copy among what would
  stop. A stopped or failed copy deletes what it wrote; a page that died
  mid-copy is tidied by the other library (`cleanUpDeadCopy`, when nobody
  holds the lock `37player-copyinto~<id>`). [1.x · 1.4.126]

### Taking a library off the list

- **Another library's own PIN first** (2.11.022): Delete…, Remove from
  list… and Rename in All libraries ask for the PIN of the library they
  change, if it has one (`askOtherLibraryPin`; screens.md, "The frame").
- **A library Playing plays from or shows** (2.11.021): the question says
  first, in the colours of what's playing, that its playlist is playing
  and that removing it stops it (`libRemovePlaying`); `deleteLibrary`
  then has Playing and Edit Playlists let go of it first
  (`otherLibRelease`: what's queued or being copied from it ends, its
  copy and store are closed, the player lets go of its file).
- **A library in the browser's storage is deleted** (Settings → Library →
  All libraries → Delete…; `deleteLibrary`): its database goes; the first
  library's is emptied instead, as it holds the converter. The open
  library can't be deleted, and with one window at a time no other window
  has it open. Deleting can delete
  its backup folder too, but only 37 Player's files, and only while the
  folder still holds that library's backup. [1.x · 1.4.051]
- **A library kept in a folder is only forgotten** (2.4.003): **Remove
  from list…** (`libForget*`), saying that the folder and everything in it
  stay and that Find a library folder… brings it back. In the desktop app
  this holds for the first library too. A library taken off the list
  isn't put back by a later search of the place (the list's `deleted`).
  [2.0-2.4 · 2.4.003]
- **Remove and move its folder to the Trash…** (2.5.032, the desktop app
  with a shell that can: `canTrashLibraries`; Recycle Bin on Windows,
  `trashWord`): a second question (`trashLibraryAsked`) says what goes and
  how much would be lost, from the library's own records
  (`libraryTrashFacts`): all in its shared library or a backup is a calm
  line; not all sent, or an older backup, a red strip; neither, "This is
  the only copy of this library". The shell's `fs_root_trash` moves only a
  library's own folder holding its marker. Nothing is ever deleted
  outright. [2.5 · 2.5.032]
- **Where the app can't use the Trash** (the iPad and Android apps;
  `canShowLibraryFolders`; kr37, 24 Dec 2026): Remove from list… says so,
  with what to do in Files and **Show its folder** under that line
  (`fs_root_show`; the question stays open). 37 Player deletes nothing.
  [2.13 · 2.13.021]
- **A removed library's folder isn't made again:** `desktopLibraryDir`
  never makes a folder for a library that's off the list and isn't this
  window's. [2.5 · 2.5.032]

### A full device

- **A save that fails** (`saveState` → `noteSaveFailed`) shows **Device
  full: not saving** (or **Not saving**, naming the error) in red in the
  top bar, with a dialog the first time unless something plays; it's
  retried every 30 s and when the app comes back on screen; the first save
  that works clears it (`noteSaveWorked`). Nothing is lost while the
  window stays open. A failed audio or artwork write takes back the new
  revision. [1.x · 1.4.060]
- **Knowing it's full:** `isQuotaError` knows the usual wordings, and an
  aborted transaction with no reason (Safari on a full iPad: `settleTx`
  marks it `noReason`). `storage.estimate()` can't warn ahead: Safari
  reported a 32.4 GB quota on a full disk. [1.x · 1.4.060, 1.4.061]
- **The dialog stays until it's closed** (2.5.044): "Saving works again",
  or "Still not saving". With files from the shared library still to come
  (`sharedStillToComeHere`), it says the device is probably full of 37
  Player's own doing and offers **What's on this device…** beside freeing
  space; Settings says the same (`storeFull`). [2.5 · 2.5.044]
- **Exports and backups** try a save first, and ask before building a file
  on a full device (`exportScope`). Receiving waits 2, 4, 8 … 30 minutes
  (`sharedStoreBackoff`); one file that can't be stored for another reason
  is skipped, and three in a row stop the round (2.7.024).
  [1.x · 1.4.060; 2.6-2.7 · 2.7.024]

### Storage that comes back empty

- **An empty library with signs of earlier use is "not loaded"**
  (`storageLooksUsedBefore`, `libraryNotLoaded`, 1.4.065): the device's
  list says it had tracks or was shared; or, in WebKit only (1.4.181),
  storage is persistent around a database created just now (37 Player asks
  for persistence every time it opens, and a browser drops it only when it
  clears the site). One dialog that can't be dismissed: "Your library
  didn't load …" with **Try again** and **Start with an empty library
  anyway** (asks once more). Closed by anything else, it comes back
  within 1.5 s: a look that starts only once the flag is set
  (`libraryNotLoadedHold`, 2.9.036; before, it ran in every session).
  Meanwhile nothing is written (`idbPut`,
  `idbDelete`, `idbWriteLibraryIfCurrent` refuse), and there's no starter
  track, welcome or sync. A library meant to be new (New library, a
  pending join) is never warned about. [1.x · 1.4.060, "Storage that
  comes back empty"]
- **A replace cut off** (1.4.154): a Replace restore and "Get the current
  shared library" write a marker first (`REPLACING_KEY`, kept through the
  clear, `idbClearAll`); a start that finds it and no library record opens
  the library empty and says so (`interruptedReplace`). A new library's
  name record is written the moment it's made (`createLibrary`).
  [1.x · 1.4.060]
- **Storage that doesn't answer** for 8 seconds: "This device's storage
  isn't responding", naming the library, with Try again and, when there
  is one, Open another library (`chooseOtherLibrary`, `openLibraryInstead`,
  which makes it the list's "last", so a new start doesn't open the
  stuck one). [2.8 · 2.8.033]

### Messages

- **"Your library is ordinary files (this is good!)"** (`maybeFilesNotice`,
  2.2.022): once per library, a folder chosen in a browser that has
  tracks and isn't shared is told where it is and that there's no second
  copy. Not in the apps (`filesNoticeWanted`; kr37, 25 Dec 2026:
  "installed apps don't need to show the dialog"). [2.14 · 2.14.002]
- **Library cleanup's "Audio not in the library"** says the files are
  "stored with this library" (2.6.010), not "in this browser".

## Decisions, and why

- **One library, in one place, as ordinary files, wherever the device
  allows it; no second full copy on the same disk unless asked**
  (desktop/PLAN-library-backups-sync.md, section 1, 11 Nov 2026, built in
  2.2.019–2.2.027): a backup folder beside a 50 GB library is what filled
  the T470. Browser storage is for trying 37 Player out, and for devices
  that offer nothing else.
- **Leaving IndexedDB on computers** (4 Nov 2026, v2): one copy of each
  recording, not three (the originals, IndexedDB, the backup folder). The
  JavaScript keeps every decision; the storage layer came first, with no
  change in behaviour, then the files store, then the shell behind the
  same layer. Windows and Mac first; Linux needn't be first-class.
  [1.x · 4 Nov, "v2.0: Tauri 2 for storage"]
- **Folders in Chrome and Edge** (kr37's option C, 4 Nov 2026): the
  closest a browser gets to Move and manage, and down from three copies to
  two. [as-of, "Libraries in a folder the person chose"]
- **No continuous backups for a library kept as files** (kr37, v2): one
  stable, readable library, plus a .37p export. Never "you don't need a
  backup": "Your library is ordinary files (this is good!)" (kr37, 12 Nov
  2026: say that it's a good thing). [2.0-2.4 · 2.2.022]
- **Readable names are integral** (kr37, 5 Nov 2026: ideally the same week
  as leaving IndexedDB). `music/` at the top so the folder reads like a
  table of contents and matches the portable export, and `playlists/` as a
  courtesy for other players (kr37, 6 Nov 2026). [as-of, "Readable
  recording names"]
- **A new library in Chrome or Edge: a folder suggested, not forced**
  (kr37, 11 Nov 2026): a tab that isn't installed can't open a folder
  library after a restart until permission is given again, and someone
  hitting that needs a way through. [2.0-2.4 · 2.2.022]
- **A folder that holds another library is never written into**
  (2.2.019): before, the ID alone decided, and every browser's first
  library is `main`, so a new, empty first library pointed at an old
  library's folder wrote its empty records over that library's. On kr37's
  T470 only read-only files stopped it. [2.0-2.4 · 11 Nov, "The plan for
  where libraries live"]
- **Find a library folder… keeps refusing** a folder whose ID clashes with
  a browser library that has content (kr37, 12 Nov 2026: keep refusing;
  tested 3 Dec 2026 in Chrome with an incognito window's library: Keep it
  in a folder… offered "Open that library", which refused, nothing
  changed; Import → Folder brings such a library's tracks in). Giving the folder a new ID would break its being found
  by anything that knows the old one. [as-of, "Opening a library folder
  that's already there"; TODO.md, "For kr37"]
- **The desktop app: the place is the person's choice,**
  a folder in Music suggested (kr37, 5 Nov 2026).
  [1.x · 1.4.195]
- **No move from the webview's storage** (kr37, 6 Nov 2026): built in
  1.4.195, dropped in 1.4.196, since only kr37 had used the 1.4 desktop
  app and the 2.0 app's identifier starts with empty storage anyway.
  Libraries from a browser come over as a shared library or a .37p.
  [1.x · 1.4.195]
- **Why the desktop app, where Chrome or Edge would do** (kr37, 6 Nov
  2026): folders without permission prompts, fewer ways for volunteers to
  go wrong (wrong browser, private window, cleared profile), Macs without
  Chrome, and updates that arrive by themselves. [1.x · 4 Nov, "v2.0:
  Tauri 2 for storage"]
- **Use in place never touches the person's files** (kr37, 5 Nov 2026,
  his b): edits live in the library's records, said at the start of the
  import; to get them into files, export, or Copy or Move. The mode
  belongs to each import, not the library; anything 37 Player makes goes
  in the library's own folder; removable drives default to Copy. Use in
  place before rolling 2.0 out (kr37, 7 Nov 2026: "real ease of entry").
  [1.x · 4 Nov, "v2.0"; 1.x · 1.4.199]
- **Edit Playlists' imports stay questionless** (kr37, 7 Nov 2026): on
  Edit Playlists every obstacle to making a playlist is removed, so they
  copy. [2.0-2.4 · 2.0.004]
- **A drive unplugged mid-play:** watched and said, no more (kr37, 7 Nov
  2026: odd-ball, not worth much more for now). [2.0-2.4 · 2.0.003]
- **Taking a library off the list deletes nothing in a folder** (2.4.003),
  and the Trash is offered, never deletion outright (kr37, 16 Nov 2026),
  so a mistaken yes can be undone. The second question is stern in
  proportion to what would be lost. [2.0-2.4 · 2.4.003; 2.5 · 2.5.032]
- **No repair passes for old data here** (kr37's rule): the empty folders
  the removal bug made (2.5.056) are his to put in the Trash; recordings
  misnamed before 2.5.048 keep their names on disk. [2.5 · 2.5.032,
  2.5.048]
- **Housekeeping is fine:** removing the shell's leftover pieces of
  interrupted writes, with the tidy (kr37: general housekeeping).
  [2.6-2.7 · 2.7.008]
- **A replaced recording goes in a minute, not a day** (kr37, 12 Nov 2026:
  each rename of an album left a whole copy of it in the folder, and the
  T470 stays open for days). [2.0-2.4 · 2.2.033]
- **Copy to another library starts at "Choose a library…" every time**
  (kr37's design): it helps avoid sending to the wrong one. Wanted from
  wherever you are, through Import / Export, not a choose-and-copy screen.
  [1.x · 1.4.126]
- **Switching library asks in its own words** before the browser's
  "Leave this page?" can: Firefox, once that box was cancelled, ignored
  every reload in the tab. [1.x · 1.4.087]
- **The persistence sign only in WebKit** (kr37, 6 Nov 2026): Chrome lends
  an incognito window the persistence it gave the normal profile, so a
  fresh incognito window said "didn't load". [1.x · 1.4.060]

### Copying in from another library

Edit Playlists' columns C and D can show another library's read-only
copy (screens.md, "Edit Playlists"), its IDs carrying its library. What
leaves there for the active library is copied in (TODO #14 step 2; kr37,
19 Dec 2026). [2.11 · 2.11.026, 2.11.027]

- **Tracks:** every insert goes through `insertItemsAt`. A track of
  another library that the active one has (the same ID) is used, at
  once; any other goes to `bringInItems`, and nothing is inserted yet
  (false: nothing to save).
- **The recording first, then the track, then the entry** (`bringInRun`),
  as an import does: nothing is in `root`, or sent to a shared library,
  before its recording is in the active library's store (2.9.081 was a
  track sent on without one). Meanwhile rows marked "Copying…" hold its
  place (`bringIns`, `bringInRowsAt`, by the entry it was dropped
  before). Then tracks and entries go in with one save: one Undo step.
  One copy at a time, in the order dropped.
- **What comes:** the recording (one used in place there is copied, not
  pointed at: `bringInBlob`), the artwork, the track's details without
  what belongs to the other library's device or shared library
  (`trackForCopy`, `COPY_DROP_TRACK_FIELDS`); in a shared library this
  device is named to send it on (`audioFrom`), and a kind the settings
  convert is converted as after an import (`convertAfterImport`).
- **Whole playlists and folders** (2.11.027; kr37: "that can just be a
  button"): `bringInNode`, through the same `bringInRun`. A row of C dragged into
  column A (`bringDrag`, `wireBringDrag`, `addDrag`) lands where it's
  dropped (A's empty space: the end, `addColumnEndDrop`); "Copy into this library" (the row's ⋯ menu,
  `edOtherNodeMenu`, and D's button for the playlist shown) puts it
  into folders of the same names, as Copy to another library does
  (`placeIncoming`, `mergeIncomingNode`). A playlist already here by its
  ID is asked about: update it where it stands, or make a new one with
  IDs of its own (kr37, 19 Dec). Its row waits at column A's end
  (`bringInTreeRows`).
- **No recording on this device** (the copy's keys, or the store hands
  nothing over): asked first. Tracks: the others come. Playlists: Copy
  to another library's three answers (`copyAskMissing`,
  `copyPlacesWithout`).
- **Its end:** a read of the other library has `BRING_IN_READ_MS` (60 s);
  Stop on the operation bar (shown once a copy has taken 0.4 s) ends it
  at once, and what was written is taken out when the write under way
  settles; a failure says so in the app's own dialog (`alert()` would
  hold the page, and Playing). Either way nothing was added. What's
  being written is noted in `COPY_PARTIAL_KEY` (`bringInUnmark`), so a
  start after the page died takes the recordings out
  (`cleanUpDeadCopy`). Closing asks first (`closingWouldStop`).
- **A track here with no recording here** is given the other library's
  when it's the same file (`bringInFill`, 2.11.031), as Copy does.

## Agreed, not built

- **Use in place in Chrome and Edge** (kr37, 14 Nov 2026): offered only
  where the browser already remembers access for 37 Player (Chrome 122+'s
  persistent permission, found silently by `queryPermission()` on a folder
  it keeps); not remembered, not offered, with a line saying why and that
  the desktop app has it. A top-bar indicator if access is taken away
  later; never a prompt at Play. To check on real machines first.
  [2.5 · 14 Nov, "Use in place in Chrome and Edge"]
- **Each stored recording records what it is** (direction to explore, 20
  Nov 2026): the `audioRev` it was stored as, in the record beside it;
  then Check library's size step (out of the start since 2.8.013)
  compares each file with its own record. [2.5 · 20 Nov, "The 8-second
  size check"]
- Ideas not decided (two import modes; encouraging a backup in the
  desktop app) are in TODO.md.

## Tests

Run the ones for what you changed (tests/README.md). Any test runs on the
files store with `STORE=opfs`, and as the desktop app against a stand-in
shell with `STORE=desktop` (tests/fake-shell.js), except tests that open
IndexedDB themselves.

- The storage layer and the files store: filestore (the tidy, the lock),
  readnames (names, moves, nothing read when nothing moves), savefast,
  appendtwice, diskblob, bigfile, tagdisk, slowroute, sizecheck.
- Several libraries: libs (the library last used, across a reload and in
  a new window), switchplaying, switchsend, libdel, copylib,
  copymissing; playlib (Playing's own library: another library's copy,
  its IDs, playing from it, passed by, the session, let go; also with
  `STORE=opfs` and `STORE=desktop`); raillibs (the rail's headers, a
  library removed while it plays); libpin (another library's PIN asked
  before Delete, Rename and Copy into it); edlibs (another library in
  Edit Playlists' C and D, tracks copied in by dragging: slow, stopped,
  failed, no recording here) and edbring (whole playlists and folders:
  the menu, D's button, drags into A, already here, Stop), both also
  with `STORE=opfs` and `STORE=desktop`.
- One window at a time: onewindow (standing aside, Use it here instead
  while playing, during a copy and not, opening by itself, a reload, a
  window that doesn't answer, Safari before 15.4, the warn mode).
- Chrome and Edge folders: folderlib (moving in, refusing, opening, the
  four cases), setup.
- The desktop app's libraries: desktoplibs (the question, found again,
  the wipe test, copies, the first library forgotten), denied, libtrash,
  copied, relink.
- Use in place: inplace, stuckpause, movetrash (Move to the Trash),
  moveempty (an older shell's questions), placefetch (a folder gone, in a
  shared library).
- A full device and empty storage: full, fullowned, quota, notloaded,
  interrupted, dlcrash.
- The shell's own: files.rs's `cargo test` (`of_two_copies_the_one_that_can_be_saved_in`,
  `only_a_library_folder_may_go_to_the_trash`, `a_stretch_of_a_file_goes_on_the_end_of_another`).
- What a real device does (a full iPad, a read-only folder, a drive
  pulled out) has to be tried on it.

<!-- names not in the page: best_copy, of_two_copies_the_one_that_can_be_saved_in, only_a_library_folder_may_go_to_the_trash, a_stretch_of_a_file_goes_on_the_end_of_another -->
