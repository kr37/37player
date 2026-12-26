# Backups, restore and the first run

How a library is kept safe outside the place it lives: the backup folder,
backups by hand (.37p), who keeps backups, the backup button and its
prompts, restoring, a library record that can't be read, automatic
restore, the first run and the Install guide, and the saved copies of the
app (sw.js). As of 2.8.011 (30 Nov 2026). The words in brackets say where
the full entry is: a file in docs/history/ and the version or date to
search for; "as-of" is docs/history/as-of-2026-11-30.md, which has what
NOTES.md said about backups until this file was written. The plan behind
the present arrangement is desktop/PLAN-library-backups-sync.md (11–12 Nov
2026). Much of the backup folder and the recovery dialog was built before
the history begins: for those, the code's own comments are the record.

## What this touches

A change here can reach these; read the other file's part first.

- **Libraries** (libraries.md): a library kept as files is its own copy,
  so it makes no backups and is never asked for one (`libraryIsFolder`:
  `autoBackupActive` and `libraryNeedsBackup` false, `libraryProtected`
  true; the "ordinary files" notice, `maybeFilesNotice`, runs from
  `checkBackupState`). A Replace restore clears the library first
  (`idbClearAll`, `REPLACING_KEY`, `interruptedReplace`); the backup record
  survives that clear (`STATE_KEPT_ON_CLEAR`). Storage that comes back
  empty (`libraryNotLoaded`) blocks the welcome and automatic restore.
  Deleting a library can delete its backup folder
  (`deleteLibraryBackupFolder`); the Trash question reads the backup
  record's fingerprint (`libraryTrashFacts`).
- **Sync** (sync.md): a shared library is a joined device's backup ("In
  sync", `sharedCoversLibrary`, `sharedAboutToCover`; "Sync isn't
  finishing"); who keeps backups travels in the document
  (`root.backupKeepers`, `syncMergeKeepers`); restoring on a joined device
  (`rejoinSharedLibraryFresh`). The backup button also shows sync's held
  states (Drive sign-in, which device this is, the brake).
- **Files** (import-and-files.md): a backup is a native archive (the
  Native export's .37p, built by `exportScope`); restoring goes through the
  same native import (`offerNativeImport`), with its Keep this library's /
  Take the file's question. `sw.js` also keeps files shared to the app on
  Android (`takeShare`).
- **History and Undo** (history-and-undo.md): History… is in Settings →
  Backups for a library that isn't shared. A backup folder is a mirror,
  not a history.
- **The desktop app** (desktop-app.md): it makes no backups and asks for
  none; its pages update through the shell, not sw.js, but the same
  `signalAppUp` tells both that a page started, and `swReverted` is said
  for both.
- **Screens** (screens.md): the backup button in the top bar, Settings →
  Backups, the Install button, the glow, the setup guide's step boxes.
  The watchdog at the top of the page takes the dialogs' backdrop shown
  (`#modalBackdrop.show`) for a question open for the person (2.9.006):
  renamed, its minute would run on through every question again.
- **Libraries** (libraries.md, "One window at a time"): a window standing
  aside for another sets `window.__37aside`, and the watchdog doesn't count
  that time (2.11.015).
- **Platforms** (platforms.md): only Chromium can write to a folder
  (`showDirectoryPicker`); Safari's 7-day erasure; an iPhone's or iPad's
  Home Screen app has storage of its own; Brave's flag.
- **The droplet:** `restore.php` keeps its key beside sync.php's data
  (`restore.key`). What 37 Player keeps or sends anywhere is in
  `privacy.html`, which changes in the same commit. [1.x · 1.4.010,
  "The privacy page"]
- **The start** (screens.md, "Redraws"): the spare copy after a start
  (`spareAtStart`) runs from the start's list (2.9.046).

## How it works now

### The backup record

Each library has one record, `backup` in its `state` store (`backupInfo`,
`loadBackupInfo`, `saveBackupInfo`): the folder (`handle`, `folderName`),
the last backup (`lastBackupAt`, `lastFingerprint`), the last full manual
backup (`manualBase`), the first run's flags (`setupDone`, `headsUpPending`,
`glow` and `glowSince`, `trial`, `quickJob`), and this copy of 37 Player's identity
(`copyId`, made once; a copy is one browser at one address). It's kept
when a library is replaced, and lost with everything else when the
browser's storage is wiped.

What a backup has to capture is one fingerprint (`libraryFingerprint`):
every track's details, the playlist tree, and `storageRev`, which every
audio or artwork write bumps. Playing positions and display settings
aren't in it. It's made once for each change and kept (`libFpKept`,
2.8.031: the backup indicator asked for it up to five times at every
change in the sync's status), kept while the library as last saved
(`lastLibraryHash`), its arrays and `storageRev` are the same, and made
afresh while a save waits or fails. **A library needs a backup** (`libraryNeedsBackup`) when its
fingerprint differs from the last backup's, unless it's empty, only the
starter prayer (`libraryIsJustStarter`), kept as files, or all in its
shared library.

### Automatic backups: the backup folder

Chrome and Edge on a computer (`backupFolderSupported`), for a library in
the browser's storage. Settings → Backups → Choose folder…
(`chooseBackupFolder` → `pickBackupFolder`, which writes and deletes a test
file first). A folder that holds a backup already asks **Restore this
backup** or **Replace that backup**, unless it's this library's own (its
`ownerCopyId` is this library's `copyId`): that one is taken back unasked,
or, if it still holds tracks the library no longer has, after **Update
this backup folder?** (Update the folder / Restore this backup / Cancel;
2.9.030). Otherwise it's adopted (`adoptBackupFolder`), 37-player.html is
written at once, and a backup runs.

- **When:** 4 s after any change (`scheduleBackupCheck`,
  `BACKUP_DEBOUNCE_MS` → `checkBackupState` → `runFolderBackup`, under the
  lock `37player-backup`, per library). While converting swaps tracks in,
  at most every two minutes.
- **Or only when pressed** (2.9.030; kr62, 9 Dec 2026): Settings → Backups
  → When to back up, Automatically / Only when I press Back up now
  (`setBackupWhen`, `backupInfo.manualOnly`, `backupFolderManual`).
  `autoBackupActive` is then false, so `checkBackupState` never writes and
  the library counts as unprotected: the top-bar button turns red with
  changes (never "Resume backups"; permission is asked when pressed), the
  daily prompt reminds (without offering automatic backups), and either
  writes to the folder (`performUserBackup`). A pressed backup that meets
  another window's backup tries again itself. Back to Automatically
  catches up at once.
- **What it writes** (`runFolderBackupHere`): under "Library - do not
  touch" (`BACKUP_LIB_DIR`), `audio/` and `artwork/` named by track ID, then
  `meta.json` (the native archive's, `buildNativeMeta`, with
  `ownerCopyId`, `audioRevs`, the version and the time) only once the
  files it names are written, then the files no track uses any more are
  deleted. A file is written only when new or changed (by size and
  recording revision, `audioChangedSinceBackup`); tracks this window
  hasn't touched (`markBackupDirty`) are taken as there, with a full look
  every 30 minutes or after a failure. Beside it: `README.txt`
  (`buildBackupReadme`), `contents.csv` (every track, its playlists and its
  file, with a byte-order mark so spreadsheets read Tibetan or Greek:
  `buildBackupContentsCsv`), and 37-player.html (below).
- **In the background log** (2.9.014; the playback log until 2.9.052): a window's first run says it started
  and how it ended (files written, how long); a failure always; any run
  that wrote something or took over 5 s. One with nothing to do writes
  nothing (testing.md, "What the watches write into the logs").
- **A track still in the library keeps its file** even when this browser
  has lost the audio (`backupFileFor`): only a track leaving the library
  frees its file. The background log says how many were kept.
  [1.x · 1.4.150]
- **One folder, one copy of the app:** a folder whose `meta.json` names
  another copy (`ownerCopyId`) is never written over: the button says
  **Backup paused** (`foreignOwner`), and pressed it asks
  (`resolveForeignOwner`): another folder, Restore this backup, or Replace
  that backup. A restore takes the folder over only once it has finished
  (`pendingClaim`).
- **Permission:** checked at start (`refreshBackupPermission`, never a
  prompt); not granted, the button says **Resume backups**, and pressing
  it asks (`requestBackupPermission`, which needs the click). A failed
  backup says **Backup failed** with the error, and the next one looks at
  everything.
- **Stopping** (2.9.013; renamed 2.9.030): Settings → Backups → **Stop
  using this folder** (`stopBackupFolder`), offered while there's a folder
  and backups aren't held after a rebuilt library. It asks first, then
  forgets the folder, and Only when pressed with it, under the backup lock
  (a backup under way finishes first), and tells the library's other
  windows ("backup" on the sync channel). Nothing in the folder is
  touched. The library's backups are then by hand, as before a folder was
  chosen: Back up now asks for a folder or saves a file, and the daily
  prompt reminds. Choose folder… on the same folder takes it back, unasked
  (above). It was "Stop automatic backups" until kr62 took that to mean
  "still to the folder, but by hand" and her next backup went to Downloads
  (9 Dec 2026).
- **In the background log:** stopping, a change of When to back up, and
  taking back the library's own folder (2.9.030).
- **A backup by hand** (`downloadManualBackup`, 2.9.054; report
  2026-12-12-033148-6c5057) is in the background log too: "backup by hand:
  making a full backup of N tracks (size), <file name>", saved at once
  before the file is made (a big zip on an iPad takes minutes), then
  "handed to the browser to save", "failed: …" or "not made", with how long
  it took.
- A folder in an older layout (meta.json at the top, or `app/index.html`)
  is rewritten into this one and the old pieces removed.

### Who keeps backups

A device with working automatic backups, in a shared library and not only
receiving, notes the time in the shared library (`noteBackupKept`,
`root.backupKeepers`: device name → time), at most every 12 hours
(`KEEPER_NOTE_EVERY_MS`), since each note is a new version. Merged per
device, the later time winning (`syncMergeKeepers`). Shown on the In sync
button's tooltip, in Settings → Backups and Shared library, and before a
backup file on a phone ("Backed up by kr37's laptop, today", `keeperLines`).
[as-of, "Who keeps backups"]

### Backups by hand (.37p)

Everywhere else, and in Chrome or Edge before a folder is chosen (Back up
library asks: a folder, or one file now; `performUserBackup`).
`downloadManualBackup`:

- **Two kinds:** **full** (every recording and picture, and meta.json) and
  **changes** (meta.json, always the whole library and playlists, plus
  only what was added or changed since the last full one). So a restore
  needs two files. What the full one held is remembered by size and
  revision (`manualBase`), so a changes backup never reads the old file
  (`manualBackupPlan`, `buildManualBackupEntries`).
- **Which is suggested:** full, when the changes pass half a full backup,
  the full one is over 14 days old (`MANUAL_BASE_STALE_MS`), or the shared
  library holds everything here. Otherwise changes, but first **Do you
  still have your full backup?**, naming its file, at most once a week
  (`MANUAL_BASE_CONFIRM_MS`); no, or not sure, makes a full one.
  [1.x · 1.4.076, 1.4.078]
- **Names:** `lib-native-backup-full-<library>-<date-time>.37p` and
  `…-changes-<library>-<date-time>-since-<date-time>.37p`
  (`backupNamePart`). A .37p is a zip; downloaded as
  application/octet-stream so Safari doesn't unpack it. Everything that
  reads backups takes .37p and .zip (`isBackupZipName`). The installed app
  claims .37p (`manifest.webmanifest`), so opening one restores it
  (`openWithFiles`). [1.x · 1.4.092]
- **A phone or tablet in a shared library** is told it doesn't need a
  backup file, with the file's size and who keeps backups; **Make a backup
  file anyway** goes on. [1.x · 1.4.078]
- **iPad and iPhone:** the tip says it takes many minutes; once built,
  **Save to Files…** (`handOverFileOnIos`, a share from a fresh tap), or
  Download it instead. [1.x · 1.4.078]
- **A full device:** `exportScope` tries a save first and asks before
  building the file. [1.x · 1.4.060, "Exports and backups on a full
  device"]
- Anyone can back up, without the PIN: a backup never changes the library.

**Settings → Backups** (laid out in 2.9.031; kr37, 9 Dec 2026: "at
first I totally overlooked 'When to back up'"): History…, Back up now and
Run setup again in one row; a short explanation (`backupsIntro`: a
backup folder kept up to date as ordinary files, or without one a .37p
file from Back up now; Export makes .37p files too); **Status** in a box
(`.bk-status`: the folder and mode, the last backup, the last full one);
then numbered steps (`stepBox`, as in the Heads-up): **Where to back up**
(the folder, Choose folder…, Stop using this folder; where folders work),
**When to back up** (only with a folder; "When really follows where",
kr37, 9 Dec 2026), and **Automatic restore** in its own box, numbered on
(`renderAutoRestoreSetting(holder, n)`: its note, the switch labelled "Set
a cookie to enable this", the cookie's note); then **Check my backup
files** (.37p files) under its own heading. History's note is shown only
for a shared library. A library kept in a folder (`libraryIsFolder`) gets
instead `backupsFolderLibIntro` (the folder is the library; back it up with
the computer, or Back up now for a .37p), "Library folder:" in Status, no
Where or When, and "Last backup file:" only (`lastFileBackupAt`, set by
`downloadManualBackup` with `lastFileKind`; before 2.9.034 the last full
file's `manualBase.at` stands in), never a backup folder's time from
before the move, nor "No backup yet"; its Back up now
(`performUserBackup`) goes straight to a backup file, never offering a
backup folder (2.9.033).

**Check my backup files** (Settings → Backups; a folder too, on
computers, `checkBackupsFolderOk`). Choose backup files… opens, where the
browser has `showOpenFilePicker` (Chrome, Edge), in the backup folder, or
in Downloads without one, where backup files land; elsewhere the plain
picker, which the page can't point anywhere. It reads only each picked file's table of
contents and meta.json (`readBackupMetas`) and judges them
(`judgeBackupFiles`, `showBackupCheck`): the pair a restore would use is
kept; older fulls and changes can be deleted (the total shown); a changes
file without its full one is flagged; other libraries' files are left
alone (which library: `meta.backupOf.name`, else the file's name). Finding
the next changes backup's full one confirms it; missing, **Make the next
backup a full one** forgets it. A page can't delete files, so it only says
which. [1.x · 1.4.078]

### The backup button and the prompts

The button at the top (`updateBackupIndicator`) is hidden for an empty
library or only the starter prayer with no folder. Otherwise, the first
that fits:

| It says | When |
|---|---|
| Drive sign-in / held | a Drive library needing sign-in; a copied library not yet confirmed; the brake on big removals (sync.md); pressed, each opens its own question |
| **In a folder** | a library kept as files, not stuck syncing (pressed: Settings → Library, or Shared library) |
| **Backing up…** (with a count over 20 tracks) | a folder backup running |
| **Backup paused** | after a rebuild without a restore (below), or a folder another copy owns |
| **Backup failed** | the last folder backup failed, with permission |
| **Resume backups** | a folder without permission this session |
| **Sync isn't finishing** | joined, no folder, not covered for 3 days |
| **In sync** | joined, no folder, everything here in the shared library |
| Sending | joined and about to be covered |
| **Back up library** | changes not backed up |
| **✓ Backed up** | otherwise |

- **Red at once** (`urgent`) for anything not backed up, unless a quick
  job or a trial (`quickJobActive`): then amber. [1.x · 1.4.092]
- **Protected** (`libraryProtected`): kept as files, automatic backups
  working, or joined and not stuck. A protected library is never asked.
- **Sync not finishing** (`noteSyncPending`, `syncStuck`): the time a
  joined library first wasn't covered is kept in localStorage; after 3
  days (`SYNC_STUCK_AFTER_MS`), red, and `openSyncStuckDialog`. What
  changes on the button with time alone (this, and a trial's quiet days
  ending) is looked at hourly, a line of housekeeping (2.9.051; every
  minute before; kr37, 10 and 11 Dec); everything else that changes the
  button calls `updateBackupIndicator` itself.
- **Once a day** (`maybeDailyPrompt`, the first time that day Edit
  Playlists or Library opens, not in a quick job or before setup is done):
  the stuck-sync dialog; or **Time for a backup** when not protected,
  changes aren't backed up and the last backup is over a day old
  (`DAILY_BACKUP_AFTER_MS`): Back up now, automatic backups (Chrome,
  Edge), Join a shared library, Not today. Nothing asks on leaving those
  screens.

### Restoring

- **Ways in:** Import / Export → Restore backup from folder (a backup
  folder, or a folder of .37p files); any .37p or .zip picked in Import or
  opened with the app; choosing a folder that holds a backup; the
  recovery dialog; automatic restore.
- **From backup files** (`restoreFromBackupZips`): of the files given,
  the full backup whose own latest changes file is newest, with that
  changes file. A changes file alone says which full one it needs. Newer
  changes whose full backup isn't there are named, and the older pair is
  offered.
- **From a folder** (`restoreFromBackupHandle`): meta.json and the files
  beside it, either layout.
- **Against the library here** (`checkRestoreAgainstLibrary`): the same
  content says it's up to date (and a folder can still be taken over);
  otherwise the choice below comes straight away.
- **Restore exactly** (Replace: everything here goes first, Undo's steps
  and kept files with it, nothing is merged) or **Merge into the current
  library** (`offerNativeImportNow`). Only Restore exactly then asks, of
  a backup older than the library, **Revert to this backup?**, or of one
  that differs, Restore anyway (`restoreReplaceOk`); an empty library,
  the starter prayer, or a backup of part, restores straight away. Asked
  before the choice, declining it hid Merge (kr37, 18 Dec 2026). [2.11.007]
  Merging asks about tracks whose details or recording differ: **Keep this
  library's** (suggested) or **Take the file's**. [1.x · 1.4.187]
- **On a joined device** a whole restore offers **Get the current shared
  library** first, or leaves; joined to an empty shared library, it
  restores between leaving and joining again (sync.md). [1.x · 1.4.004,
  1.4.012]
- **After a restore,** recordings stored here that the backup didn't know
  (added after it) can come back as tracks (`offerOrphanRebuild`).

### A library record that can't be read

- **The spare:** the library record is copied to `rootSpare` a few
  minutes behind the real one (`scheduleSpareLibrary`, `SPARE_EVERY_MS`, 3
  minutes). A record that can't be read at a start is replaced by the
  spare, and a notice says from when (`showSpareRecoveryNotice`).
- **Neither readable** (`libraryUnreadable`): the recovery dialog
  (`openLibraryRecovery`) says how many recordings are still stored and
  offers: restore from the backup folder (named, with its date); pick a
  backup; **Rebuild from the recordings** (`rebuildFromStoredAudio`: each
  stored recording becomes a track again under its own ID, details from
  its tags, so playlists in a backup restored later still find it); or,
  with none stored, start empty.
- **Backups paused after a rebuild** (`heldAfterRecovery`): the backup
  folder may still hold the playlists, so it isn't written over until the
  person says (`resolveHeldBackup`: restore it, or resume and replace it).

### Automatic restore

Opt-in, Settings → Backups, on the website only
(`renderAutoRestoreSetting`, shown where `restore.php?op=status` answers).
When on, each library sends what would bring it back
(`autoRestoreEntry`: its name, the browser, its shared library's code,
server and device name or its Drive folder, and its backups: a folder's
name only, or the last file's name, with the date) whenever that changes
(`autoRestoreSoon`, from `updateBackupIndicator`).

- **restore.php** seals it (sodium secretbox, or AES-GCM) with a key only
  the server has (`restore.key` in sync.php's data folder, 0600, made on
  first use) and keeps it in one cookie, `p37restore`: HttpOnly,
  SameSite=Strict, Path restore.php, 400 days, same origin only; an entry
  at most 1500 bytes, the cookie under 3800, the oldest dropped first.
  Nothing is stored on the server. A new key forgets every device's
  details.
- **At a start with an empty library and setup not done**
  (`offerAutoRestore`): the entries whose database isn't still here,
  **Bring it back** / **Start fresh** (not asked again in that library).
  A droplet library joins again in one tap; a Drive library asks to sign
  in; backups say where they were and open the picker
  (`restoreFromEntry`). Other lost libraries go on the list with
  `pendingRestore`, brought back when opened
  (`restorePendingForThisLibrary`).
- Deleting a library removes its entry; turning the switch off clears the
  cookie. [1.x · 1.4.093]

### The first run and the Install guide

- **Language first** (`openSetupWizard`), once per device. Then
  `setupWelcomeStep`:
  - **The desktop app** asks only whether to join a shared library
    (`setupShareStep`): it's installed already.
  - **A browser:** **Try it out** or **Install** (Install highlighted).
    The home page offers the same (`#try`, `#setup`: `SETUP_HASH`, read
    once and taken out of the address). A first visit by an offering's
    link counts as `#try`, and the offering's card follows (2.11.038;
    google-drive.md, "Offerings"). An installed app goes straight to
    the guide. Closing it asks again at the next start.
- **First run's end** (`firstRunDone`): the glow on ▶, Import / Export and
  the display button (on ☰ and their rows in its menu, since 2.9.063) until
  each is clicked, and for 24 hours at most
  (`applyFirstGlow`, `glowSince`), only for a device's first
  library; Even out loudness starts By album unless the library is shared
  (playback.md). [1.x · 1.4.092; 2.0-2.4 · 2.2.029]
- **Try it out** (`startTrial`): quiet for two days or until the fifth
  import (`trialQuiet`, `TRIAL_MS`, `TRIAL_IMPORTS`; amber button, no daily
  prompt, no Heads-up). On a computer in Safari, Firefox or Brave without
  folders, one suggestion first: Chrome or Edge (copy the address with
  `#try`, or the offering's own link where the tab was opened with one,
  so the offering opens there too); a Mac Safari tab is "for testing
  only". The fifth import
  (`trialCountImport`) or a start after two days (`setupOnStart`,
  `trialEndDue`) ends it once with the guide as **Done trying it out?**
  (`endTrialAndAsk`). [2.0-2.4 · 2.2.023]
- **Install** (`startInstallSetup` → `openSetupGuide`), only the best way
  for this device, a step at a time (`stepBox`):
  - **Mac, Windows, Linux:** the desktop app (`desktopAppOffered`,
    `desktopDownloadUrl`), with the steps past the system's warnings;
    Linux gets a .deb and a .rpm; **I can't install apps on this
    computer** → the Chrome or Edge way. [2.0-2.4 · 2.2.023, 2.3.000]
  - **Chrome or Edge on other computers:** install, then **Keep the
    library in a folder** (in the installed app only), then a shared
    library. From Safari or Firefox: open it in Chrome or Edge, or try it
    out here.
  - **iPad or iPhone in a Safari tab:** the Home Screen steps, then
    Install again there. **The Home Screen app, Android:** install
    (Android), then **Keeping it safe** (`sgSafeStep`): "Do you use Google
    Drive?", Yes to the join dialog, No to backing up by hand
    (`sgHandBackup`).
  - What's here is carried along: a joined library is joined again there;
    otherwise a backup file to import.
- **Carried into an iPhone's Home Screen app** (2.5.051): the Install
  guide in a Safari tab first reloads with its choices in the address
  (`setupCarryQuery`: the language, the shared library's code and server,
  or its Drive folder, the device's and library's names; never a sign-in),
  and the page points its manifest at `manifest.php` with the same query,
  so the Home Screen app starts there (in the apps the page takes its
  manifest out: they need none, 2.12.023). The app reads them once
  (`SETUP_CARRY`), sets the language without asking, and asks **Join your
  shared library here?** (`setupCarryJoin`). [2.5 · 2.5.051]
- **The guide carries on** after the browser's own install or a move to a
  folder (`SETUP_CONTINUE_KEY`, read in the installed app); it follows
  the display mode, so a tab that becomes the app is redrawn as one
  (`setupDisplayModeChanged`). [2.0-2.4 · 2.2.030]
- **An Install button** stays in the top bar wherever 37 Player isn't
  installed (`updateInstallButton`). Settings → Backups → Run setup again
  opens the welcome again (`openSetupWizard`).
- **The Heads-up** (`openHeadsUp`, at the top of `importFiles` and
  `bulkImportFolder`: `headsUpBeforeImport`) is now reached only by a
  library whose first run set `headsUpPending` without going through Try
  it out or Install (New library → Start empty in a browser, and libraries
  set up before 2.2.023). At most three steps for this browser
  (`headsUpSteps`), Import now / Import here anyway / **I'm only using it
  for a quick job** (`quickJob`, ended by 20 more tracks,
  `QUICK_JOB_TRACKS`, or by opening Settings). Skipped when joined,
  backing up automatically, or kept as files. An installed app with only
  "keep it safe" left gets the calmer version (`installedOnly`).
  [1.x · 1.4.092, 1.4.134]

### The saved copies of the app (sw.js)

On the website only. The worker looks after exactly two things, the app
page and help.json (network-first), scoped to the app's own file so it
never touches the rest of the site.

- **The page opens from the saved copy at once** (since 1.4.104): "new"
  if one is waiting, else "good", the last version that started properly
  here. Meanwhile the site's page is fetched (`refreshFromServer`, 30 s
  limit); a different, complete version is saved as "new" and the open
  page told (`37-update-ready`, `noteSiteUpdate`): **Update now** fetches
  and reloads into it (`37-fetch-now`); otherwise it opens at the next
  start. Nothing saved yet: the server's page (`appPageFromServer`).
- **What can't be trusted is never kept as "new":** an error, no answer in
  8 s (`NAV_TIMEOUT_MS`), or a page whose last line isn't
  `<!-- 37 Player: end of file -->` (`END_MARK`, deliberately without a
  version).
- **"Loading library…" while a start is slow** (2.14.009; kr37, 22 Dec
  2026, after 10 s on his Pixel: "so people don't try to poke around
  looking for something"): the small script at the top of the page sets
  `html[data-starting]` before anything is drawn, on a device that has
  used PujaPlayer, in the device's language (its own nine sentences: the
  strings aren't read yet). The style sheet shows it from 1.2 s, so an
  ordinary start never does and nothing has to run for it to appear.
  `signalAppUp` takes it away; a dialog hides it; a window standing aside
  for another doesn't say it. [tests/startnote.js]
- **"Up":** the page says it started (`signalAppUp`, once the screen is
  drawn; also from "storage isn't responding"), and that version becomes
  "good". **The watchdog**, a small script at the top of the page that
  runs even when the main script can't, says "failed" after a minute
  without "up", counting only time on screen with no question open (a
  dialog's backdrop shown), or after ten minutes on screen in all,
  questions included (2.9.006: a start held behind another app, or
  waiting on a person, isn't a failed version; a question that can't be
  answered is still no way for a broken one to stay). Each half-second
  counts 2 s at most, so sleep isn't counted. Time standing aside for
  another window (`window.__37aside`, 2.11.015; libraries.md, "One window
  at a time") counts for neither: that start hasn't begun. A fresh version with a
  different good copy behind it is refused (its hash kept, the last 10)
  and the page reloads into the good one, with a toast (`swReverted`). A
  different file on the server is tried afresh. [2.9 · 2.9.006]
- **A hard reload** skips the worker; when that version starts and is
  what the server has, it becomes the good copy.
- State: `__37player-sw-state` ({good, fresh, bad, reverted}), one for
  each page name since 2.14.007 (the site serves the page as
  pujaplayer.html and 37-player.html, each with its worker and copies;
  with one state, the name looked at second found a new version "already
  saved" and kept its old copy: `STATE_KEY`, tests/pagename.js); cache
  `37player-shell-v5` (`CACHE_NAME`). [1.x · 1.4.090, 1.4.104]

### A copy opened from a file

- **37-player.html in the backup folder** (`writeAppCopyIfNeeded`):
  written as soon as a folder is chosen and kept current by every backup.
  From the website, the site's own page whenever the folder's copy is
  missing or older (never a newer one replaced); from a copy elsewhere,
  the latest published version, only if the folder has none and only when
  online; from the copy in the folder itself, nothing. Only ever a
  complete 37 Player (a version and `</html>`).
- **That copy updates itself:** a page opened from a file looks for a
  newer version (`checkForAppUpdate`, the first 4 KB of `updateAppUrl`)
  and shows an Update button (`performAppUpdate`); opened from inside its
  backup folder (`ownPathInBackupFolder`, `locateOwnFileInBackupFolder`)
  it writes the new version over itself, only if it's a complete, newer 37
  Player, and reloads at the same address (same library, same folder).
  Opened from anywhere else, it offers the website.
- **Set up locally** (a button in Help's "Runs in a browser", on the
  website only: `setupLocally`): 37-player.html into a folder the person
  chooses, with the library as a native archive in `libraries/` beside
  it; without folder access, both as downloads.
- A copy from a file has a library of its own (another address), and no
  automatic restore or Google sign-in.

## Decisions, and why

- **Ask nothing until it matters** (kr37, 28 Oct 2026): people trying 37
  Player were put off by technical questions at installation, while they
  were still deciding whether they liked it. Before the first import
  there's nothing to lose; the first import is the moment for protection
  questions. The welcome lost its backup folder, other browsers, Brave and
  Home Screen steps (38 strings). [1.x · 1.4.092, "Planned: first run and
  protecting libraries"]
- **Try it out / Install** (kr37's design, 12 Nov 2026), in place of a
  welcome wizard Claude had drafted that nudged people step by step from
  wherever they started. On a Mac or Windows, the desktop app only (kr37:
  with whatever guidance gets people past the warnings). Safari tabs are
  "for testing only" (11 Nov, the plan's section 8).
  [2.0-2.4 · 2.2.023; desktop/PLAN-library-backups-sync.md, section 10]
- **The rules behind it** (the plan, section 1, agreed 11 Nov 2026): one
  library in one place, as ordinary files, wherever the device allows; no
  second full copy on the same disk unless asked (a backup folder beside a
  50 GB library is what filled the T470); never "you don't need a backup"
  ("Your library is ordinary files (this is good!)", kr37, 12 Nov); a
  shared library is the recommended second copy for a device that can't
  keep files, and for any Center with more than one device; say it once,
  at the moment it matters. [libraries.md, "Decisions, and why"]
- **Automatic backup folders stay, much less prominent** (kr37, 11 Nov
  2026, the plan's question 2): for a library still in the browser's
  storage, in Settings and the daily prompt; the guide offers a folder
  library instead.
- **No backups in the desktop app, and no backup questions there** (kr37,
  7 Nov 2026: don't interrupt a first import with a shared library; and in
  v2, "no continuous backups": one stable, readable library, plus a .37p
  export). Whether to encourage a backup or a shared library there at all
  is open (TODO.md, Ideas). Not in the iOS app either, though deleting the
  app deletes its libraries: iOS warns then, and the READMEs say so (kr37,
  17 Dec 2026: reminders to export are "too much pestering, and we should
  just go with the warnings that presently exist"; 2.10.006). The button never says "Backed up" for a
  desktop library (the Mac mini, 11 Nov: it said so while joined and not
  yet covered; 2.2.012). [2.0-2.4 · 2.0.002, 2.2.009; 1.x · 4 Nov, "v2.0:
  Tauri 2 for storage"]
- **A shared library is a joined device's backup** (1.4.004): a joined
  device gets no backup advice, and "Back up library" stays away while
  everything is there. Counted only while syncing finishes (3 days).
  [1.x · 1.4.004; sync.md]
- **No roles for keepers:** any device with a backup folder can be one.
  [as-of, "Who keeps backups"]
- **Backup folders use ID filenames** under "Library - do not touch":
  readable names would invite reorganizing. contents.csv finds a
  recording; a Portable export is the player-ready copy. [as-of]
- **A mirror, not a history:** something deleted is deleted from the
  backup too (README.txt says so). For a point to go back to, an export
  kept elsewhere, or History in a shared library.
- **An empty library never backs up,** so a wiped browser can't overwrite
  a good backup; nor does one holding only the starter prayer, which also
  restores without "the backup is older" (moving to 37player.com in Brave
  hit it) and joins without asking. Kept the prayer: something playable at
  once. [as-of; 1.x · 1.4.022]
- **A backup folder belongs to one copy of the app;** another copy takes
  it over only by an explicit choice. Two copies writing one folder (two
  computers sharing a synced folder, a copy from a file and the website)
  would each keep replacing the other's library. [as-of]
- **A backup folder never loses a file for a track still in the library**
  (1.4.150): kr37's T470, 1 Nov 2026: the backup's library had 2,587
  tracks and audio for 1. A full disk, a restore whose writes failed, or
  storage the browser threw away had made each backup empty the folder of
  exactly what it was there to keep. [1.x · 1.4.150]
- **A changes backup leans on a file the page can't see** (1.4.076): kr37
  purged his full backups on the iPad and the dialog still suggested
  changes since 3 October. So it asks, and suggests a full one when in
  doubt. [1.x · 1.4.076]
- **Phones and tablets in a shared library need no backup file**
  (1.4.078): on kr37's iPad, 24 Oct 2026, a 13.84 GB backup took Safari
  about ten minutes and that much free space before it offered to save it;
  in a Home Screen app a download goes to a preview page, and only saving
  from there keeps it. [1.x · 1.4.078]
- **Red at once, no prompt on leaving the editing screens, once a day at
  most** (28 Oct 2026): prompts that come too often get dismissed unread.
  No timed amber and red. [1.x · 1.4.092, "Planned", D]
- **A quick job** (kr37's case: a Center that keeps its own playback
  setup, someone who only wants the Splitter): no install or backup
  reminders until the library grows. [1.x · 1.4.092, "Planned"]
- **.37p, not .zip:** easy to search for; not unpacked by Safari on a Mac
  or by tapping it in Files on an iPad (which turns a zip into loose files
  that won't restore); an installed app can claim it; can't be mistaken
  for the export for other players, which stays .zip. .zip backups still
  restore. [1.x · 1.4.092]
- **Automatic restore in a cookie** (28 Oct 2026, plan E): the service
  worker can't help, since a browser clears its storage with the library.
  An HttpOnly cookie survives Safari's 7-day rule (which removes only what
  scripts wrote) and Chrome's clearing under disk pressure; only a person
  clearing browsing data removes it. Nothing on the server; sealed, so the
  cookie is useless to anyone else. Matching by IP address was dropped: a
  Center shares one address, homes change. As far as we can tell, a cookie
  set only when the person turns the feature on needs no consent banner.
  [1.x · 1.4.092, "Planned", E; 1.4.093; 1.4.010, "The privacy page"]
- **A local copy of the app is no longer part of the welcome** (1.4.002):
  a lost library is restored by opening the website and choosing the
  folder, and a `file://` page can't load the converter beside it anyway.
  The backup folder still gets 37-player.html, and Help still offers Set
  up locally. [1.x · 1.4.002]
- **A localhost helper for backups:** too much to install (NOTES.md,
  "Tried and abandoned").
- **Two saved copies of the app** (kr37, 25 Oct 2026: a library must be
  something people can count on, whatever happens on the droplet). That
  day the droplet's site partition was unmounted, Apache answered "Page
  not found", and a refresh showed it at IKRC: the worker had used its
  copy only when a request failed outright. [1.x · 1.4.090]
- **The saved copy opens first** (1.4.104, row 6 of kr37's 28 Oct list):
  no wait for the server; an update shows as Update now or at the next
  start. [1.x · 1.4.104]
- **A slow start isn't a failed version** (the timing audit's fix 10,
  agreed by kr37 on 1 Dec 2026; time off screen added 6 Dec, after the
  Pixel's starts held behind another app, report 2026-12-06-220451): the
  watchdog's minute counts only time on screen with no question open. Ten
  minutes on screen in all, as the desktop app's shell already had
  (kr37, 23 Nov), keeps a broken version from staying behind a question
  nobody can answer, which is what the watchdog is for. [2.9 · 2.9.006;
  desktop/AUDIT-timing.md, 2.11]
- **Choices carried into the Home Screen app** (kr37, 19 Nov 2026: he
  watched someone on an iPhone asked the language again there, and think
  something had gone wrong). Never a sign-in in the address: it stays in
  the icon and lands in the server's log. Reloading first rather than
  changing the manifest after load, since it isn't known when iOS reads
  it; a real address (`manifest.php`, kr37's choice) rather than a
  `data:` manifest. [2.5 · 2.5.051]
- **The glow only for a device's first library** (kr37, 2.2.029).
- **The glow ends 24 hours after the first run, pressed or not** (kr37,
  1 Dec 2026: "Yes stop after 24 hours"): on a dedicated iPad nobody may
  ever press the display button, and the endless animation kept the page
  busy about 2 s of every minute (desktop/AUDIT-timing.md, 2.1). A glow
  from before 2.8.012 starts its 24 hours when it's first seen. [2.8 · 2.8.012]
- **Old backup layouts and archives without artwork still restore**
  (kr37's review of one-time conversions). [2.5, "One-time conversions
  looked at the same day"]

## Agreed, not built

- **The first run's "Keeping it safe" step** (kr37, 26 Nov 2026, on his
  iPad): "Do you use Google Drive?" hides 37player.com's shared libraries
  behind Yes, and after No there's no way back. Wanted: the choices named
  for what they are (Google Drive, a shared library on 37player.com, not
  now), and a Back after No. All nine languages.
  [2.6-2.7 · 26 Nov, "Keeping it safe"]
- **"Your library didn't load" with a way out** (kr37, after the T470's
  full disk, 1 Nov 2026): **Open another library** when there's more than
  one; **Get it back from the shared library** when it was shared (the
  join details from automatic restore's cookie, or kept in the device's
  list of libraries); and the cookie's **Bring it back** entries, since
  `offerAutoRestore` runs only at what looks like a first start.
  [1.x · 1.4.148, "Feedback of 31 Oct – 1 Nov"]
- **A warning on every device** when no device has backed up the shared
  library for about 7 days. [1.x · 24 Oct, "Left from 24 Oct 2026"]
- **Ideas for the saved copies** (kr37, 25 Oct 2026): a version counts as
  good only after real use ("proven", say 10 minutes open with a track
  played); a notice from the watchdog after about 10 s without "up".
  [1.x · 25 Oct, "To consider, the service worker's copies"]
- Things to try on a device, and the wording to fix: TODO.md.

## Tests

Run the ones for what you changed (tests/README.md).

- The backup folder: bkkeep (a track's file kept without its audio here),
  libdel (deleting a library's backup folder, only its own), folderlib
  (no backups for a folder library).
- By hand: manualbk (the changes backup and its full one), bkcheck (Do you
  still have…, Check my backup files), p37 (.37p, opened with the app,
  merging keeps this library's details), starter.
- The button and the prompts: fpkept (the fingerprint made once for each
  change), share (In sync, keepers, restoring on a
  joined device), welcome (the Heads-up, the quick job, Sync isn't
  finishing).
- Restoring: emptyshared, restore (automatic restore, its own `php -S`),
  interrupted, notloaded.
- The first run: setup (Try it out / Install, the guide, the trial's end,
  a tab becoming the app), carry (an iPhone's choices into its Home
  Screen app, manifest.php), moved.
- The saved copies: swfallback (404, 500, no answer, cut off, a version
  that doesn't start, Update now; it waits out a server that doesn't
  answer, so it's slow); watchdog (the watchdog's minute: off screen, a
  question open, ten minutes in all).
- Not covered by a test: the spare and the recovery dialog, the rebuild,
  `writeAppCopyIfNeeded`, the copy in the folder updating itself.
