# Details travel alone: a recording is sent only when its sound changes

A plan, 9 Dec 2026 ("Cleanup 9k"). Nothing here is built; kr37 decides
the questions at the end first.

## Why

kr37, 9 Dec 2026, after his race test of 2.9.018 (reports
2026-12-09-162534-b63fc3, -162551-f09a6e: one title edited three times on
two devices, each edit a new 129 MB revision of the recording, sent and
received):

> I'm wondering about the whole "download your files for tiny meta
> changes" scenario. I wonder if it'd make more sense for text and meta
> changes to be sent in their smallest ways, and the local devices make
> their own changes? It's tricky - on one hand, I'd wish for the visible
> libraries on disk that a user can themselves copy in Finder/Explorer -
> that those would be up to date with meta changes in 37 Player, but
> syncing whole audio tracks for a few bytes of meta change seems
> wasteful too. I'm not sure what's best.

This plan keeps both: the files on disk stay current on every device, and
nothing big is sent for a few bytes of details.

## How it works now

- A track's **details** (title, artist, album, track number) are fields in
  the library, and travel in each version of the shared library at once.
  Its **picture** is a file of its own (`artRev`), sent on its own.
- The device where they're edited also **writes them into the recording**
  (`rewriteFileTagsIfPossible` → `blobWithCurrentTags`), unless it's in
  Playing's player (2.9.004), used in place, or too big. The picture goes
  in too.
- **Every write of a recording is a new revision** (`idbPut` gives the
  track a new `audioRev`, with this device as `audioFrom`), and a new
  revision is sent whole and received whole by every device. A title
  edit on a 129 MB teaching is 129 MB up from the editing device and
  129 MB down to each of the others. A big recording in Safari's storage
  (over 256 MB) and a desktop file over 500 MB aren't rewritten at all
  (1.4.187), so for those only the details travel already.
- When two devices edit the same track at once, each makes its own
  revision; one wins and the other is downloaded again (2.9.018 and
  2.9.019 made this safe, not cheap).
- **The readable names already work the way this plan proposes:** after
  every save, a folder library renames its own files to follow the
  details (`scheduleRecordingRenames` → `renameRecordings`), whichever
  device changed them. Nothing about a name is sent.

## The proposal

1. **A recording's revision means its sound.** It changes when the sound
   changes: an import, Replace file, converting, the Splitter, a recording
   repaired. Writing details or a picture into the file makes no new
   revision: a write of its own kind, like sync's own writes today
   (`syncWritingFiles`), that `idbPut` doesn't count as a new recording.
2. **Each device writes the details into its own copy,** the editing
   device and every device receiving the change alike: when a version
   brings new details or a new picture for a track whose sound it already
   has, the track is put on the list to write (`retagWaiting`, which
   already waits while the track is in Playing's player, and
   `retagWhenFreeSoon`), as the readable names are renamed now. 2.9.019's
   `tagMetaInFile` leaves a file alone that already says it.
3. **Only where someone can see the files** (to decide, below): a library
   kept as a folder (the desktop app, Chrome and Edge's folder libraries).
   In a browser's own storage nobody can see the files, and exports and
   backups already write the current details into what they give out, so
   those devices would skip the write: no reading a big recording into
   an iPad's memory for a title.
4. **What the shared library holds:** each recording as it was first sent,
   with the details it had then. A device receiving it writes the current
   ones in on arrival (folder libraries). The shared library is a
   transport, not a place people open; its recordings are still complete,
   playable files.
5. **Sizes:** a recording's `fileSize` in the library stays the size of
   the shared library's file (the sound's revision as sent). The size of
   this device's own copy, which its details change, is kept apart as a
   field of this device's (with the waveforms, `SYNC_LOCAL_TRACK_FIELDS`),
   and so is `fileTags` (what this device's file holds).

## What has to change with it

Everything that knows "the same recording" by its size or its bytes, since
two devices' copies of one sound would differ in their details:

- `sharedSameAudio` compares revision and `fileSize`: the revision alone,
  with the shared size, is right again once (5) holds.
- Check library's size step sets `fileSize` from the stored file: it sets
  this device's own size instead (and stops making other devices download
  again, the known side effect, sync.md "What this touches").
- A folder library's search for recordings it already has
  (`sharedLinkKeptRecordings`, exact size) and joining's comparisons
  (`sharedAdoptSameFiles`, `sharedReconcileAudio`'s case 1: the first and
  last 64 KB) compare **the sound's bytes**, past the details: for MP3,
  after the ID3v2 tag and before an ID3v1 or APE tag at the end; for M4A,
  inside `mdat`; FLAC, WAV, AIFF, Ogg and WebM by their own blocks. The
  tag writers already know where the sound lies (they copy it as it is);
  one helper, the sound's byte range, would serve them all. Without it,
  a device given the music by USB stick would download the whole library
  again (sync.md, "Joining with plain files keeps this device's copies").
- The TODO's folder-link fix (link only when the shared library's copy
  matches) uses the same helper.
- History and Bring back: a track changed only in its details no longer
  has a recording to bring back, which is smaller and simpler.
- Backups (`audioChangedSinceBackup`) already notice a rewrite by the
  stored file's own revision mark: unchanged.

## While devices run different versions

The library document doesn't change shape, so old and new pages share a
library during the update:
- an old page still makes a new revision for a title edit; new pages
  receive it as a new recording, as now;
- a new page's title edit reaches old pages as details only: their
  library shows it at once, their files keep the old details until their
  page is updated and writes them. Nothing is lost.
- an old page's Check library could still set `fileSize` from its own
  file: the known side effect, as now.

No conversion of existing libraries: every file already has its details
in it, and from the change on each device keeps its own current.

## Costs and risks

- **The sound's byte range for every kind** is the one real piece of new
  code, and it's where a mistake would cost a big download (a USB-stick
  join) rather than a wrong recording. MP3 and M4A first (nearly every
  shared library holds only these), the rest may fall back to downloading.
- **Writing on every device:** in the desktop app an in-place write is
  small (the details, then the sound copied on disk). In a Chrome or Edge
  folder library a rewrite reads the file whole through the page, as an
  edit there does now; once per change per device.
- **The 2.9.004 rule holds everywhere:** a track in Playing's player
  keeps its file until it has left it, on each device.
- **Files in the shared library carry old details.** Only a person
  opening the server's folder or Drive's folder directly would see that.

## What it removes

- Sending and receiving a whole recording for a title, artist, album,
  number or picture: the 129 MB race above becomes a few hundred bytes.
- Two devices' rewrites racing to be the shared recording.
- A phone or iPad uploading a big recording because someone tidied a
  title on it.

## Tests

- A title edit on one device: no recording sent; the other device's
  library has it at once and, in a folder library, its file too, after
  leaving Playing's player; in browser storage, the file untouched (if
  decided so).
- Both devices edit at once: one title wins, each writes it, nothing sent.
- A picture: its own file sent; written into each folder library's copy.
- A USB-stick join with files whose details differ: nothing downloaded.
- Check library on a device whose details differ: no download elsewhere.
- An old page and a new page in one library (`old.html`).
- reconcile, share, tagdisk, retagplaying, retagsame, sizecheck, relink,
  folderlib, copied.

## Order of building

1. The sound's byte range, MP3 and M4A, with its own tests.
2. Joining and the folder search compare sounds; the folder-link fix.
3. The per-device size and `fileTags`; Check library's size step.
4. Details and pictures written without a new revision, here and on
   receiving.
5. The other kinds' byte ranges.

## For kr37 to decide

- Write received details into the files only in folder libraries (the
  ones people can see), or in a browser's storage too?
- The picture written into each device's copy as well, or only the
  details (the picture travels and shows either way)?
- Version: the third number as usual, or a middle number, since a page
  from before it keeps sending whole recordings for edits?
- Before this or after it: "each stored recording records the revision it
  is" (sync.md, Agreed, not built), which (5) leans towards.
