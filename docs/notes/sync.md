# Shared libraries (sync)

Moved word for word from NOTES.md on 30 Nov 2026 (desktop/PLAN-notes.md). Still to be reworked into this file's four parts (how it works now; decisions, and why; agreed, not built; tests), from these lines and from the entries tagged `sync` in docs/history/.

## Shared library sync (1.3.000 onward)

The full plan and history are in the project doc `shared-library-sync.md`. In short:

- **Server:** `sync.php` is plain PHP, with no framework or database. Libraries are joined by a secret code; the server stores only its hash.
- **Versions:** each library version is one JSON file, so history comes free. Saves are "only if still at version N" (`flock`); otherwise the server returns 409 and the app merges and retries. Audio and artwork are named `id.rev` and never overwritten.
- **Merging** is three-way: this device, the shared library, and the last-agreed base (IndexedDB `sharedBase`).
  - A change made in one place wins.
  - A track changed in both places merges field by field.
  - A playlist changed in both places: both are kept, with the device name added to the copy and a ⚠ mark.
  - Edited on one device, deleted on another: the edit wins.
  - A sibling merely moving is not an edit, so it never revives a deletion.
- **Guards against losing a library** (29 Nov 2026, after report 2026-11-29-211719-bc7517; `desktop/PLAN-protections.md`): a shared library that goes back is never merged (2.8.002); what a sync brings in is an Undo step, whole, for 36 hours (2.8.004); a sync that would take many tracks or playlists away from a device asks there first (2.8.005, the brake); two devices that both counted one Drive save as theirs are put right (2.8.007); and when later versions are gone for good, a device can put its library up after the version it had (2.8.008).
- **Engine:** the merge engine is the `SYNC-MERGE:BEGIN/END` block, pure functions with their own tests.
- **Transfers:**
  - Audio moves in the background, one window at a time: `navigator.locks`, with separate locks for down and up.
  - It waits while anything plays, because transfers made phones crackle. A track you press play on is still fetched at once, with one download per file at a time.
- **Keep syncing with the screen off** (phones and tablets): a setting that stays as set (`cfg.keepAwake`). While on, whenever there's something to send or receive and nothing is playing, a silent loop keeps the page awake, with progress on the lock screen. Playback stops it; it restarts the moment playback stops. The lock screen's pause holds it off until the app is next on screen or plays. When a track is paused part-way, the lock screen keeps the track ("Paused · Receiving 2 of 5"), and its play (or pause) button resumes the track.
- **Review changes:** a FreeFileSync-style overlay with arrows per row (send / take / skip). It holds back automatic syncing while open.
- **What's on this device** (1.4.007, `openSharedChoose`): the whole shared library as a tree with checkboxes and sizes; Albums open (▸) into their tracks, each ticked on its own with its size (1.4.068; ticked, a track comes with no playlist, which the selection already allowed: it's the set of folders, playlists and loose tracks); a track that comes with a ticked playlist shows ticked and locked, "comes with a playlist". Apply (`sharedApplySelection`) builds this device's document without what was unticked, marks what was ticked "take", and runs the review steps (`syncReviewRows`, `syncClassifyPartial`, `syncApplyDependencies`, `syncApplyReview`), so the engine is unchanged. On a full-sync device, unticking switches it to partial first, after asking. Settings → Shared library: **On this device: Everything / Only what I choose** replaces the Partial sync switch; with Only what I choose, **New playlists from other devices come here by themselves** (`cfg.autoNew`: before an ordinary sync, `sharedBringNewOnes` ticks what's new since last looked, by `sharedSeen`; turning it on marks everything current as seen). Opening What's on this device marks what's new as seen too (1.4.062: the count goes, the New marks stay for that visit), unless `cfg.autoNew` is on; before, only Apply did, and Apply needs a change, so "2 new" couldn't be dismissed. The New marks are bright green and beside the name (1.4.063): the small amber ones went unnoticed. Review changes is now only for Review mode; the "new" badge opens What's on this device.
- **Partial sync** (a "left sync", "Only what I choose" in the app):
  - **What it means, since this keeps being forgotten:** a LEFT JOIN with this device on the left. Everything on the device is also in the shared library; the shared library may hold more that this device doesn't. So once a partial-sync device is up to date, the shared library already has every one of its files, exactly as with a full-sync device. "Partial" only ever means the device holds less, never that the shared library does. Nothing on a partial device is device-only (that would be the old "On this device only" folder idea, never built).
  - Everything on the device syncs both ways.
  - New playlists from others arrive only when chosen in Review.
  - New tracks in playlists the device already holds arrive automatically.
  - Deleting offers three choices: Cancel / Remove from this device / Delete everywhere.
- **Missing tracks** are marked big and clear, saying where each one is coming from ("on its way from {device}" or "waiting for {device} to send it").
- **Upload size limit:** Apache 2.4.54+ refuses request bodies over 1 GiB by default (`LimitRequestBody`), answering 413. A 1.2 GB WAV hit it. Both sites' vhosts on the droplet have `LimitRequestBody 0` (confirmed 29 Oct 2026; see SYNC-SETUP.md). The app now stops resending a refused file until "Sync now" and says so in the status (1.3.045). A later improvement: send big files in pieces (resumable).
- **Mobile data:** treated like any other connection, because library integrity matters more. Only the join dialog warns about the size.

## From "Non-obvious decisions"

- **sync.php carries its own version** (`SYNC_VERSION`): set it to the app's version whenever sync.php itself changes, not otherwise, both in `SYNC_VERSION` and in the comment at the top of the file. The app shows it in Settings → Shared library; `php sync.php version` prints it.
