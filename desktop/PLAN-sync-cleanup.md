# A sync cleanup page: a person settles what sync can't

A plan, 9 Dec 2026 ("Cleanup 9k"). Nothing here is built yet; kr37 decides
the open questions at the end before building starts.

## Why

kr37, 9 Dec 2026, after 2.4.002's takeover replaced a newer recording with
an older copy (report 2026-12-08-062229-0da819; 2.9.018 took it out):

> It seems like we've tried to trap for many scenarios (laptop offline for
> a week, or never rejoining, etc), but only the user really knows (or
> might know), and as you point out, some of our remediations can go the
> wrong way sometimes.

His idea: a section of Settings, reached by a **Fix…** link on every track
with a red sync notice, that lists what 37 Player knows and offers
choices, "in some ways like the history page, showing details of what's
happened, but the user doesn't get to roll back". It fits his standing
decision of 20 Nov 2026, "Repairs stay available, and don't run all the
time": a repair runs when a person asks, and says what it found. Sync has
been the exception.

## Where it is

- **Settings → Sync cleanup** (working name; kr37 said "Cleanup Syncing").
  Shown only in a library that's joined. Library cleanup's groups of tracks
  that haven't arrived (`renderMissingGroups`: "Missing, with nothing on
  its way", "Waiting to download", "Waiting for “X” to send them") move
  here, so Library cleanup is about the library and this page about sharing
  it.
- **Reached by:** a **Fix…** link after the red reason on a track's row
  (`showAudioMissing`, wherever the reason shows: Playing, Edit Playlists,
  Library), opening the page at that track; "Sync isn't finishing"
  (`openSyncStuckDialog`) and the top bar's Not syncing; Settings →
  Shared library.
- **Laid out like History:** on the left, what needs a decision, grouped
  (below), each group by device; in the middle, what's known about the one
  chosen; on the right, its choices. Several can be chosen at once and
  settled together, as Library cleanup's Remove all does now.
- **Nothing on it acts by itself,** and closing it changes nothing. A
  choice says before it's made what it will do on other devices.
- It never interrupts playing: a choice that changes a track that's
  playing waits, as tag rewrites do (2.9.004).

## What it lists, and the choices

### 1. Waiting for another device to send it

The shared library names a recording no device has sent (the red "waiting
for X to send it", `sharedTrackMissing` with `waiting`), including one
this device has its own copy of ("Playable here; the shared library's
version is on its way", `sharedPendingHere`).

**What's known** (the middle):
- the version that named the recording: which device saved it, when, and
  what else it changed (History's index, `histChangeIndex`); when the
  recording was made (its revision's time, `revTime`); how long it's been
  waited for;
- **when that device was last heard from:** its last saved version, and its
  logs' time in the shared library (`op=logs`, on the droplet and on Drive:
  `sharedOtherLogs`). This is what decides most cases: two minutes ago
  says wait, three weeks ago says act;
- this device's copy, if any: its size, its own details read from the file
  beside the ones the version lists (`fileTags`: "yours says ‘Telephon e’,
  the one coming says ‘Telepho n e’"), and, once each stored recording
  records its revision (sync.md, Agreed, not built), which revision it is;
- whether the shared library still has the previous recording (versions
  are kept at least 30 days on the droplet, all of them on Drive).

**Choices:**
- **Keep waiting** (closing the page does that).
- **Send my copy** (only with a copy here): a new revision from this
  device's copy, saved and sent, as 1.4.190 does for the named sender. It
  says first that if X's version comes later, it will be replaced by this
  one.
- **Find or replace…** a file from anywhere (`replaceLibraryTrackFile`, as
  now).
- **Stop waiting** (the design of 13 Nov 2026, sync.md "Agreed, not
  built"): out of the shared library but marked as given up, not deleted;
  its places in playlists become Stops named for the track; if X comes
  back, its track and recording return in place of the Stops.
- **Delete everywhere** (X too), and **Only on this device**: as
  `confirmDeleteNotArrived` offers now.

### 2. This device was to send it and no longer has it

"It was to send this copy, but no longer has it" (`notHereLostHere`). With
a good copy here, 1.4.190 already sends that copy by itself (kept: only
this device can know its own copy is gone). Listed when there's none:
**Find or replace…**, **Stop waiting**, **Delete everywhere**.

### 3. A recording that won't come in

- A download that closed 37 Player, not tried again until Sync now
  (`DOWNLOAD_CRASHED_KEY`): **Try again**; **Convert it on another
  device** (says how: Library cleanup → Convert to the preferred format);
  **Not on this device** (Only what I choose).
- One that can't be stored here (a read-only file, `err.storing`): **Try
  again**, **Not on this device**.

### 4. Something this device can't send

- Its file can't be read (a folder used in place out of reach, a drive
  unplugged; "can't send …: its file can't be read on this device"):
  **Find the file…**, **Replace…**, **Remove from the shared library**.
- Too big for the server (413, `sharedTooBig`): **Convert…**, with the
  server's limit said.
- Artwork the library says it has that was never sent and isn't here
  (`sharedNoteArtNotHere`; the 188 in Safari, 3 Dec): **Read it from the
  recording** (Check library's step 7, for these tracks), **Forget the
  picture**.

### 5. Changed on two devices at once

- Playlists kept both ways, "Name (device)" ⚠ (`needsAttention`): **Keep
  this one**, **Keep the other**, **Keep both** (clears the mark).
- Possibly later: a track's details changed on two devices at once, where
  the merge kept the shared library's (`syncMergeFields`). The merge would
  have to note when that happens; **Use mine instead** would bring this
  device's back (History's Bring back, for one field).

## "Use the earlier recording": automatic, on this device only

kr37, 9 Dec: "It seems like 'Use the earlier recording' should be
automatic."

A device with no copy of its own waits for the new recording with nothing
to play, while a device with an older copy plays that meanwhile (2.9.002,
kr37's "Temple first - play at once", 5 Dec). So when a recording is
waited for, this device has no copy at all, and the shared library still
has an earlier revision of it, that earlier one is fetched and played
meanwhile, and the track reads "Playable here; the shared library's
version is on its way", as on a device that had it before.

- **Only on this device.** The shared library and its version don't
  change: it's still waiting for the new one, which replaces the earlier
  one when it arrives. Nothing is sent. So it can't go the wrong way as the
  takeover did.
- **Which earlier one:** the newest revision of that track, in the
  versions before, that the shared library has a file for (History's
  versions, `op=state&version=N`, gone back through until one is listed;
  the base, `sharedBase`, often has it already).
- **When,** to keep from downloading twice when the new one is only a few
  minutes behind: when someone presses for it (Play, ⏭, Get them now, a
  Choose), and otherwise once it's been waited for some time (an hour?).
  To decide.

## Device names, and telling devices apart

kr37, 9 Dec: "Should we be adding something unique to the names that
users give (unix timestamp for the moment the local library was created,
etc)?"

A device's name is its identity in the library (sync.md, "The device's
name is its identity in the library"): who has to send a recording
(`audioFrom`), whose copy a kept-both playlist is, whose logs, which
devices keep backups. Two devices can join with the same name, and nothing
stops it; then each can take the other's promises for its own (1.4.190
matches by name), and messages mix the two up. And the same device
rejoining under another name (the T470 as "Rz T470.com", 19 Nov) is a
stranger to its own promises.

- **Not the library's creation time:** a copied library folder carries it,
  and one device can hold several installs (a browser tab and its Home
  Screen app, `cfg.installs`).
- **Proposed:** (a) the join refuses a name another device in the shared
  library already uses (they're known from the versions' savers and the
  logs), and asks for another: cheap, and most of the gain. (b) Then, if
  wanted, a device ID beside the name: random, made the first time this
  library on this device joins, kept through leaving and rejoining, given
  anew when a copied folder is told it's another device
  (`askSharedDeviceCopy`). It travels beside the name (`audioFromId`
  beside `audioFrom`), and "this device was to send it" compares IDs,
  falling back to names for versions saved before. The name stays what
  people see.

## Automatic remedies, looked through (9 Dec)

Every automatic remedy in sync.md, google-drive.md and the code, by one
test: does it pick a winner on a guess? Those go to a person.

**Taken out, or to become a choice on the page:**
1. 2.4.002's "any device whose copy is the size listed sends it": taken
   out in 2.9.018. "Send my copy" replaces it.
2. Joining's case 2 (`sharedReconcileAudio`): "the shared library's copy
   never reached the server; this device's is kept and sent". The same
   guess, with no wait, at a rejoin or a copied library. To become: the
   shared library's kept, and this device's copy listed with "Send my
   copy". A small fix, before the page if wanted.

**Kept, but tightened:**
3. A folder library reusing a recording it finds in its folder
   (`sharedLinkKeptRecordings`): a file nothing points at, of exactly the
   size listed, is taken for the revision wanted. Size only, like
   2.4.002: an older copy of the same size would be labelled as the newer
   revision, and could then be sent under that revision's name. To link
   one only when the shared library's copy matches it (first and last
   64 KB, as joining compares, `sharedServerHead`). A small fix.
4. The named sender sending its own copy (1.4.190; kr37's five cases,
   6 Nov): kept, since only that device can know its copy is gone. Its weak
   point is the name, above.

**Kept as they are** (they ask already, keep both, or are plumbing a
person can't judge): the brake on big removals; a library that went back,
and Put up; Leave's questions and its taking back of promises; deleting a
track not yet arrived; playlists kept both ways; the merge's rules (the
same field: the shared library's; an edit beats a delete), which History
can undo; Drive's settling and empty-list checks; retries, holds and
waits; never sending a damaged file; the save brake; old windows.

**Shown on the page rather than given up on quietly:** the cases in 3 and 4
above, and "Sync isn't finishing".

## Order of building (proposed)

1. Done: 2.9.018 (no takeover by another device).
2. The two small fixes: joining's case 2, the folder link's check.
3. The page with groups 1 and 2 (moved from Library cleanup, with what's
   known and the choices), the Fix… links, and Stop waiting.
4. The earlier recording, automatic.
5. Groups 3, 4 and 5.
6. Device names: the join's check; the ID if still wanted.

## For kr37 to decide

- The section's name: "Sync cleanup", to match "Library cleanup"?
- The link's word: **Fix…** on every red line, or only where a person
  can do something more than wait?
- The earlier recording: fetched only when pressed for, or also after a
  wait (how long)?
- Device names: the join's check alone, or the ID too?
- Group 5's track details changed on two devices: worth noting at all?
