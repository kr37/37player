# History and Undo

How a change is taken back: Undo and Redo (this device's own steps,
including what a sync brought in), the History page (the list of steps and
versions, Roll back the library, Bring back tracks or playlists), what each
version of a shared library records about itself, and the files kept aside
so a track comes back whole. As of 2.8.011 (30 Nov 2026; sync.php 2.8.008).
The words in brackets say where the full entry is: a file in docs/history/
and the version or date to search for. NOTES.md never had a section of its
own on this; everything here comes from the entries tagged
`history-and-undo` and the code.

## What this touches

A change here can reach these; read the other file's part first.

- **Platforms** (platforms.md): in WebKit's browser storage a Blob read
  from a record and stored again goes with that record, so a file kept
  aside (`undoFileAside`, joining's kept recording) is stored as bytes of
  its own (`recordBlobSlots`, `webkitRecordOwnBytes`).
- **Sync** (sync.md): History is built on the merge engine: `syncReviewRows`
  compares any two documents, `syncRestore` and `syncApplyDependencies`
  make the new document for Roll back and Bring back. Undo's steps are the
  same rows. What a sync applies (`sharedApplyDoc`) is an Undo step
  (`undoNoteReceived`) on a device that holds everything and sends; a
  device's unsynced steps become "synced" when a round sends them
  (`undoMarkSynced`). Each save carries who and what for History
  (`sharedPostState`, `syncChangeSummary`) and the ids it changed
  (`syncChangedIds`, sync.php's `changed_ids`). The brake on big removals
  offers "Remove them here too" because it's an Undo step. "What counts as
  a person's change" (`SYNC_MEANING_TRACK_SKIP`) is one rule for Bring
  back and for merging.
- **Google Drive** (google-drive.md): on Drive the saving device writes
  `<version>.changes.json` beside the version, who and what go in the
  file's properties (`driveHistoryProps`, 124 bytes a key and value), and
  Free up space (`driveTidyPlan`) decides how far back History reaches
  there.
- **Libraries** (libraries.md): tracks dragged in from another library
  go into `root` with their entries in one save, so one step
  (`bringInRun`); a removed track's recording, original and
  artwork stay where they are for 36 hours with a mark (`undoTrashPut`), in
  a folder library too, where the purge hands them to the files store's
  waiting list (`delOld`); Undo of a rename moves the recording back to its
  old readable name; a library's own records hold Undo's steps (state
  record `undo`).
- **Files** (import-and-files.md): Undo leaves out a track's audio and
  artwork details (`SYNC_AUDIO_FIELDS`, `SYNC_ART_FIELDS`), so waveforms,
  loudness, tag writes and conversions never make a step; replacing a
  recording or artwork keeps the old one first (`undoKeepFile`), and
  `UNDO_FILE_AUDIO` names the details that go back with the file (its
  `fileType` among them). A split that replaces an entry is one step.
  Library cleanup's "Audio not in the library" leaves out what Undo keeps
  (`orphanAudioIds`, `undoKeptIds`).
- **Screens** (screens.md): ↶ and ↷ live in Edit Playlists' and the
  Library's toolbars (`undoRedoEls`, `fillCtxBar`) and are greyed while a
  page is over the screen (`overlayPageOpen`); a dialog's work in
  `afterDialog` finishes before Undo runs (`afterDialogIdle`); History is
  an overlay page (`placeOverlayPage`), the first item in Settings' list.
- **Playback** (playback.md): undoing a delete of the playing track, or
  any Undo that changes the tree, goes through
  `reconcilePlaybackAfterTreeChange`; a step must never stop what plays.
- **The desktop app** (desktop-app.md): whether the Mac menu's Edit → Undo
  and Redo should take 37 Player's steps is undecided (kr37 isn't sure:
  the buttons say what would be undone). A folder used in place is never
  changed by an Undo either: the page's gate refuses (`desktopInvoke`).

## How it works now

### Undo and Redo

- **Where:** ↶ ↷ in the toolbars of Edit Playlists and Library; Ctrl/⌘-Z,
  Ctrl/⌘-Shift-Z and Ctrl-Y there (`doUndo`, `doRedo`). The tooltip says
  what would be undone (`undoLabel`, the same words as History's list);
  after undoing, a toast says what was (`showToast`), adding "Some of it
  had changed since (here or on another device) and was left as it is."
  when so. Greyed while Settings,
  Help, History, Review changes or Find duplicates is open
  (`updateUndoButtons`). Find duplicates keeps its own Undo button
  (`dupUndo`). [1.x · 1.4.084, 1.4.097]
- **A step is made after every save** (`doSaveState` → `undoNoteSaved`):
  the library is compared with a starting point (`undoBase`, from
  `undoDoc`: the tree, and tracks without their audio and artwork details,
  this device's own fields or their dates) by `syncReviewRows`, and the
  rows that differ, before and after, are the step. Most saves are
  background work and one string comparison says nothing changed. Saves
  within 1.2 s join one step (`UNDO_JOIN_MS`), never onto a step from the
  shared library. A new step empties Redo. [1.x · 1.4.084]
- **Kept 36 hours, however many** (`UNDO_KEEP_MS`, `undoPrune`, at the
  start and hourly, a heavy line of housekeeping, `undoHourly`: screens.md,
  "Redraws"), in the library's own state record `undo`, so steps
  survive a reload; each library has its own. [2.8 · 2.8.004]
- **A deleted track's whole record is kept in the step** (`step.full`,
  without its waveform: `undoFullTrack`), and its recording, kept
  original, artwork and waveform stay where they are with a mark,
  `undotrash:<time>:<id>` with `kept: true` (`undoTrashPut`, from
  `deleteLibraryTracks` and from a sync's removals). Undo takes the mark
  (`undoTrashTake`) and the track is whole again; with no mark, in a
  shared library, its recording and artwork are fetched again. After 36
  hours (`UNDO_TRASH_MS`) `undoTrashPurge` removes the files unless the
  track is back. Marks made before 2.8.004 hold the files inside them and
  still work. **A track that Undo or Redo itself takes away** (a step
  that added it, undone) is kept in that step the same way as it goes
  (`undoApply`, 2.12.025), so the other direction brings it back with
  its playlist entry. [1.x · 1.4.084; 2.8 · 2.8.004]
- **Replaced recordings and artwork are steps** (2.5.012). The three places
  a person does it (`commitEditFields` in Edit track details, Edit several
  tracks, Replace audio file) call `undoKeepFile` first: the file goes
  aside as `undotrash:<time>:<id>:<kind><token>` with the details that
  describe it (`UNDO_FILE_AUDIO`, or `hasArtwork`), and the next save's
  step carries it (`step.files`) even if nothing else changed. Undo and
  Redo swap them (`undoFileSwap`), any number of times; the file put back
  gets a new revision, so a shared library sends it on as the newest. Kept
  36 hours like the rest; after that Undo leaves the track as it is and
  says so. In WebKit's browser storage the kept file is stored as bytes of
  its own, not as the record it came from, which WebKit would otherwise
  drop with that record (platforms.md; 2.11.012). [2.5 · 2.5.012;
  2.5 · 2.5.059]
- **Undoing** (`undoApply`, which runs `undoPlan`): only records still as
  the step left them are put back; one changed since (on another device,
  say) stays. A track a playlist still uses is kept. The tree is rebuilt
  (`syncBuildDoc`), the starting point moves (`undoRebase`), and the save
  that follows is this device's change like any other, sent on at the next
  sync. Redo is the same the other way.
- **Not steps:** what another writer saved, taken in after this window's
  save was refused as out of date (`reloadLibraryFromStorage`), what a device
  holding part or only receiving gets from a sync, waveforms, loudness,
  tags written into files, conversions ("Keep the originals?" is for
  those), and Undo itself. Each moves the starting point.
- **One action, one step:** deleting tracks with the playlists they leave
  empty goes in one save (`pendingTrackDeleteTidy`,
  `tidyTreeAfterTrackDelete`); a split that replaces its entry
  (`splitReplaceEntry`); a copy into another library is one step there.
  [1.x · 1.4.162, 1.4.086, 1.4.126]
- **A change older than 2 hours asks** (`UNDO_OLD_MS`): "This change was
  made more than 2 hours ago (Yesterday 10:12 PM): new playlist “Evening”.
  Undo it?" with **Undo it**, **Cancel**, **View detailed history**. One
  yes covers the run (`undoOldOk`) until the next change made here, a step
  from a sync, or a reload. Redo never asks. [2.5 · 2.5.011]
- **A long press (0.6 s) or right-click on ↶ opens History.** Not when ↶
  is greyed: Settings is the way in then. [2.5 · 2.5.011]
- **Added and Changed** (`stampTrackDates`, `TRACK_DATE_FIELDS`): a track's
  dates are stamped from the same comparison, and left out of it, so
  stamping is no change and Undo never puts an old date back.
  [1.x · 1.4.100]

### What a sync brings in

- On a device that holds everything and sends, `sharedApplyDoc` makes what
  it applied one step (`undoNoteReceived`), marked `received` and
  `synced`, labelled "(from the shared library)" (`undoFromShared`); the
  device's own unsaved change is made a step of its own first. Tracks it
  removed are put aside as a delete's are. Undoing it is this device's
  change, sent on. [2.8 · 2.8.004]
- **Coming back from the shared library:** a track whose files are kept
  aside here at the same revisions uses them (`sharedLinkKeptRecordings`),
  and in a folder library a recording found by its ID or readable path, or
  artwork by its ID, is pointed at again (`linkRecording`). Nothing is
  downloaded that's already on the disk. [2.8 · 2.8.003, 2.8.004]
- When two devices hold different good recordings of one track with no
  shared history, the older copy here goes into an old-style mark (the
  file inside it) for the same 36 hours (`sharedReconcileAudio`); nothing
  offers it back. [1.x · 1.4.190]

### The History page

- **Ways in:** Settings → Undo history, the first item in Settings' list
  (`SETTINGS_SECTIONS`); History… in Settings → Shared library, or in
  Settings → Backups for a library that isn't shared; a long press or right-click on ↶; View detailed
  history from the 2-hour question. All call `openSharedHistory`, for any
  library, shared or not (`histState.local`). Opening it closes Settings
  (one page at a time). [2.5 · 2.5.011, 2.5.013]
- **Opening** sends anything waiting first (`runSharedSync`, not on a
  receive-only or reviewing device), so "now" includes it, then lists the
  versions (`sharedHistoryList`).
- **Column A, the list,** newest first, by day, with who and what:
  - this device's steps (`histStepEntries`), then **Before these changes**
    (`HIST_BEFORE`). Not shared: every step kept ("Undo keeps the changes
    of the last 36 hours"), and no tab bar. Shared: only steps **not yet
    synced**, under "This device, not yet synced" (normally none, since
    History has just sent them); every kept step when the shared library
    can't be reached or has gone back. None on a receive-only device.
    Steps have negative versions, so nothing takes one for a version.
  - then the shared library's **versions**, each with the device that
    saved it and what it changed (`X-Saved-By`, `X-Change`; older ones say
    "Saved"). sync.php keeps every version of the last 30 days and at
    least the last 300 (`KEEP_DAYS`, `KEEP_VERSIONS`, `cleanup_library`);
    Drive keeps them all until Free up space (1, 7 or 30 days, or Current
    version only, which gives up History). The page calls them
    "versions", never "saves". [2.5 · 14 Nov, "History redesign",
    2.5.010; 1.x · 1.4.140]
  - Offline: the steps alone, and "The shared library can't be reached,
    so its versions aren't listed."
- **Two tabs** over the right side (`.hist-tabs`, short names under
  1100 px; `histState.tab`), only for a shared library: **Roll back the
  library** (it opens on this) and **Bring back tracks or playlists**.
  Choosing a step while on Bring back moves to Roll back; Bring back works
  on versions only.

### Roll back the library

- **The point chosen is the last version kept:** the ones above it are
  struck through under "above this line would be undone".
- **The right side** (`histRollMainHtml`, `histRollWire`): column B, a
  shaded box (`.rb-box`) headed "The library then", with **Roll back to
  this** inside it; column D, plain, "The library now". Each row is one
  grid row holding both sides (`histRollRowsHtml`), so they can't drift
  apart; a side with nothing is blank and draws only its parents' lines.
  **Playlists** (`histRollPlaylists`): the folders and playlists that
  differ, as on Playing, with `ICON_FOLDER` / `ICON_PLAYLIST`; a playlist's
  entries lined up by entry id (`histRollAlign`); a folder whose order
  changed has "Order then" / "Order now" rows listing the whole folder,
  what moved in bold. **Tracks** (`histRollTracks`): artist, album, track,
  no chevrons; a renamed artist or album is one row with both names; its
  untouched albums a grey line that opens one way; every deleted track
  listed, the count in its album's tag. Colours: green comes back, red
  would be lost, blue italic renamed, an amber tag changed, grey
  unchanged. What's been listed stays listed while the page is open
  (`rbSeen`), and each section ends "The other 84 playlists are the same
  on both sides." Wrap is a toolbar button, on to start with.
  [2.5 · 14 Nov, "History redesign", 2.5.007–2.5.008; 2.5 · 2.5.022–2.5.024]
- **Rolling back** (`histRollback`) asks first and says what audio moves:
  recordings that come back are downloaded again by each device that
  holds them; those taken out leave every device. Then `syncRestore` with
  every row, posted as a new version on top, its summary carrying the time
  it went back to (`rs`). Someone's save meanwhile recompares
  (`histRecompare`) and asks again. [2.5 · 2.5.008–2.5.010]
- **A step chosen:** column B is the library with the steps above it
  undone, worked out without touching it (`undoPreviewDoc`), and the button
  is **Undo back to this** (`histUndoTo`): no question; the steps are
  undone one at a time onto Redo, and a toast says how many.
- **A version chosen while this device has unsynced steps:** no button,
  and a line saying to undo them or sync first.
- **A receive-only device** can look and not roll back.
- **Temporary:** "Show unchanged in grey" / "Only what changed" (`rbMode`),
  for kr37 to choose between (TODO.md, "For kr37").

### Bring back tracks or playlists

- **Layout** (`histBringMainHtml`; the list of versions is hidden on this
  tab): "Bring back since {date}" (the oldest version kept, sticky);
  **Playlists | Tracks**; **By folder | Flat list**; **Show: Changes |
  Everything**; Wrap. Three columns. [2.5 · 2.5.018–2.5.023]
- **Column A finds the item** (`bbColumnA`, from `bbModel`): by folder,
  the library as it is now with what's deleted where it last was (green,
  "deleted"); tracks **By playlist** (with "Not in a playlist" last) or
  **By album**; the flat list, every name each item has had, old ones grey
  with "now “…”" (`histAllNames`). Search matches every name an item has
  had. Changed items bold. Column A scrolls by itself (`bbSizeA`), with a
  back-to-top arrow.
- **Which items have an earlier state** (`bbModel`): every version whose
  record names it, except where it was added, and only if the version
  before is still kept. **Choosing one** (`bbChoose`) opens the versions
  just before each of its changes (`histDoc`, cached) and keeps one entry
  per different state, the most recent, leaving out the one it has now.
  Where a playlist was (top level, or which folder) counts. None: "Always
  the same since {date}."
- **The middle:** Now beside the earlier state, row for row; a deleted
  item's Now side says only "Deleted". A track shows name, artist · album,
  and what's different: "different audio" only when the length differs by
  half a second or more or nothing else is known, otherwise what changed
  (name, artwork…) or "file size changed" (`histAudioWord`,
  `histOtherSize`); different artwork shows both covers (`bbArtFill`).
  **On the right, "Previous versions":** the states to choose.
  [2.5 · 2.5.039, 2.5.040]
- **The buttons, inside the box** (`bbApply`): **Replace the current
  playlist with this**; **Bring this back as a copy, "Morning (13 Nov)"**
  (new entry ids, after the current one); **Bring this back** for
  something deleted (a playlist with its folder and the tracks it needs; a
  track with how much audio comes down again); **Replace the current track
  with this**. A playlist's folder that has since gone comes back with it.
  Each is a new version, checked against a save meanwhile; a toast says
  "Brought back “…”", a sync runs, and History stays open where it was
  (`bbAfterApply`: "now", the list and the index take in the new version,
  column A is drawn again with its scroll and what's open, and the item
  stays chosen, its states looked up again). Until 2.9.073 History
  closed after each one; kr37 (report 2026-12-13-082139-4ff4bc): finding
  the spot again for every track "is a drag". No question first: the
  current state is itself a version. A receive-only device sees
  the states but no buttons. [2.5 · 2.5.018, 2.5.022, 2.5.025, 2.5.026]
- **"Build list from history (slow)"** shows while kept versions have no
  record (saved before 2.5.015, by an older 37 Player, or under the
  record's older rule): it opens each and the one before, once, on this
  device. An older sync.php answers op=changes with 400, and the tab says
  the server needs updating (`bbServerOld`).

### What each version records

- **Who and what** (1.4.084): headers `X-Saved-By` and `X-Change`
  (`syncChangeSummary`: tracks, playlists and folders added, deleted and
  changed, with a first name each; `rs` for a rollback), sent only to a
  sync.php that accepts them, or to Drive. sync.php keeps them in the
  version's info file; Drive as the file's properties
  (`driveHistoryProps`).
- **The ids it changed** (2.5.015): tracks (`t`) and folders and playlists
  (`n`), each with its names after and before (`tn`, `nn`), and for what was
  deleted what's needed to show it without opening a version (`nx`, `tx`).
  sync.php works it out at each save under its lock (`changed_ids`, from
  `meaning_track` and `meaning_node`); on Drive the saving device writes
  `<version>.changes.json` (`syncChangedIds`, the same rule; the test
  checks they agree). Only what a person changes counts (`syncMeaningTrack`
  without `SYNC_MEANING_TRACK_SKIP`, `syncMeaningNode` without order and
  marks); records carry `f: 2`, and older ones are dropped and offered to
  be rebuilt. `op=changes&since=N` returns them. The device keeps an index
  (`histChangeIndex`, state record `histchanges:<library>`) and fetches only
  versions it hasn't seen. [2.5 · 2.5.015, 2.5.016, 2.5.018, 2.5.020]
- **Measured** (2000 tracks, 120 playlists): about 23 ms more per save on
  the server; the index from nothing 13 ms; building 36 versions from
  history 1.1 s. [2.5 · 2.5.015]

## Decisions, and why

- **Two ways back, not three** (kr37, 29 Nov 2026): Undo and History.
  What a sync brings in is an Undo step, not a third kind of going back:
  "Local undo should enable us to roll back at least a little bit (a
  day?) even if the shared library is never available again"; "I'd drop
  the count of how many steps, but maybe extend out to a rolling 36
  hours". So 36 hours, however many steps (until then the last 30). After
  the loss of report 2026-11-29-211719-bc7517, when a merge took 2,790
  tracks off his Mac and Undo had nothing to undo ("a failure of our
  history and undo system"). [2.8 · 2.8.003, 2.8.004]
- **A track comes back whole** (kr37, 29 Nov 2026: "a track is a file on
  disk which includes all the meta and artwork"): Undo, History and a
  re-link bring back details, recording, artwork, waveform and loudness.
  So a removal keeps the files where they are, with a mark, rather than
  copying them (a copy of every recording is fine for a few, not a sync's
  thousands). [2.8 · 29 Nov, "What a track is"; 2.8.004]
- **↶ stays fine-grained, and may undo past a sync** (kr37, 14 Nov 2026):
  steps are small and cost other devices nothing; an undo that syncs is a
  new version, so undoing too far is mended on History. Undo holds only
  this device's changes. The risk he named is a shared device (a newcomer
  at IKRC undoing someone's work of last week): hence the 2-hour question,
  and View detailed history, "much safer than trying to remember what you
  did hours ago". [2.5 · 14 Nov, "History and Undo, the next piece"]
- **A long press on ↶ opens History** (kr37's idea), with the right-click
  and the tooltip added because a long press isn't discoverable.
  [same entry]
- **One History page for every library** (kr37, 14 Nov 2026: an undo
  history is a wish people have whether or not the library is shared),
  first in Settings' list. "Undo on this device" was to be a third tab;
  merged into Roll back's list instead (14 Nov, late). Only **unsynced**
  steps are listed in a shared library: once synced a change is part of a
  version, and older steps bring in the partly-undoable case (a step undoes
  only what nobody has changed since), which he found messy on a page.
  [2.5 · 14 Nov, "History redesign"; "the next piece"; 2.5.011]
- **A version can't be rolled back to under unsent changes** (Claude's
  decision, 2.5.011): the merge would bring them back in, which the
  struck-through list wouldn't show honestly. [2.5 · 2.5.011]
- **Roll back is wholesale, Bring back is for one thing** (kr37, 14 Nov
  2026): he liked the old History's left column and found its right side
  (rows with Keep now / Restore) hard to understand. Rolling back takes
  everything above the chosen point; nothing is chosen row by row.
  [2.5 · 14 Nov, "History redesign"]
- **A rollback is a new version on top** (a revert), not "treat version
  920 as current" (a reset, his thought, dropped after talking it
  through): devices remember the version they last synced and versions
  only count upward, so a reset has no rule for a device at 928; a new
  version merges the usual way, offline edits included; and the rollback
  is on record and can itself be rolled back. [2.5 · "the next piece"]
- **What Roll back shows** comes from seven sketches with kr37 on 14 Nov
  2026, after looking at Dropbox Rewind, Google Docs and Notion: the
  library *then* in a shaded box with the button inside it ("very
  helpful"), *now* plain beside it, rows level ("awesome"); blank space,
  not "not here then"; every deleted track listed, however many ("deleted
  audio is a big enough deal"); no strikethrough on B (it would read as
  "this goes away" when a rollback brings it back); playlists and folders
  with their icons; a second use, "just seeing what changed" and mending a
  playlist by hand. [2.5 · 14 Nov, "History redesign", the sketches]
- **What's listed stays listed** (kr37 after trying 2.5.007): stepping
  between versions made a row vanish when the sides agreed, which read as
  "deleted". And a folder whose order changed shows everything on both
  sides ("I'd want to see everything on both sides"). [2.5 · 2.5.008]
- **The question says what audio moves** before a rollback (his request):
  the cost of a rollback is downloading. [2.5 · 2.5.008]
- **"Version", and "would be undone"** (kr37, 14–15 Nov 2026): History
  says versions, not saves; "undo" is kept for this device's steps; the
  line says "above this line would be undone", not "undone above this
  line", which read as already done: say what *would* happen in full
  rather than save words. [2.5 · 2.5.010, 2.5.024]
- **Bring back is organised by the thing, not the version** (kr37, 15 Nov
  2026): find the playlist or track, then look through its states. Only
  playlists and tracks, which have ids; artists and albums are only text
  on tracks, so they're ways to find, not things to bring back. Column C
  lists only states that could bring something back, one per distinct
  state; a deleted item's Now says only "Deleted" (his decisions). The
  person chooses Replace or a copy (dated: "Yesterday" would soon be
  wrong). [2.5 · 15 Nov, Bring back's first three rounds and sketches;
  2.5.018]
- **Each version records what it changed** (his idea of a changes file):
  Drive's properties (124 bytes) and sync.php's header (1000 bytes) are too
  small for a list of ids, and Drive has no lock, so **one small file per
  version** there, not one shared file; sync.php works it out itself under
  its lock. The spike came first because the rest of Bring back depended
  on column C being quick. [2.5 · 15 Nov, "Bring back, third round";
  2.5.015]
- **Only what a person changes counts** (2.5.020): on 13 Nov the Mac mini
  filled in loudness, lengths and senders, and hundreds of tracks read as
  changed. Same rule for History and merging. [2.5 · 2.5.020]
- **"Different audio" means the sound** (kr37, 2.5.040): a rename writes
  the details into the file, so its revision is new while the recording is
  the same. [2.5 · 2.5.039, 2.5.040]
- **Replaced artwork and recordings are undoable** (kr37, 14 Nov 2026:
  closer to what people expect of Undo), but background work never makes
  a step, and conversions are not steps ("Keep the originals?" is for
  those). [2.5 · "the next piece"; 2.5.012]
- **No Trash folder of its own** (kr37, 15 Nov 2026: probably not worth it
  if it's a lot of work): what Undo keeps stays inside the store
  (`37 Player's own files/state/` in a folder library), not a folder of
  files one could open. [2.5 · 15 Nov, "The Trash as a folder of its
  own"]
- **The old History's restore rows are gone** (kr37, 15 Nov 2026: remove
  the old code), with "What changed at this point": Roll back compares a
  version with now instead. [2.5 · 2.5.027]
- **Undo and Redo wait for a closing dialog's work** (2.5.031), so a step
  is never taken back while it's still being saved.

## Agreed, not built

- **Roll back's temporary switch:** "Show unchanged in grey" or "Only what
  changed"; one goes once kr37 has chosen (`rbMode`). TODO.md, "For kr37".
- **After "Undo it", no more asking for that run:** built so, but proposed
  14 Nov and not confirmed by him. TODO.md, "For kr37".
- **History: a way to jump to a date** in a long list (Dropbox's users
  complain of it); **a track moved to another artist** reads as a renamed
  artist holding one track. [2.5 · 14 Nov, "History redesign"]
- **Not handled:** a split's two parts are just "added since" (nothing
  records what they came from). [same entry]
- **The in-place limit inside the shell,** not only in the page's
  `desktopInvoke` (raised while building Roll back). TODO.md, "Still
  open?". [2.5 · 2.5.008]
- **Bringing back a replaced recording** is a big feature on TODO.md's
  list (11 Nov); since then Undo does it for 36 hours (2.5.012), and Bring
  back's "Replace the current track with this" puts back an earlier
  state's recording where the shared library still has it. What's still
  wanted beyond that: not settled. [list 11 Nov]
- **Help 128 and two comments say "the last 30" and "a day"** where the
  code keeps 36 hours, however many (2.8.004; `UNDO_TRASH_MS` is
  `UNDO_KEEP_MS`). The code is right. TODO.md, "Fixes and small changes".
- **Things to try on a device** are in TODO.md, "For kr37"; in WebKit,
  Undo of a deleted track once came back without its audio (TODO.md,
  "Still open?").

## Tests

Run the ones for what you changed (tests/README.md).

- Undo: undo (steps, joining, a deleted track with its sound, a received
  rename undone and sent on), undofiles (artwork and a recording replaced,
  undone and redone; not through the dialogs), undosync (a sync's removal
  as a step, the files kept and brought back with nothing downloaded, 36
  hours), undohist (an unshared library's list, Undo back to this, Redo's
  order, the 2-hour question, the long press and right-click), dlgfast
  (Undo waits for a dialog's work), deltidy, split.
- History: hist (through sync.php: a rollback received by a second device,
  offline, steps marked sent), engine/hist-test.js, rollback (the page
  from two documents: `window.__hist.fake`; screenshots in tests/shots),
  bringback (every view, search by old names, copy, replace, deleted
  playlist and track), changes (the records, and that sync.php and the
  page agree), drive (the changes files on Drive).
- Around it: relink and brake (sync.md), sizecheck, copylib.
- `histAudioWord` has no test of its own.
