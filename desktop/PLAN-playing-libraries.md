# Several libraries on Playing (TODO.md #14)

Talked through with kr37, 18–19 Dec 2026; his first note is #14 in
desktop/TODO-2026-12-14.md, his idea of 5 Nov in docs/history/1.x.md
("other libraries on Playing, read-only"). **Step 1 is built**
(2.11.020–2.11.022, 19 Dec 2026: docs/history/2.11.md; how it works now is
in docs/notes/libraries.md, "Playing's own library", and screens.md,
"Several libraries on the rail" and the PIN). **Step 2 is built too**
(2.11.026–2.11.027, 19 Dec, when kr37 said "proceed with the next
part"): another library in Edit Playlists' columns C and D, tracks copied
in by dragging, whole playlists and folders by dragging and by a button
(libraries.md, "Copying in from another library"; screens.md, "Edit
Playlists"). Copy to another library stays (kr37, 19 Dec, below).
**Released** in #77 (20 Dec 2026, 2.11.020–2.11.036), tried by kr37 on
his devices (docs/history/2.11.md), and so out of TODO.md that day; this
file stays for the reasons, and for what sharing (#15) will ask of it.

## What it is (kr37)

- On Playing's rail, every library on this device, each under a header bar
  with a chevron. One open at a time: opening one closes the other. Any
  playlist of any library plays from there.
- Only the active library is edited and syncs, as now. Edit Playlists and
  Library don't change (until step 2, below).
- The headers stay on screen; the open library's folders and playlists
  scroll between them (kr37's sketch, 18 Dec: a header, its list, the other
  headers below it).
- Why (kr37, 19 Dec): "It's not so critical, really", but handy with
  several libraries, and helpful for the sharing to come (#15): a library
  made from a share link plays at once, without switching. "I would hope
  this doesn't make 37 Player obtuse for people."

## Agreed details (19 Dec)

- **One library: no headers at all.** A device with one library (a temple
  iPad) looks as now.
- **The active library on top,** the others in the library list's order.
  No extra mark on the active one to begin with: being on top, and the
  other libraries' playlists having no Edit button on Playing (kr37, 14
  Dec), should do. To watch: someone going to Edit Playlists while another
  library plays and not finding that playlist there.
- **At a start** the open header is the library whose playlist is queued,
  else the active one.
- **A closed header whose library is playing** shows the green bars
  (`ICON_PLAYING`), so what's playing is never hidden.
- **Another library's playlist while something plays** opens in the
  overlay (`openPlaylistOverlay`): Use this playlist, Play from here, as now.
- **Other libraries are as of their last sync** (kr37 accepted: they don't
  sync while not open). A track whose recording isn't on this device is
  passed by, never fetched: only the active library talks to its shared
  library, so `sharedEnsureAudio`, `sharedTrackComing` and the rest don't
  run for another library's track.
- **A library that can't be read now** (an unplugged drive; a folder
  library in a browser tab that needs its permission again): its header
  stays, greyed, with a line saying why. In a browser, a press on it asks
  for the folder's permission.
- **On a phone** (the drawer) the headers stay fixed while they fit
  comfortably, about half the drawer's height; past that the whole drawer
  scrolls as one list, headers included (kr37: "maybe we have to let the
  headers flow down off the screen").
- **Playing's toolbar** (Wrap, Album, Loudness, Auto-hide) stays the
  window's and applies to whatever plays.
- **Switching to the library that's playing** still reloads, so it still
  asks first while playing (`switchLibrary`, `playingHere`).
- **The playback log:** a line about another library's track carries that
  library's ID (`playLog(msg, lib)`), so its track names stay marked as
  that library's when logs are sent from a shared library.

## The PIN, one per library (kr37, 19 Dec)

From kr62's case: people on a meditation room's Mac change things all the
time; kr62 made a new, nearly bare library with a few of her playlists and
shared that to it, so as not to give access to her own. kr37: "the PIN
should become a per-local-library setting such that if multiple people's
libraries are on a public (meditation room) device, each could have its
own pin, but on their own devices, they don't need to have a pin on that
same shared library."

- **Already so in part:** the PIN (`root.settings.pin`) is kept per library
  on each device and doesn't travel (All settings lists it under This
  library). What changes:
  - Settings → PIN moves into Settings → Library.
  - With several libraries on one device, whatever changes another library
    asks for that library's PIN. Today Delete… or Remove in All libraries
    (`deleteLibrary`) needs only the open library's, so an unlocked
    library, or a new one, could delete a locked one. The same for Copy to
    another library into a locked one.
  - Switching into a locked library asks nothing (editing it still asks),
    nor does playing its playlists on Playing, where nothing is edited.
  - Reading isn't guarded: step 2 can copy a locked library's playlists
    into a fresh library for editing, which kr37 wants. The PIN guards
    against changes, as now.
- For a device like that Mac, Receive updates only (sync.md) already keeps
  its changes from reaching the shared library and puts them back at the
  next round; the PIN stops them in between.

## How (as far as seen, 19 Dec)

As built (2.11.020), "a library and an item" is one ID: an ID from another
library carries its library, `~<library>~<id>`, so `currentItemId`, the
session and the address cache needed no second variable, and the playing
code is unchanged under new lookups. Rename in All libraries asks for the
other library's PIN too (2.11.022). The rest is as written here.

- **Storage is ready.** `storageOpen(id)` opens another library's store
  (Copy to another library uses it). In the desktop, iPad and Android apps
  the shell serves a recording from any library's folder (a `DiskBlob`
  with its own `p37root`); desktop/FILES-DESIGN.md named a root in every
  call partly for this (5 Nov).
- **Playback is the work.** Playing reads the playlist and the next item,
  the track's details, waveform, loudness and recording, whether it's on
  its way from the shared library, a folder used in place, the deletion
  snapshot (`playingSnapshot`) and the session put back at a start
  (`restoreSession`), all from `root`. Give Playing its own "playing
  library": the active one's `root`, or a read-only copy of another's.
  Edit Playlists, Library and sync keep reading `root`.
- **IDs:** copied tracks and playlists keep their IDs, so one ID can be in
  two libraries. What's queued or playing is a library and an item
  (`currentItemId` with its library), and the address cache
  (`objectUrlCache`) is kept per library too.
- **At most three library records loaded:** the active one (always), the
  one playing (while it plays), and the one open in the rail (if it's
  neither). The rail's is let go when another header opens, unless it's
  playing; the playing one when the session moves to another library.
  "Loaded" means its library record: the tracks' details and waveforms,
  the playlists and folders. Recordings and artwork are read one at a
  time, as now. Closed headers' names come from the library list
  (`readLibraryList`), with nothing read. If an old iPad struggles,
  waveforms are most of a record.
- **With one window (#13.5)** a library that isn't active can't change
  while it's played from, so nothing needs reading again at a track's end.
  (Without the guard, a quick look at its revision at each track's end
  would be needed.)
- **The session** (what's queued, and where) is kept with its library's ID,
  so a start puts back another library's playlist too; if that library is
  gone, nothing is put back.
- **Removing a library** (Settings → All libraries) whose playlist is
  playing asks first.
- **Stability questions:** 1 above all (playback); 5 (nothing is read
  until a header opens); 3 (a library record that can't be read has an
  end).
- **Tests:** playing from another library kept in IndexedDB, in a folder
  and in the desktop app; the next item; a track with no recording here
  passed by; the session put back; the log's marking; one library shows no
  headers.

## Step 2: copying by dragging, on Edit Playlists (kr37, 19 Dec)

kr37: "showing playlists and tracks from other libraries might lend itself
to a more natural version of copy to another library."

- Column C can show another library's playlists and albums, and D their
  tracks (a library choice at C's top, the active library first). Dragging
  a track into a playlist copies it into the active library in that
  moment.
- The active library writes with its own code, as a merge does: tracks
  keep their IDs, one already here is used, it's one Undo step, and a
  shared library sends them on. Copy to another library's rules
  (libraries.md, "Copy to another library"): version marks dropped
  (`COPY_DROP_TRACK_FIELDS`); a track whose recording isn't on this device
  asks first; a file that doesn't play everywhere, going into a shared
  library, is converted as at import.
- **A whole playlist or a folder brought in, by a button too** (kr37,
  19 Dec, "Library Sharing 1": "we'll need to add the ability to simply
  transfer whole playlists or folder from other libraries into the active
  one, but that can just be a button"). His case: kr62 opens the small
  library she keeps for sharing and pulls things over from her main one,
  seeing there what it has and what she forgot.
- **A whole playlist dragged in** when the active library already has one
  with its ID: a dialog asks whether to update that one or make a new one
  (kr37, 19 Dec).
- A drop that copies a long recording can't be instant: the entry appears
  at once, marked as being copied, and copes with Cancel and failure
  (stability questions 2 and 3).
- If dragging covers what people use Copy to another library for, Copy
  could retire, and with it the half-done copies (`COPY_PARTIAL_KEY`), the
  entries applied later (`applyIncomingCopies`) and the tidying of a copy
  that died (`cleanUpDeadCopy`).
- With #15: a share opened as a library, browsed in C and dragged from, is
  Borrow without a screen of its own.
- After step 1, which writes nothing to any library but the active one.

As built (2.11.026–027): step 2 writes only the active library too. The
recording is copied first and the track and entry follow in one save, so
"the entry appears at once" is a row marked "Copying…" at its place, not
an entry in the library. A whole playlist or folder dragged into column A
lands where it's dropped; by its "Copy into this library" it goes into
folders of the same names. A track already in the active library with no
recording there is given the other library's when it's the same file
(2.11.031, as Copy to another library does). Copy to another library is unchanged, and stays (kr37, 19
Dec 2026, after trying step 2: "I'm hesitant to remove Copy to another
library, as we don't have complete replication of its abilities. What's
missing is being able to copy raw tracks without creating playlists."):
a drag copies a track only into a playlist.

## What sharing will ask of this (#15, 19 Dec)

From "Library Sharing 1", the same day; the whole of it is
desktop/PLAN-sharing.md. Nothing here is built with #14. It's what #14's
build should leave room for, so the sharing work that follows doesn't
have to undo any of it.

- **What a person follows is a library of its own on this rail.** An
  offering (part of someone's library, published under a link) or a whole
  library joined to read only sits beside the person's own libraries, is
  played from like any other, and is copied from by step 2. That's why
  sharing needs no screen of its own, and why it's built after this.
- **A library that can't be edited even when it's the active one.** A
  followed library has no Edit link and takes no changes, whichever
  library is active. So "may this library be edited?" is asked of the
  library, not worked out from "is it the active one?".
- **A library that isn't the active one may have a newer version
  waiting.** kr37: a followed library updates "just like any other
  library - only if they switch into it", and `housekeeping` would now
  and then peek at each shared library that isn't active and mark its
  header ("putting an asterisk [on] their header bar on the Playing rail?
  Then they know there's an update, but still need to switch into the
  library"). So a header has room for one quiet mark, in the look the top
  bar's "new in the shared library" has; the peek itself comes with
  sharing. Switching into a library is then what brings it up to date,
  so what Playing holds of that library (its read-only copy) is read
  again after the switch.
- **Whole playlists and folders, by a button** (step 2, above): kr62's
  small library for sharing is filled this way from her main one.
