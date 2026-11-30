# Protecting libraries: plan (29 Nov 2026)

What happened, and why this plan: NOTES.md, the 2.8.002 and 2.8.003
entries (report 2026-11-29-211719-bc7517). In short: the droplet's disk
filled up, sync.php wrote its "latest" file empty and answered "no versions
at all", and kr37's Mac took that for a shared library someone had emptied.
Its merge removed 2,790 of its 2,794 tracks, with each one's link to its
recording; the recordings stayed on disk. Undo had nothing to undo: changes
that arrive from the shared library aren't Undo steps.

kr37's direction (29 Nov):

- "Most important is that we're learning from this and building in
  protections." Nothing goes in only to recover this one episode, unless
  it's useful from then on.
- "Local undo should enable us to roll back at least a little bit (a day?)
  even if the shared library is never available again."
- Not three ways to go back (Undo, the shared library's History, and the
  restore points first proposed): Undo itself covers it. "I'd drop the
  count of how many steps, but maybe extend out to a rolling 36 hours."
- No deletes kept indefinitely: they take space, would need cleaning-up
  options, and make 37 Player more complicated. 36 hours, then gone, on
  their own.
- A **track** is the whole thing, as a file on disk is: the recording with
  all its details and artwork. Bringing a track back means all of it.
- Whatever is learned about the droplet's shares applies to Google Drive's
  too: Drive matters as much, though kr37's own use has been the droplet.

## Steps

1. **Done (2.8.002, sync.php 2.8.002; 2.8.003).** The page never merges a
   shared library that went back (droplet or Drive: the check is in the
   page). sync.php checks every write, never writes over a version, falls
   back to the newest version kept, keeps 1 GB free against uploads.
   Recordings already in a folder library are linked again, not downloaded.

2. **Done (2.8.004). Undo covers what a sync brings in, for a rolling 36 hours.**
   - A change a sync applies here becomes an Undo step like any other,
     marked as from the shared library (History… → This device). Undoing it
     is a change of this device's, and syncs to the others, as any Undo.
   - Steps are kept for 36 hours, however many there are (no step count;
     today the last 30).
   - A track a sync removes is put aside as a delete's is now, in a folder
     library and in a browser's: its recording and its artwork kept, and
     its entry's details, so that an Undo brings back all of it.
   - Kept aside 36 hours (`UNDO_TRASH_MS`), where they are (no copies),
     then gone at the folder's next tidy (`FILES_GRACE_MS` stays a day: it's
     for what an interrupted write leaves).

3. **Done (2.8.004). Artwork brought back with the recording.** 2.8.003 links recordings
   found in the folder again; artwork the same way (on the Mac, every
   track's artwork was queued to download). Its log names a few it
   couldn't place, and why.

4. **Done (2.8.005). A brake on big removals.** A sync that would take more
   than 20 tracks from a device, or 5 or more that are a tenth of its, stops
   there and asks first (playlists: more than 10, or 3 or more that are half
   of them), saying how many, which version took them and which device saved
   it. Keep them, and put them back in the shared library; remove them here
   too (an Undo step); or decide later (not syncing until then). A device
   that holds part or only receives can't put them back: it says where to.

5. **Done (2.8.006; NOTES, "Google Drive: what can go wrong, and what
   happens").** Two fixes from it (the went-back message for Drive, and Free
   up space refusing a short list); then, with kr37's yes (30 Nov), two
   saves of one version on Drive (2.8.007) and a library that really went
   back: put this device's library up (2.8.008). Still proposed: joining
   while Drive's list is empty.
   As planned: **Google Drive's failure modes,** written down in NOTES with what
   happens in each: the version is the highest-numbered file in the
   library's state folder, so a listing that comes back empty or short
   (files trashed by someone, sharing changed, a Drive hiccup) looked to
   the old page like the droplet's empty "latest"; Drive's storage full
   (15 GB on a free account); a file only partly uploaded; the folder in
   Drive's trash.

Later, separately:

- Droplet shares behind a switch in All Settings; Google Drive the one
  offered.
- Library transfers over Wi-Fi (kr37's plan; the research is in NOTES).
  The rest of the Mac's recovery (its artwork, about 200 recordings) can
  wait for it.
