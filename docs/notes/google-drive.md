# Google Drive and other storage

Moved word for word from NOTES.md on 30 Nov 2026 (desktop/PLAN-notes.md). Still to be reworked into this file's four parts (how it works now; decisions, and why; agreed, not built; tests), from these lines and from the entries tagged `google-drive` in docs/history/.

### Google Drive: what can go wrong, and what happens (29 Nov 2026)

Step 5 of `desktop/PLAN-protections.md`: the droplet's loss of 29 Nov
(report 2026-11-29-211719-bc7517) gone through again for Google Drive, which
matters as much (kr37: "Whatever we're learning about the droplet shares, we
should look and see to what extent it applies to Google Drive"). How Drive
differs: there's no server of 37 Player's and no "latest" file. The version
is the highest-numbered file in the library's state folder, as Drive lists
it (`driveLatest`); a save adds the next number and lists again to see if
another device added it too (`driveFetch`, "state" POST). One Google account
per library, on every device (GOOGLE-DRIVE-SETUP.md, 5 and 6), so one
account's storage. Each case, and what happens now:

- **Drive's list comes back empty or short.** A hiccup, files put in Drive's
  trash by someone, the library's folder trashed (its files then count as
  trashed too), or a list made before the newest file shows in it. Before
  2.8.002 this was the droplet's empty "latest" exactly: version 0 or an
  older one, merged as if someone had removed everything since. Now the page
  never merges a library that went back (the check is in `sharedGetState`,
  for both kinds): nothing synced, nothing changed here, tried again at the
  next sync. Since 2.8.006 its message says, for Drive, to look in Drive's
  trash (`sharedFailWentBackDrive`), not that "something is wrong on the
  server". A folder in the trash, at the next start: "not a 37 Player
  library (or in the trash)". Restoring from Drive's trash (30 days) puts it
  right; a file deleted for good from the trash doesn't come back, and then
  the library really has gone back: still to decide what a device should
  offer then (see the last item).
- **Free up space… with a short list** (`driveTidyPlan`). It keeps the
  newest version it sees and files that the kept versions name; a file
  named only in a newer version the list missed, and older than the days
  chosen, would have been deleted for good (with "Current version only",
  every file but the newest's). Since 2.8.006 it deletes nothing when the
  newest it sees is older than this device's base (`tidyListShort`). A
  device that still has a file it finds gone sends it again in any case.
- **Drive's storage full** (15 GB on a free account, shared by every
  device of the library, since they're one account). A save is refused
  (403, `storageQuotaExceeded`: `driveFull`, "Google Drive is full", with
  the account); nothing is written, so there's no half-written version as
  on the droplet, and changes stay on the devices until there's room. Files
  put in Drive's trash by hand still count until it's emptied; Free up
  space deletes for good.
- **A file sent only in part.** Drive makes a file only when the last piece
  of a resumable upload arrives, or all at once (multipart); a dropped
  connection leaves nothing (an unfinished session expires after a week).
  If the answer is lost after the file was made, the page counts the save
  as failed, and its next sync finds that version, its own, as the newest
  and goes on; nothing lost. A recording found missing from Drive's list is
  sent again; one found there by name is not (`driveFindFile`), so a short
  list costs at most a second copy (the earliest counts).
- **Access.** 37 Player's access removed in the Google account, or six
  months unused: 401, "Sign in to Google" in the top bar, nothing changed.
  Signed in as another account: refused (1.4.124).
- **Two devices saving the same version at once, with Drive's list behind.**
  Each lists after adding its file; if neither sees the other's, both
  think they saved it. The earliest file counts (`driveEarliest`), so the
  other device's saved base names a document that isn't the shared one, and
  at its next sync its own changes would look removed by someone else and
  be taken away here. Rare (two saves within the seconds Drive takes to
  list a new file). Fixed in 2.8.007 (kr37, 30 Nov: "Yes, great"): a base
  this device saved keeps its file's ID (`own`), and each sync first asks
  which file counts for that version (`sharedDriveSettleBase`, Drive's
  "stateid"). Another file: the base goes back to the version before, which
  both saves came from, so the merge keeps both devices' changes; if that
  version is no longer kept, or the device holds only part (its base is its
  part), no base: merged as when joining, which takes nothing away. The
  same file, a minute after the save: settled, no more asking. sync.php has
  no such case (it saves under a lock).
- **Joining while Drive's list is empty** (no base yet, so 2.8.002's check
  can't help). An existing library would look new and empty: a device
  joining with tracks would send them up as version 1 beside the real
  versions, then at its next sync find the real newest and take its own
  tracks for removed (2.8.005's brake asks if they're many). Rare (Drive
  would have to list nothing twice running: the save's own check usually
  catches it). To the device it's no different from joining an empty
  library, and that's the trouble (kr37 asked, 30 Nov). Fixed in 2.8.009
  (kr37: "Yes, please add that"): with no base and no versions, a second
  question, whether the library's audio or artwork folder has anything
  (`driveHasFiles`); a new library has nothing there and goes ahead; one
  that has isn't believed: asked again, three times a few seconds apart,
  then nothing synced, and it says why (`sharedFailDriveNoVersions`).
- **A library that really went back** (files deleted for good, on Drive or
  on the droplet): every device that had a later version stays stopped
  with "went back". Since 2.8.008 it asks, and can put its own library up
  as the newest version, numbered after the one it had, so the others
  carry on (see 2.8.008).
