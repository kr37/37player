# Import, files and conversion

How recordings come into 37 Player and what happens to them as files:
import, tags, what a track's file is, File conversion and the converter,
waveforms and loudness as they're measured, damaged files, Library cleanup
and Check library, Replace file, the Splitter, export. As of 2.8.011 (30
Nov 2026; shell 2.8.0). The words in brackets say where the full entry is:
a file in docs/history/ and the version or date to search for; "as-of" is
docs/history/as-of-2026-11-30.md, which has what NOTES.md said about files
until this file was written ("Import, files and conversion").

## What this touches

A change here can reach these; read the other file's part first.

- **Playback** (playback.md): loudness and waveforms are measured here
  (`analyzeAudio`, `measureTrackLoudness`), and a track's kind decides how
  it can be turned up (an MP3 by its frames, the rest through Web Audio).
  What this device can play (`checkPlayableHere`) decides whether a track
  gets the can't-be-played dialog instead of silence. Converting and
  making waveforms wait while anything plays, by the switch that also
  holds sending and receiving (`standardizeOnlyWhenIdle`). The Splitter's
  pieces copy the original's loudness.
- **Sync** (sync.md): a shared library holds only MP3 and M4A, whatever its
  settings (`trackMatchesPolicy`), and the importing device converts; the
  format settings travel in the document (`syncMergePolicy`); `fileType`
  travels with the file (`SYNC_AUDIO_FIELDS`) but isn't a person's change
  (`SYNC_MEANING_TRACK_SKIP`, and `meaning_track` in sync.php). A file
  waiting to be converted isn't sent (`convertSoon`); a damaged one is
  never sent (`audioLooksWrong`). Re-tagging a file gives it a new
  revision, so it goes to the shared library again. Check library's size
  step rewrites `fileSize`, which sync compares. Sending and receiving
  wait while any file picker is open (`pickFiles`, `pickerHeld`: the
  "picker" hold, `sharedHoldSet`). A library this device only receives,
  like a followed offering, takes no import, restore or conversion: each
  door says so (`readOnlyRefuses`, `convertTracks`; 2.12.013).
- **Libraries** (libraries.md): Use in place, Copy and Move are an import
  (`desktopImportFolder`, `placeIntoLibrary`); a recording's readable name
  follows its details and its extension its content (`recordingExtFor`); a
  file in the converter's queue or being sent isn't moved (`canMove`,
  `trackFileReaders`); kept originals live under `originals/` in a folder
  library; Copy to another library converts what a shared library can't
  hold (`applyIncomingCopies` → `convertAfterImport`), and so does a
  drag in from another library (`bringInRun`). With Move, the
  review says what goes to the Trash, and the files it finds already in
  the library (`dedupe-skip`) go too (`pendingPlaceImport.dupes`, 2.10.000),
  so that test must stay byte for byte: never a guess from names or sizes.
- **The desktop app** (desktop-app.md): big files are `DiskBlob`s read
  where they lie; the converter reads them through the shell's address
  (`lazyInput`); tag writes copy the sound on disk (`fs_append_range`);
  the shell types what it serves by the first bytes, and a recording whose
  name and content disagree is played through a `/.p37type.<ext>` tail.
  Files opened with the app ("Open with") come in through the shell.
- **Platforms** (platforms.md): WebKit's browser storage storing slices
  wrongly (`webkitOwnBytes`, `putRewrittenAudio`), no WebAssembly SIMD on
  older WebKit (the converter's build), macOS 12's WebKit and WebM, what
  a phone can decode whole.
- **History and Undo** (history-and-undo.md): a split replacing a playlist
  entry is one Undo step; Replace file can be undone (the old recording
  comes back); Undo puts a track's `fileType` back with its file
  (`UNDO_FILE_AUDIO`).
- **Screens** (screens.md): the status bar's jobs (`activeOps`), dialogs
  that wait their turn (`showWhenFree`), Library → Table and its Convert,
  Settings → File conversion and Library cleanup, the Splitter's page; the
  rows' small pictures (`getArtworkThumbUrl`) are drawn from the artwork
  stored here.
- **Backups** (backups.md): the Native export is a .37p; a re-tagged file
  is noticed by its size.
- **The start** (screens.md, "Redraws"): what this device can play, the
  converter's fetch and conversions left unfinished run from the start's
  list (`startJobsRun`), after the first press or 20 s (2.9.046).

## How it works now

### What can come in

- **Audio:** `AUDIO_EXTENSIONS`, everything browsers play plus what the
  converter decodes (WMA, ALAC, AC-3, DTS, WavPack, TTA, CAF, MP2,
  RealAudio…; each checked to import and play, 21 Oct 2026; since 2.10.007
  also RF64, DSD, Musepack, TAK, Shorten, .m4r, GSM, QCELP, ATRAC, MLP,
  TrueHD and NIST SPHERE, kr37 17 Dec 2026: "any file that ffmpeg can make
  playable", by the extension, never by ffmpeg looking; RF64, MLP, TrueHD,
  .m4r and GSM checked by moreformats.js, the rest trusted to ffmpeg's
  decoders). **Video** (`VIDEO_EXTENSIONS`): asked about; the sound is taken
  out (AAC or MP3 copied as it is, anything else to the preferred format),
  the picture not kept. In a folder on disk (the desktop app) a video goes
  by its name (`placeListFiles`; before 2.10.007 an .mp4 came in whole as a
  recording), is read where it lies (`converterInput`), and is offered once
  the import is done, the folder held until then (`placeHeldRoots`); it's
  never referred to, copied, moved or put in the Trash. Both feed the pickers (`IMPORT_ACCEPT`). Audio is picked by
  extension, never by type (a `.m3u8` reports itself as audio).
  [1.x · 21 Oct, "What can be imported"; 1.x · 1.3.054]
- **Playlists:** `.m3u8` (and other playlist files), `.xspf`
  (`playlistFromXspf`) and Music.app's library XML
  (`playlistsFromMusicLibraryXml`) become playlists; so, if chosen, does
  each folder (`folderPlaylistPlans`, ordered by track number). A folder
  chosen again refreshes the playlist it made (Replace in the review, or
  Skip, or Import as new). Look for new files hands over only the files
  the library doesn't have, so there the playlist is added to (2.12.032;
  replaced, it was left with only the new ones): each new track where an
  earlier import left a Stop for its file, else at the end.
- **Artwork:** a folder's cover image; the artwork pickers
  (`ARTWORK_ACCEPT`) take `image/*` and the extensions by name, since some
  pickers hide a .gif otherwise. [1.x · 1.4.166]
- **Artwork is kept small** (2.9.057, kr37, 12 Dec 2026: "artwork needs to
  be shrunk at import", about 1000 px "with decent compression on a
  jpeg"): a picture over `ARTWORK_SMALL_BYTES` (300 KB) coming in from a
  file's tags, a folder's cover, Edit (one track or several) or Replace
  file is stored as a JPEG at most `ARTWORK_MAX_PX` (1000 px), quality 0.85
  (`artworkToStore`, `shrinkArtworkBlob`; kept as it is if that isn't
  smaller). One that came from the recording's own tags is then written
  back into the recording, one at a time (`artworkRetag`). Native archives,
  backups and received artwork are stored as they are. A whole album with
  a 15.6 MB picture in every recording had made each start 2–4 s on a
  Center's iPad (reports 2026-12-12-174340-07dcb1, 2026-12-13-004012-dd206d).
  [2.9 · 2.9.057]
- **A .zip:** each track is a slice of the .zip (`readZipEntriesFromFile`);
  on WebKit it gets bytes of its own before it's stored (below).

### The ways in

- **Library's Import / Export:** Files, a .zip or a folder, or a drop on
  the Library tab (`takeDrop` reads a dropped folder through
  `webkitGetAsEntry`, sub-folders included, in path order with numbers
  compared as numbers) → `bulkImportFolder` → `analyzeFolderImport`
  (looking through, below) → the review → `commitFolderImport`.
  [1.x · 1.4.035, 1.4.155]
- **Edit Playlists' and Playing's drop zones, and pastes:** `importFiles`
  puts them straight into the playlist, no questions, duplicates and all;
  they're copied into the library. Dragged files keep the order the file
  manager gave; picked ones go by track number. [2.0-2.4 · 2.0.004]
- **A .37p or .zip, or a folder, that 37 Player made:** it works out
  whether it's a native archive (a backup or Native export, merged as
  backups.md says) or a portable export, whose silence and stop files
  become silences and stops again.
- **The desktop app's Choose a folder…:** Use in place, Copy or Move
  (libraries.md). Only that import can be in place. Its **Choose audio
  files…** (shell 2.11.0) offers Copy or Move for the files chosen, by
  path; dropped files are copied in by their contents. [2.11 · 2.11.000]
- **A file that can't be read isn't one that can't be played** (2.12.031;
  report 2026-12-14-184619-fd1c4f): the desktop app takes a file by
  reference, so nothing had read it when its analysis failed, and it was
  kept as a format to convert. `importReadCheck` asks for its first bytes
  before anything is stored (`fileCantBeRead`); one that gives none is
  skipped and counted, never a track, under Use in place, Copy and Move
  alike. The summary says where they are and to import from the folder
  again (`importUnreadLine`; on a Mac, where macOS keeps an app out of a
  folder), and the log has a line. Check again leaves a track whose file
  can't be read just now as it is. Skipped, not kept and marked as kr37
  first agreed on 23 Dec 2026: a kept one would go to a shared library's
  other devices with no sound and its file's name. Told that, he agreed
  to skipping the same day.
- **Opening files with 37 Player:** "Open with" on a computer
  (`manifest.webmanifest`'s `file_handlers`, Chromium), Android's Share
  (`share_target`, kept by `sw.js` and read by `takeSharedFiles`), and the
  desktop app (macOS lists it for audio as an alternate, never the default;
  Windows and Linux pass paths on the command line;
  `desktopOpenedFilesStart`, `desktopTakeOpenedFiles`). `openWithFiles`
  asks Play it now (`openFilePlayer`: a player of its own, the library
  untouched) / Import / Play and import (`playAfterImport`). Not on iOS,
  iPadOS, Safari or Firefox. [1.x · 1.4.023; 2.6-2.7 · 2.6.000]
- **An offering** (2.11.038): Import / Export → Open an offering, or its
  link opened in a browser, copies someone's playlists into a Received
  folder, their recordings arriving afterwards (`offeringImport`;
  google-drive.md, "Offerings"). Tracks still coming from one aren't
  listed as missing audio (`tracksWithMissingAudio`).
- **Every file picker goes through `pickFiles`** (2.8.015): an `<input>`
  made in code is put in the page's body, hidden, and kept there until it
  answers or is cancelled, since WebKit could collect one that was only
  held by its open picker and the choice went nowhere (kr37's MacBook
  during a catch-up, 2 Dec). The three inputs in the page's own markup
  (`importFile`, `bulkFolderInput`, `restoreFolderInput`) are passed in
  and keep their own change handlers; the artwork pickers and Settings →
  Backups' Check my backup files use `pickFiles`' own input, since a
  dialog or a section redrawn every 4 s can replace theirs under an open
  picker. A picker counts as closed on its answer, a cancel, the window's
  focus coming back after it was lost, or a press in the page; with no
  answer `PICKER_LATE_MS` after that, it's taken as cancelled
  (`onNothing`), and a later answer still goes on (older WebKit has no
  cancel event). Chrome's folder chooser and the desktop app's own
  (`fs_root_choose…`) go through `pickerHeld`. While any is open, sending
  and receiving wait (sync.md, "Holds by name"). Replace audio file
  (`replaceLibraryTrackFile`) settles on Cancel too. [2.8 · 2.8.015]
- **The log:** every import picker writes "import: the picker for …
  opened", then how many files were chosen or that nothing was (and why,
  if it was taken as cancelled); the other pickers the same with
  "picker:" (`pickFiles`, `pickLog`, `importPickLog`); drops and pastes
  log how many arrived. Counts only, never names. [2.6-2.7 · 2.7.039;
  2.8 · 2.8.015]

### Looking through, and the review

- **In the review's order:** the files are gone through sorted by path, as
  the review lists them, whatever order the browser gave (WebKit didn't
  give them by folder), so a Stop part-way leaves the first folders
  complete. [2.11 · 2.11.009]
- **What's already here:** a file the same size as a track is compared a
  piece at a time (`sameFileBytes`, 4 MB of each, stopping at the first
  difference). The very same file is left out; if that track has no
  artwork, the picture this one brings can be added. A file named like a
  track here but different has its tags read and its length taken from
  its header (`getDurationViaAudioElement`), so the review shows what it
  would become; a very different length (over twice, or under half)
  marks it as another track, imported without asking. A track of that
  name whose recording isn't on this device is said so, and one of the
  file's album (`sameAlbumName`; none is no match) and of its size, or
  its length within 2 s or 1% (`aboutSameLength`), is taken first and
  starts at Replace, one file to a track; the rest start at a separate
  track (kr37, 25 Dec 2026: "Dedication is often 1 verse or 2 verses,
  and could very often be similar length"). Replaced by a file of exactly its size, it keeps
  its details and its version mark (`fillTrackAudio`), so a shared
  library neither sends nor fetches it. [2.13 · 2.13.035] **Nothing is
  decoded before the review:** the waveform and loudness of a file that
  comes in are made after Import (report 2026-12-10-231334: a folder of
  long teachings, all named like tracks a library listed, took 20-30
  minutes to reach the review, 25-50 s each). [2.5 · 2.5.037; 2.9 · 2.9.045]
- **The looking-through can be clicked away:** it goes on in the status
  bar ("Checking what to import: n of N…", `analyzingBar`), and clicking
  the bar brings the dialog back. Stop ends it with nothing imported.
  [2.0-2.4 · 2.2.037]
- **Before it, in the desktop app, the folder is listed** through the
  shell (`placeLookThrough`, `placeListFiles`; Import → Choose a folder…
  and Look for new files), which on a very large folder or a slow drive
  takes a while: its dialog names the folder (the path wrapping), counts
  the folders looked through and the files found as it goes (there's no
  total until it's done), and has Stop; clicked away it goes on in the
  status bar, and a click there brings it back. Stop ends it at once,
  whatever the disk is doing, with nothing imported and the folder
  forgotten; the walk itself ends at its next step. At its end only its
  own dialog is closed, and what follows waits for one opened meanwhile
  (kr37, 19 Dec 2026: "Could we have a status bar for Import's analyzing
  stage? … I thought it gave up when I clicked away"). Its end is always
  said: nothing to import is a dialog of the app's (`placeSayNothing`: the
  folder, the folders looked through, what couldn't be read), a folder
  that can't be listed at all says why; a cover or playlist that can't be
  read is left out and counted, not the end of the look (2.11.030). A
  browser has the folder's list from its own chooser at once. Covers and
  playlists are read as they're met (`placeFileAt`: every picture under
  64 MB), so a folder of pictures is slow to look through (TODO.md).
  [2.11 · 2.11.029, 2.11.030]
- **The 10-minute revert waits for it** (report 2026-12-10-204037: 18
  long teachings took about ten minutes to look through): no return to
  Playing while a folder is looked through, a full 10 minutes for the
  review once it opens, and if those run out, the review is put aside and
  comes back on Library or Edit Playlists (screens.md, "The 10-minute
  revert"). Its commit looks the tracks and playlists it found up again
  by their IDs, since the library may have been read again meanwhile.
  [2.9 · 2.9.043]
- **The review:** what will come in, the playlists (all / only complete /
  none when some lack audio). Stop during the import offers to carry on,
  or to finish with complete, all or no playlists. Stop takes effect only
  between files. A full device ends the import at once (`isQuotaError`),
  and the import always ends by closing its dialog and saying what
  happened. [1.x · 1.4.035]
  Beside a same-named file both recordings can be played
  (`reviewListenCell`): one player (`reviewAudio`), not evened out,
  Playing's left alone; it pauses when the review is put aside, and
  reads a refused recording again, twice at most. [2.13 · 2.13.036–039]
- **Dialogs nobody asked for just then** (the summary, conversion
  failures, unplayable files) wait until no dialog is open
  (`showWhenFree`, `myModalTurn`), and work finishing closes only its own
  dialog (`closeOwnModal`). [2.0-2.4 · 2.2.028]
- **After the import:** each track's waveform, length and loudness are
  measured (below); files the settings convert are queued
  (`convertAfterImport`); with Don't touch my files, other kinds are asked
  about (`askAboutKeptKinds`, below).

### Tags

- **Read at import** (`readTagSet`): MP3 through the tag writer's own
  parser (`parseId3Block`: ID3 v2.2 to v2.4, unsynchronisation, extended
  headers, v2.4 frame flags; TPE2 when TPE1 is empty; the front cover
  among several pictures; then ID3v1, with v1.1's track number, for any
  field still empty), M4A, FLAC, Ogg (Opus, Vorbis), WAV and AIFF chunks,
  WebM. [2.0-2.4 · 2.2.034]
- **The five fields 37 Player manages:** name, artist, album, track number,
  artwork. A field is written into the file when it has been changed in
  37 Player since the file was last in step with the library, or when the
  file has no value for it; otherwise the file's own value stays
  (`effectiveTagMeta`; `track.fileTags` is the library's values at that
  last point of agreement). Every other tag and picture in the file is
  kept.
- **Written after an edit** (`rewriteFileTagsIfPossible` →
  `blobWithCurrentTags` → `writeTagsForKind`), for the kinds with a writer
  (`TAG_WRITABLE_KINDS`: MP3, M4A, FLAC, Ogg, WAV, AIFF, WebM). The sound
  is never decoded or re-encoded: each writer builds the new file from the
  new details and slices of the old one. The Library is redrawn after, for
  its Size and Bit rate (2.9.058). The format is found from the
  first 40 bytes, so a file with no writer is never read.
  - **In the desktop app,** an MP3, M4A, FLAC, WAV or AIFF read where it
    lies stays there: the result is a `JoinedBlob` (`joinedFile`) and the
    shell copies the sound on disk (`fs_append_range`) into a `.p37part`
    renamed onto the file. Ogg and WebM are read whole.
    [2.5 · 2.5.035, "New details are written"; 2.5 · 2.5.038]
  - **Not while its track is in the player** (2.9.004): the track in
    the main player (playing, or paused partway) or made ready ahead
    while still next (`trackInThePlayer`) keeps its file. Its details are saved at once;
    the file is written a few seconds after another item starts or the
    track ends (`retagWaiting`, `retagWhenFreeSoon`). In memory only: if
    37 Player closes first, the next edit or an export writes it. In
    WebKit's browser storage, replacing the file took the player's copy
    with it and the track ended early (report 2026-12-07-035308). The
    previews and other windows aren't counted. [2.9 · 2.9.004]
  - **Not written:** a recording used in place (its details live in the
    library and go into exported copies); a desktop file over
    `BIG_FILE_BYTES` (500 MB); a recording over `BIG_REWRITE_BYTES`
    (256 MB) in WebKit's browser storage. The library's details, a
    folder's file names and exports are current; other players reading the
    file see its old details. [1.x · 1.4.187, "Very big recordings";
    1.x · 1.4.199]
  - **Nor when the file already holds these details** (2.9.019,
    `tagMetaInFile`): title, artist, album, track number and picture
    compared with the file's own, and if nothing differs it's left as it
    is, with no new revision. In a shared library every rewrite is a new
    revision sent whole, so a recording received with the details already
    in it (the same title chosen on another device) isn't rewritten and
    sent back. Exports and converting still write. [2.9 · 2.9.019]
  - **In WebKit's browser storage,** `putRewrittenAudio` reads the new file
    into one piece before storing it, reads it back, and puts the old one
    back if it's wrong (platforms.md). [1.x · 1.4.016]
  - **No repair of M4As damaged by the writer before 1.1.089** since
    2.9.047: every such file had been repaired, and only 37 Player's own
    writer of September 2026 made them (kr37, 11 Dec 2026: "Every file that
    was damaged by that has been fixed"). [2.9 · 2.9.047]
  - The new file is a new revision: a shared library gets it again.

### What a track's file is

- **`track.fileType`** is the kind found inside the file
  (`sniffAudioFormat`: "webm", "opus", "m4a"…), set at import and Replace
  (`fileNameAndKind`, `setTrackFile`), by a conversion, and by Check
  library for a track without it (`recordTrackKind`). The file's own name
  stays as it was. `trackExt` (`fileType`, else the name's extension) is
  what Table's Type, the convert lists, the format rules, the Splitter and
  the converter go by (`trackSourceName`). Undo puts it back with the file.
  [2.5 · 2.5.059, "What a track's file is"]
- **Extensions from content:** a recording written under a readable name
  takes the extension its first bytes show when name and content disagree
  (`recordingExtFor`, `extensionFor` knowing WebM, Matroska, AIFF and
  Opus); a file coming in by import or Replace gives the track its name
  with the content's extension (`fileNameForContent`); every blob address
  gets the content's type (`typedAudioBlob`). [2.5 · 2.5.048]

### What this device can play

`PLAYABLE_SAMPLES` holds a tiny sample of each kind not every device plays
(WAV, AIFF, FLAC, Ogg Opus, Ogg Vorbis, WebM Opus; about 17 KB).
`checkPlayableHere` loads each from memory in a hidden, muted player:
once on a device, from the start's list while nothing plays (if something
does, the notice board calls it when it has stopped:
`playableCheckAtStart`; screens.md, "Redraws"), again only when `playableHereKey` changes (the
user agent, the shell's version, and the Mac's system version from shell
2.7.8), or from Check library. The answers are kept per device (localStorage
`37player.playable`) and logged. A track of a kind this device can't play
counts as unplayable here (`trackCantPlay`), so playing it brings the
can't-be-played dialog with Convert, before any silence; nothing is written
into the track, since another device may play it. Each start also logs what
the player says it can decode (`logPlayableFormats`), which isn't trusted:
macOS 12's WebKit says "probably" to WebM Opus and plays it silent.
[2.6-2.7 · 2.7.013; 2.5 · 20 Nov, "The silent WebM, settled"]

### File conversion (the settings)

Settings → File conversion (`formatPolicy`, stored in `root.formatPolicy`,
shared as `doc.policy`, so both settings below are the shared library's;
one note above both says so, `fmtSharedNote`). The explanation and When
are in an info box, each setting in a box of its own (screens.md, "A
page's layout"; 2.9.077):

- **Preferred format** (`preferredFormat`, `FORMAT_PRESETS`): Standard, MP3
  192k, 44.1 kHz, stereo (the default); Best for Apple, AAC 192k; Very
  small, MP3 96k; Custom. FLAC isn't offered any more; a library that chose
  it keeps it, except a shared one, which gets Standard. MP3 is constant
  bitrate (`-abr 0`) so seeking is exact. "Highest quality for lossless
  files" (`losslessHigh`, off) makes a lossless source MP3 320k or AAC 256k
  (`losslessTarget`).
- **Which files** (`when`): **Make every file playable everywhere**
  (`reduce`, recommended and the default): anything but MP3 and M4A
  (`UNIVERSAL_KINDS`, kinds by `FILE_KINDS` and `fileKindOfExt`) is
  converted as it comes in, a kind never met before included. **Don't
  touch my files** (`untouched`): nothing changed, however big. **Choose
  the rules**: the kinds kept (`rules.keep`; the preferred format's own
  always), bitrate above, sample rate or channels other than the preferred
  format's. The section says what the settings would convert in the
  library now, with Convert them now.
- **A shared library holds only MP3 and M4A, whatever its settings**
  (`trackMatchesPolicy` with `sharedConfig() || joiningShared`): an import
  or a copy into it converts the rest. Receiving devices are never asked.
- **What converts by itself:** imports, splits and copies, never what's
  already in the library. A file a browser can't play is always
  converted, under any setting (its original kept). Apple Lossless is
  converted at import wherever it's imported, even where it plays
  (`isAppleLosslessFile`, `alacImported`). [2.0-2.4 · 2.3.003]
- **Don't touch my files, after an import with other kinds:**
  `askAboutKeptKinds` offers Convert (this once) or Leave as they are, with
  "Convert such files from now on" and "Don't ask again in this library"
  (`noAsk`).
- **Becoming shared:** `shareCheckConvert` offers this device's tracks of
  other kinds for converting first ("Convert, then share" / "Share as they
  are"); the join waits, so each goes up once.
- **Convert by choice:** Table's and Browse's Convert (`libConvertDef`)
  converts the selected tracks whatever the settings say, except those
  already in the preferred format by what's inside
  (`askedConvertIds`, kept as `convertAsked`). Also on Playing's banner and
  in a track's details (Convert it now).
- [2.5 · 2.5.060, "Every file playable everywhere"; 1.x · 1.3.054;
  2.5 · 2.5.059, "Convert, by choice"; 2.6-2.7 · 2.6.004]

### The converter

- **ffmpeg.wasm 0.12.10, built without SIMD** (`scripts/get_ffmpeg.sh`
  fetches it from the repo's release `ffmpeg-core-0.12.10-nosimd` and checks
  it; about 26 MB in the site's `ffmpeg/`, not in git). A device downloads
  it quietly ahead of need (`fetchConverterWhenIdle`, `ensureConverter`;
  not while anything plays or offline: the notice board calls it then)
  and keeps it in the first library's state (record `converter`), so it
  works offline. One that won't compile is fetched again, once a session
  (`converterRefetched`). About names its version (`aboutConverterLine`).
  [1.x · 1.3.049, "Without SIMD"; 2.0-2.4 · 2.2.031]
- **It runs in a worker** built from inline source (`converterWorkerMain`),
  asked one question at a time (`converterAsk`), reading its input in
  place (WORKERFS). In the desktop app a file on disk goes to the worker
  as an address (`converterInput`), and `lazyInput` serves ffmpeg's reads
  4 MB at a time with synchronous Range requests; if the first probe
  fails, `converterLazyOff` and the file is read whole, and the playback
  log says which. The output is held whole until stored.
  [2.0-2.4 · 2.2.039]
- **One queue** (`convertTracks` → `runConvertQueue`), one window at a time
  (lock `37player-convert`). It waits while anything plays
  (`convertShouldWait`, `playingLately`) when "During playback" says so,
  on the notice board with no timer (`convertWaitForPlaying`; Stop takes
  it off, `convertWaitStop`); a conversion under way when playing starts
  is dropped (`convertWatchPlaying`) and done again. The setting changed
  tells both (`duringPlaybackChanged`). [2.9 · 2.9.055] The converter starts
  afresh every 8 files (`CONVERTER_FRESH_EVERY`) and after each big one; a
  file it crashes on is tried once more with a fresh one. A question that
  hears nothing for 2 minutes awake (`CONVERTER_SILENT_MS`, `converterWatch`,
  `awakeNow`: a computer asleep isn't counted, 2.9.022) is
  given up: the file is passed over, kept for the next start
  (`CONVERT_RETRY_KEY`), and only if it stalls again is it said it
  couldn't be converted. [1.x · 1.4.024; 2.6-2.7 · 2.7.003]
- **The queue carries on** after a reload, a switch of library or a crash
  (state record `convertQueue`), from the start's list, right after
  the converter (`convertResumeAtStart`; a minute's wait until 2.9.047:
  kr37, "more important to do if there are conversions waiting"); Stop
  ends it. [1.x · 1.4.099; 2.0-2.4 · 2.2.010; 2.9 · 2.9.046, 2.9.047]
- **The result** (`converterConvert`, `applyConvertedAudio`): tags and
  picture carried over (`-map_metadata`), the library's details written
  in, `fileType` set, a new revision. A lossy preset leans the file to
  44.1 kHz stereo.
- **Originals:** a conversion keeps the original under `orig:<id>` (on this
  device only: not synced, not in backups; in a folder library under
  `originals/Artist/Album/`, `recordingNameOpts`). At the end of a run "Keep
  the originals?" is asked once, with their size (`showKeepOriginals`);
  with Don't touch my files they're kept without asking. A track used in
  place keeps its original where it is. A Portable export can take a kept
  original; Library cleanup can discard them. [1.x · 1.3.053;
  2.5 · 2.5.060 (8)]
- **Long recordings** (`trackIsBigFile`, `convertByLength`; kr37, 11 Dec
  2026, 2.9.050: "I'd go with 4 hours all around"): in a browser, on any
  device, a recording over 4 hours (`BIG_CONVERT_SECONDS`), or one whose
  length isn't known yet and is over 2 GB, isn't converted by a conversion
  37 Player starts itself (`convertTracks(ids, {auto: true})`). It goes by
  length because the converter reads its input in place (WORKERFS, since
  1.3.049) and holds only the converted file until it's stored: a 192k MP3
  is about 1.4 MB a minute, 4 hours about 350 MB. kr37's iPad (iPadOS 26)
  converted a 637.7 MB WAV and a 1.35 GB, 255:47 one from Library cleanup
  without trouble (report 2026-12-11-193853-433c16). The 500 MB of 2.2.010
  (`BIG_FILE_BYTES`) came from the desktop app reading its input whole,
  before 2.2.039; 2.9.048's 1.1 GB for a computer's browser went by size on
  the same mistaken idea. Asked for by a person, they get a warning first
  (`convertLongBody`: the converted file held in memory, the device may
  stop responding or 37 Player close, "just open it again"; one at a time;
  not during a session) with Convert anyway / Convert only the shorter ones
  / Cancel, remembered for the session (`convertBigOk`). A carried-over
  queue never takes one up by itself. In the desktop app, where the
  converter reads from the disk (`bigFilesConvertFromDisk`), files of any
  size or length convert like any other, without the warning; if its
  webview can't read that way, it reads the file whole, so there a file
  over `BIG_FILE_BYTES` that nobody was asked about is left alone
  (`converterBigUnasked`, the warning `convertBigBody`).
  [2.0-2.4 · 2.2.010; 2.5 · 2.5.001; 2.9 · 2.9.048, 2.9.050]
- **Meanwhile:** a file waiting to be converted isn't sent to a shared
  library, only its result (`convertSoon`, `convertQueue`). kr37, 15 Dec
  2026: "if any file is due to be converted, then don't send it up yet, as
  long as there are no obstacles to converting": a file not converted
  by itself (over 4 hours, the converter not to be had, a failed
  conversion) goes up as it is. A file being converted isn't
  moved to its readable name (`canMove`, `trackFileReaders`), which once
  made a conversion fail with "reading the file: HTTP 404".
  [2.6-2.7 · 2.6.001]
- **Library cleanup → Convert to the preferred format** lists what the
  settings would convert, each with a box to choose it (`cleanupConvertSel`):
  Convert selected (n) and Convert all N (`renderCleanupConvert`,
  `fmtEffectList`). The status bar's converting line has Settings and Help
  after Stop (`convertBarLinks`). [2.0-2.4 · 2.2.009, "From the Mac mini";
  2.0-2.4 · 2.2.038]

### Waveforms, length and loudness

- **At import** `analyzeAudio` gives the length, the waveform
  (`PEAK_BUCKETS`, 720 numbers) and the loudness. It reads a piece at a
  time (MP3, WAV, AAC in M4A, FLAC, Ogg, WebM: `PIECEWISE_KINDS`) when the
  file is too long to decode whole on this device (`tooLongForWholeDecode`;
  on a phone or tablet, any MP3 or WAV), and always in the desktop app
  (`desktopPiecesFirst`). What won't decode here goes through the converter,
  two minutes at a time (`analyzeWithConverter`). Failing all that, the
  waveform is a flat stand-in (`isStandInPeaks`: 0.15 all along, or fewer
  than two numbers) and the loudness is marked failed.
  [2.5 · 2.5.035, "Less of a recording in memory"]
- **The length is held against the recording's own** (2.12.019):
  `analyzeAudio` takes what `measureAudio` read and, for a whole decode or
  a reading in pieces, compares its length with the file's own
  (`recordingOwnLength`: an .m4a's sound track, its sample table and edit
  list; a WAV's data; AIFF's, FLAC's and Ogg's sample counts; a WebM's
  Duration; an MP3's Info/Xing/VBRI header only when its byte count is the
  file's, else its frames counted, as plain AAC's are). Where they differ
  by more than a second or 1% (`lengthsDisagree`), the file's length is
  kept and the waveform spread over it; the background log says so.
  Counting frames reads the whole file, so only a whole decode does it
  (the file was just read); in pieces only a header counts. A compressed
  WAV or AIFF-C, FLAC in Ogg, and a WebM without Duration say nothing,
  and the decoder's length stands. A reading in pieces takes its own count
  over the player's (2.13.002), and where only the player can say (a
  stand-in), its 0 still means it can't play here but the file's own length
  comes first (`recordingLengthAsSaid`). Found by a friend's album of
  iTunes .m4a files stored at exactly double: Safari's player on an iPhone
  or an iPad says double for them (platforms.md, "The iPad and the
  iPhone"). [2.12 · 2.12.019; 2.13 · 2.13.002]
- **Tracks without a loudness** are measured in the background, one at a
  time, while nothing plays (`measureMissingLoudness`); a file that can't
  be decoded is marked so it isn't tried again. A track with only the
  stand-in waveform gets the shared library's, or one made here, once
  (`repairStandInPeaks`). Not only old imports: a measurement can fail
  today, and a recording too long for one device is tried on one that can
  take more. Old tracks' sample rates are Check library's (step 8) since
  2.9.040. **One recording is analysed at a time** (`analysisInTurn`):
  the scan, the waveform made for a recording that arrived without one
  (`sharedQueuePeaks`, which keeps the loudness the same analysis
  measures) and Duplicates' measuring take turns, and whoever's turn comes
  looks again at whether the work is still wanted. Before, a recording
  arriving bare was decoded twice, side by side. [2.12 · 2.12.027]
- **These background scans run by events, not on a clock** (2.9.038; the
  timing audit's fix 12): when a recording is written (`idbPut`'s
  "audio": imported, received, converted, replaced, brought back, split),
  when a shared library's recording is found on this device
  (`sharedLinkKeptRecordings`), when the library is reloaded after a save
  refused as out of date, and once after the start (`scansSoon`). While there's work, one step
  every 2.5 s, as before; with none left, nothing runs. Only on screen,
  with nothing playing (`scansFree`; a silence counts as
  playing, a stop doesn't), on Playing too since 2.9.039 (kr37, 10 Dec:
  "let's allow our functions to work on a device that is more of a drone
  device just accepting changes from elsewhere"; the work comes from a
  change someone made, most likely for the event at hand, and he's never
  heard the scratchiness since the first tests). Off screen they wait with
  no timer, woken by the window coming on screen; held by something
  playing, with no timer either: the notice board wakes them 2 s after
  the last player stops (`scansWaitForPlaying`, `nothingPlaying`;
  screens.md, "Redraws"). [2.9 · 2.9.038, 2.9.039, 2.9.055]
- **Waveforms are kept in a record of their own** (`waveforms`, beside
  `root`; `splitLibraryWaveforms`, `mergeLibraryWaveforms` in the two
  stores), written only when one is a new array. In `root`, a track whose
  waveform is in the record has the placeholder `[0]` (`WAVE_STUB`), so an
  older version opening the library shows a flat line instead of analysing
  everything again. [2.5 · 2.5.044]

### Damaged files

- **WebKit's slices:** WebKit's browser storage stored a blob made from
  slices as the start of the whole original (re-tagged files; a .zip's
  tracks). Everything stored there now gets bytes of its own first
  (`webkitOwnBytes`: up to 256 MB, and a .zip's slices and anything read
  from a record up to 1.5 GB), keeping a File's name: a converted track's
  kept original had come back nameless, so a portable export named a WMA
  by the track's ".mp3" (2.11.012). [1.x · 1.4.016; 1.x · 1.4.173;
  2.11 · 2.11.012]
- **Found and repaired:** Library cleanup → Damaged files ("Check stored
  files", `checkStoredFiles`) reads every stored file (`blobReadableBytes`)
  and lists those whose readable length isn't their size, or that show
  Safari's doubled pattern (`looksDoubled`: a second RIFF header at byte
  12; an ID3 tag followed by another) or start like a .zip
  (`looksLikeZipStart`). Repair takes the old file out of the doubled
  pattern (`salvageOldFile`) and writes the details again; a .zip start
  can only be imported again. [1.x · 1.4.017, 1.4.018, 1.4.186]
- **Never passed on:** a recording that starts like a .zip or with the
  doubled-WAV pattern counts as damaged on every engine
  (`audioLooksWrong`), so it's never sent to a shared library or exported;
  an export leaves a damaged file out and names it (`zipSkipped`);
  converting skips them. The MP3 two-ID3 pattern alone isn't damage (good
  files have it).

### Library cleanup and Check library

Settings → Library cleanup, in order:

- **Check library** (`checkLibrary`, "a fixer meant to grow as 37 Player
  changes"; new checks go at its end, in `CHECK_LIBRARY_STEPS`). Its box
  in Library cleanup lists the ten steps, each line beginning with its
  switch, then its name, when it last ran on this device and
  "(recommended)" (`renderCheckLibrarySteps`); the recommended ones start
  switched on, a person's own choice lasts while the page is open
  (`chkChosen`), and the button runs only those switched on, off with none
  (2.9.078, kr37 16 Dec 2026). Each step's last run is the library's state
  record `checkLibrary` (`checkLibraryRecord`: version 2, `runs` by step;
  version 1's single date counts for every step). Recommended
  (`checkLibraryRecommended`): a step whose tracks are cheap to count while
  there are any (no date; to read again, less those still lacking after
  the last run, its `left`; no kind; no size; artwork listed, not here and
  not on its way); the rest until they've run once here; what this device
  can play also when the browser has changed. The steps: (1) undated tracks get today's
  `addedAt`; (2) every stored file checked for damage; (3) tracks that look
  wrong (no length, loudness or sample rate, a stand-in waveform, marked
  unplayable) read again (`recheckStoredAudio`), a reading that gives a
  stand-in or failed loudness never replacing a real one, and counted as
  fixed only when what it was picked for is there; one still without a
  length, sample rate or loudness is counted on its own line
  (`chkIncomplete`, 2.9.041; a WebM with no sample rate had been "fixed"
  at every run, kr37's M6, 10 Dec); (4) what each
  track's file is, for tracks without a record (`recordTrackKind`); (5)
  what this device can play, tried again, and the tracks it can't, with
  Convert them now; (6) the size check (below); (7) a track marked with
  artwork whose picture isn't here and isn't in the shared library gets
  the one in its recording's tags, if its artwork was never changed since
  its import (version 0; a changed one is counted, since the file may hold
  the older picture), saved under a new version so a shared library sends
  it (2.8.027); (8) each track's sample rate read from the start of its
  file, once on each device (`rescanNativeSampleRates`; tracks added before
  1.2.018 had the sound card's; the header reader, `readNativeAudioParams`,
  knows MP3, WAV, AIFF, FLAC, Ogg, M4A, and since 2.9.041 WebM and plain
  AAC: a reading a piece at a time, as in the desktop app, takes the rate
  from the header only, since the pieces are decoded at a fixed rate), and
  conversion attempts an old browser's
  missing AAC encoder used up given back; (9) artwork over 300 KB made
  smaller as an import now makes it, saved under a new version (so a
  shared library sends it) and written into its recording
  (`shrinkLibraryArtwork`, 2.9.057); (10) each track's length against its
  recording's own (`recordingOwnLength`, reading the whole of an MP3
  without a header to trust), only those that disagree read again
  (`recheckStoredAudio`), and the summary names them with their lengths
  before and after (2.12.019; recommended until it has run once here).
  Until 2.9.040 a background scan
  did (8), 40 at a time, reading each file whole in the desktop app; kr37,
  10 Dec: the old tracks' fixes belong in Check library, "likely, there is
  nobody in the world with that now". Otherwise it never touches names, artists, albums, artwork
  or track numbers. The status names the stage, starting with which of
  the chosen steps it is, "3 of 5 – " (2.9.042, kr37; `STAGES` counts the
  chosen ones since 2.9.078), the track and the task;
  Stop works; a summary at the end, with tracks still without a waveform
  listed by name and why (`chkNoWave`, `whyNoWaveform`). [1.x · 1.4.103;
  2.6-2.7 · 2.7.013]
- **Missing audio,** in groups that fold (`renderMissingGroups`,
  `sharedTrackMissing`): missing with nothing on its way; waiting to
  download; waiting for “X” to send them, one group per device. Remove all
  for the first and last only. Removing one takes only its row away, and
  Remove all its group (the count, Remove all's number and the rows' "Used
  in" kept up to date), so the rest stays where it was and nothing is
  checked again (kr37, 16 Dec 2026: "It's disconcerting to have them all
  disappear and have to get reoriented"). Tracks that can't be played does
  the same since 2.12.028 (drawn again only when its last one goes), and
  Audio not in the library since 2.14.008 for a Delete (`renderOrphanList`:
  the next file not yet shown takes the last place); an Add draws it again.
  [2.5 · 2.5.053; 2.9 · 2.9.073; 2.12 · 2.12.028; 2.14 · 2.14.008]
- **Damaged files** (above). **Duplicates** (`findDuplicateGroups`,
  `openDuplicatesPage`; also on the Library page): two tracks of one album
  with different track numbers are never one group; the copy suggested
  for keeping has artwork, a number and full details, then the most use.
- **Convert to the preferred format** (above). **Tracks that can't be
  played**, with Convert and Check again (`recheckStoredAudio` with
  today's decoders). **Converter** (on this device or not, its size) and
  the kept originals. **Audio not in the library** (`orphanAudioIds`): each
  file from its own tags, with Add or Delete (under its words on a phone);
  recordings Undo keeps aside aren't listed.
- **Find or replace… and Replace file:** where a track's recording is
  missing or unusable (the can't-be-played dialogs, Library cleanup's rows)
  the button is **Find or replace…** (`replaceMissingBtn`, `wireMissingReplace`);
  where it plays (Edit track details) it's **Replace file**
  (`replaceFileBtn`). The track keeps its place in playlists and its
  details; the new file's own details are offered field by field where
  they differ. It can be undone. A long file says it's being read
  (`replaceReadingFile`). Help 140, "Audio playback problems". [2.5 ·
  2.5.054]
- **The size check** is Check library's sixth step: each track's
  `fileSize` is set from its stored file where they differ, and the
  summary says how many (`chkSized`). It skips a track whose recording is
  still on its way, since the file here is then the old one. Until 2.8.013
  it ran silently 8 s after every start (`reconcileFileSizes`); it came out
  as agreed on 20 Nov 2026 (kr37's rule for repairs; desktop/AUDIT-timing.md,
  2.11 e). Checks over every track ask the store for a size
  (`storedAudioSize`) instead of reading the file. [2.5 · 2.5.039; 2.8 ·
  2.8.013]

### The Splitter

Its own page (`openSplitter`, state `spl`), from ✎ → Split… or the
Library's Split track (`canSplitLibraryPreviewNow`: the length known and
the track playable here).

- **Two views:** the whole track, and a close-up drawn from a detailed
  waveform (`splitFineAnalysis`: every 5 ms, a channel's average and the
  louder peak; WAV read a few MB at a time, MP3 decoded in pieces placed
  by frame count; kept for reopening, `splitFineCache`), in dB by default
  ("Quiet sounds larger"), with each moment's average as a solid core
  (`splitLevelMean`). Each piece in its own colour (`splitPieceColor`).
- **Cursor and marks:** ← → move 10 ms (Shift 100 ms, Ctrl a second), and
  buttons for touch; M or Enter marks, Delete removes, marks can be
  dragged; a piece is at least 0.2 s (`SPLIT_MIN_PIECE`). Up to here / From
  here play two seconds either side; speeds 0.5×, 1×, 2×, 3×, pitch kept.
  Only marks dropped while playing snap to the quietest 30 ms within
  ±0.5 s (`splitFindQuiet`); Find the quiet (S) does it on request.
  Replaying a range waits for `seeked` and stops 80 ms short of the end
  (`splitPlayRange`, `splitCheckStop`). [1.x · 1.4.135]
- **The pieces** (keep or leave out, name, number, artist, album): from
  column B (✎ in the playlist being edited), Split asks whether that
  entry becomes the kept pieces; only that entry, inside the same save,
  so one Undo takes it all back (`splitReplaceEntry`).
- **How it cuts** (`splitTrackInto`): if the settings would convert the
  original and the converter is here, each piece is encoded from the
  original straight to the preferred format, cut to the sample with 5 ms
  fades (`splitViaConverter`). Otherwise WAV and MP3 are cut by copying
  bytes (`splitByBytes`): a WAV at a sample frame (`wavLayout`,
  `wavHeaderFor`) with a 5 ms fade written in (`WAV_FADE_MS`), an MP3 at the
  nearest frame (`mp3WalkCuts`) with the one frame either side silenced by
  its global gain (`mp3FadeFrames`, `mp3TurnDownFrame`; a CRC worked out
  again). Other formats go through the converter as they are (lossy
  copied, lossless written again in the same codec); with no converter,
  decoded whole to WAV and converted like an import, and past
  `tooLongForWholeDecode` refused (`alertSplitTooLong`). A full device has
  its own message (`alertSplitFull`). On WebKit pieces are stored from
  ranges and checked (`storeAudioFromRange`).
- **MP3 timing:** a player skips an MP3's encoder delay plus 529 samples
  when it has a LAME header, so cuts and the detailed waveform allow for it
  (`mp3PlaybackOffset`, about 25 ms).
- **Each piece** copies the original's `loudness` and `volumeDb`; its
  waveform comes from the detailed one (`peaksFromFine`) or the original's
  (`slicePeaks`); its `fileTags` is empty, so the library's details are the
  ones. [1.x · 1.4.079, 1.4.086, 1.4.127]

### Export

- **What:** a small tree of what's open (`exportChoices`): the library, an
  album, artists, playlists and folders, the selected tracks; on Playing,
  the playlist chosen on its rail and the folders it is in, chosen to
  begin with (2.12.012; the offering test). Playlists, folders and albums
  say how many tracks they hold, there and in Copy to another library
  (`exportChoiceText`). Above the list, "Playlists from different folders…"
  (`exportPickPlaylists`, 2.13.028) opens the picker and comes back with
  what was picked chosen (scope "pick": `exportPickNodes`), for all three
  formats; a Portable file keeps each under its folders. Only the audio
  used goes in.
- **Native** (a .37p or .zip archive, as a backup is: waveforms, notes,
  silences, stops and artwork exactly; backups.md) or **Portable**: a music folder and a playlists folder for
  other players, with the current details written into each copy
  (`blobWithCurrentTags`; a desktop file over 500 MB goes with the details
  it has). Silences and stops become MP3 placeholder files
  (`buildSilentMp3Bytes`: zero frames, 44.1 kHz stereo, tagged
  ">>> SILENCE: … <<<", filed under `music/Silence/`) that 37 Player turns
  back into silences and stops on import. "Convert to the preferred
  format" makes every file alike (for Music.app), the library untouched.
  [2.0-2.4 · 2.0.002, "Exported silence is MP3"]
- **Save as:** one .zip, just the file (one track), or separate files in a
  chosen folder where `showDirectoryPicker` exists (`saveUnzipped`: flat; a
  name already there gets " (2)"; each file checked against its size).
  [1.x · 1.4.030]
- **A link (an offering)** (2.11.037), the third choice: playlists and
  folders offered to other people by a link, nothing saved here
  (`offeringMake`; google-drive.md, "Offerings"). Chosen, "Its recordings
  come from" asks which (2.13.017): the shared library, or this device
  over local Wi-Fi (Nearby; `nearbyMake`, sync.md, "Meeting another
  device"); one that can't be chosen says why under it, and the button
  says "Make the link".
- **Copy to another library** is in Import / Export too (libraries.md).

### Big files in the desktop app

A stored file over `DISK_BLOB_MIN` (32 MB) is a `DiskBlob`, read in pieces
from the shell only when needed; `realBlob` reads a whole one 8 MB at a
time when something must have it all. Still whole in memory: an export
(and the converter's input in a browser, the Splitter's source, Damaged
files' check). Above `BIG_FILE_BYTES` nothing that needs a whole file
happens by itself. [1.x · 1.4.194; 2.0-2.4 · 2.2.010]

## Decisions, and why

- **Tag edits never need a re-encode, and never silently destroy tag
  information.** Getting the right audio in the right order matters more
  than perfect metadata. So 37 Player manages five fields, writes one only
  where it changed here or the file has none, and keeps every other tag.
  [as-of, "Import, files and conversion"]
- **Keep everything, and let a capable device fix it** (talked through 20
  Oct 2026): a file a browser can't play is kept, never thrown away, and
  marked; a file needs converting once, anywhere, and the result syncs.
  Phones and iPads turned out as capable converters as computers (MP3 at
  40–79× real time). [1.x · 1.3.048, "File formats and converting"]
- **Every file playable everywhere** (kr37, 20 Nov 2026, from kr62's
  WebMs reaching the breezeway Mac and the temple's iPad; 37 Player is
  first a player for Centers): only MP3 and AAC in M4A, by an allow-list,
  so a kind never met before is converted too (his idea). **The importing
  device decides,** where the person knows the files: receiving devices
  can't tell what they can play (the Mac mini says yes to WebM and plays
  silence), several converting one album would each send a version, and
  they're often playback machines nobody watches. Treating every library
  as if shared would ask people who never share at every import; the
  sharing check asks once, when the person is there. Not done: playing
  the original on the importing device while the shared library has the
  converted file (two files per track to keep in step; nothing anyone
  would hear). [2.5 · 2.5.060]
- **Don't touch my files is a way to start, not a rule for ever** (kr37,
  20 Nov 2026): hence the question after an import with other kinds.
  [2.5 · 2.5.060 (4)]
- **FLAC retired as a preferred format** (20 Nov 2026): it doesn't play
  everywhere. **Lossless at the highest quality is off** (kr37: "I don't
  want a bunch of 320k MP3s when I bring in WAV files"); it's there for the
  few who'd mind, such as a festival's remastered FLACs. The old note that
  re-encoding targets AAC 192k is out of date: Standard, MP3 192k, has been
  the default since 1.3.054. [2.5 · 2.5.060 (6), (7)]
- **Stereo and 44.1 kHz for a re-encoded file** (1.3.055): at a constant
  bitrate stereo costs nothing, and alike tracks suit a gapless player
  later. Gapless playing itself isn't wanted for now: sessions have
  silences and stops between items. [1.x · 1.3.048, "Gapless"]
- **Apple Lossless converted where it's imported** (kr37, 13 Nov 2026):
  it plays in WebKit but not in Chrome, Edge or the Windows app. Weighed:
  every receiving device converting it (the same file converted on several
  devices and sent back). Chosen: one conversion where the original is.
  [2.0-2.4 · 2.3.003]
- **One converter build, without SIMD, for every device** (kr37, 5 Nov
  2026), over two builds chosen by a check: one file, smaller, nothing to
  detect; every test conversion byte for byte the same, at most 1.25×
  slower. [1.x · 1.3.049, "Without SIMD"]
- **Big files** (kr37, 8–13 Nov 2026, from a 2.7 GB WAV on the 8 GB Mac
  mini that froze it and restarted it): 500 MB is his figure; "nothing
  heavy in the first minute"; the desktop app keeps converting giant
  files, with a strong warning, until the converter read from the disk
  (2.2.039); since 2.5.001 it converts them like any other. "We warned
  them" for the restart, with a fix coming. A native converter in the
  shell was the other way, not needed so far. [2.0-2.4 · 2.2.009, "Where
  things stand", "From the Mac mini"; 2.0-2.4 · 2.2.010; 2.5 · 2.5.001]
- **A conversion that stalls is tried once more at the next start, then
  given up** (kr37, 23 Nov 2026). [2.6-2.7 · 2.7.003]
- **`fileType` is a record, not a repair** (kr37, 19–20 Nov 2026: he'd
  rather not carry one-time fixes): nothing is renamed; recordings already
  misnamed keep ".mp3" on disk (a pass at start and a step in Check
  library were written and dropped), and play through the type tail.
  Considered: `<source type>` in every player; renaming the file as it's
  played. [2.5 · 2.5.048; 2.5 · 2.5.059]
- **What a device can play is found once, with samples** (kr37: "not one
  more thing to check every day"), from memory, since through the app's
  address the same failure is silent. [2.5 · 20 Nov, "The silent WebM,
  settled"]
- **Repairs stay available, and don't run all the time** (kr37, 20 Nov
  2026: "We should keep every method to fix the library available, but not
  run them all the time"): a repair lives in Check library or Library
  cleanup, runs when asked, and says what it found. Check library never
  re-reads names or artwork from the files: edits are already written into
  them, and re-reading would undo edits in formats with no writer. One
  exception (kr37, 3 Dec 2026, choosing it over reading every track
  without artwork): artwork the library says is there, that no device can
  supply and that was never changed since its import, is read from the
  recording (step 7). kr37 saw Check library one day split into separate
  checks; since 2.9.078 each has its own switch, its last run and whether
  it's recommended, and the one button runs those chosen (TODO Next #8).
  [2.5 · 20 Nov, "kr37's rule for repairs"; 1.x · 1.4.103]
- **Edit Playlists' imports stay questionless** (kr37, 7 Nov 2026): every
  obstacle to making a playlist is removed there. [2.0-2.4 · 2.0.004]
- **Very big recordings in WebKit's storage aren't re-tagged** (1.4.187,
  kr37 agreed): rewriting read it all into memory and, in a shared
  library, sent it all again. **A recording used in place is never
  changed** (kr37, 5 Nov 2026, "b)"). [1.x · 1.4.187; 1.x · 1.4.199]
- **The Splitter:** "a re-encode is better than a click", but no ramp after
  the cut and no setting (kr37, 1.4.080–1.4.081: the dip was noticeable;
  one silenced frame guards against a browser that doesn't hide the cut);
  a cursor placed by hand is exact ("the moment before the inhalation");
  only the entry split from column B is replaced ("splits are for a
  particular event"); pieces copy the original's loudness ("the pieces of
  a recording should sound as it did"); 0.75× and 0.25× dropped. The
  Splitter's page, colours and marks are kr37's design. [1.x · 1.4.079,
  1.4.086, 1.4.087]
- **"Find or replace…" and "Replace file," by where they're offered**
  (kr37, 19 Nov 2026: "Replace audio file" made him think he needed raw
  audio without details; the noun was what confused). **Missing recordings
  grouped by why** (his grouping: the ones waiting for a device are the
  ones he expects to delete). [2.5 · 2.5.053, 2.5.054]
- **Import's pickers log what happened** (kr37, 29 Nov 2026: "being able
  to log it is a help"). Putting the Files picker in the page was left
  then, as a guard against something never seen [2.6-2.7 · 2.7.039]; it
  was seen on 2 Dec (three reports from kr37's MacBook during a catch-up),
  and every picker is in the page since 2.8.015, with sending and
  receiving waiting while one is open (kr37, 2 Dec: "The page should be
  responsive to the user, and background processes of syncing should
  behave themselves"). [2.8 · 2.8.015]
- **The looking-through has Stop and goes to the status bar** (kr37, 12
  Nov 2026). Not done (he wasn't sure it helps): Escape offering to go on
  with the files looked through so far. [2.0-2.4 · 2.2.037]
- **Opening files in the desktop app:** offered under Open with on the
  Mac, never made the default by itself; Windows and Linux installers
  register nothing (they could take over the .mp3 default unasked).
  [2.6-2.7 · 2.6.000]
- **Waveforms in their own record** (kr37, 18 Nov 2026, his option A, for
  the list's size: 22 MB with 2,803 tracks, written at every save).
  Reading them after the screen is drawn was measured and closed: 0.0 s
  on the Mac mini. [2.5 · 2.5.044; 2.5 · 19 Nov, "The Mac mini's start-up,
  measured"]

## Agreed, not built

- **Each stored recording records the revision it is** (the direction
  behind taking the size check out of the start, 20 Nov 2026; sync.md,
  libraries.md). [2.5 · 20 Nov, "The 8-second size check"]
- **Deleting a track stops the work on it** (its upload, its conversion,
  its waveform; kr37, 17 Nov 2026): between pieces, check the track still
  exists at the same revision. [2.5 · 17 Nov, "From kr37's tests"]
- **Stitch,** the opposite of the Splitter (kr37, 17 Nov 2026): on Edit
  Playlists, several consecutive items become one track, offered in place
  of them; a silence becomes that much silence. Open: stops in the
  selection, and the new track's details (probably the first track's).
  [2.5 · 17 Nov, "Stitch"]
- **Whole files still pass through the page** in exports, the Splitter
  and Damaged files' check, and a browser's converter holds its input
  whole. [2.5 · 2.5.035, "Less of a recording in memory"]
- **Not yet:** a .37p double-clicked in the desktop app; Stop during an
  import taking effect inside a file.
- **Held back:** a length (Xing) header in split MP3 parts, for other
  players' seeking (it may shift `mp3PlaybackOffset` by about 12 ms; worth
  it only with a check of what Chrome and Safari do); a smaller,
  audio-only converter build; converting on the server.
  [1.x · 24 Oct, "Left from 24 Oct 2026"; 1.x · 1.3.048]
- Other kinds turned up without Web Audio: playback.md. Ideas (two import
  modes, import codes, playlists exported as folders) are in TODO.md.

## Tests

Run the ones for what you changed (tests/README.md). With the converter in
`tests/www/ffmpeg` (made by `make-fixtures.sh`), imported WAVs are
converted: a test that needs one kept sets `when: 'untouched'`.

- Import: dropfolder, folderpl, analyzebar, placelook (the desktop app's
  folder being listed: the count, the status bar, Stop), importlog, pickerhold, stopimport, samefile,
  openwith, dialogq, plmiss, idleimport.
- Tags: id3read, tagdisk, webkitstore.
- What a file is: extfix, typedpath, playablehere.
- Converting: conv, conv2 to conv6, convask, convkeep, convbroken,
  convbytes, convresume, convstall, convpieces, lazyconv, bigfile.
- Waveforms and loudness: waveforms, checkwave, wav, long, m4apieces,
  desktopmem, sizecheck, savefast, lengths (the length held against the
  recording's own, with a decoder made to double it).
- Damaged files: damaged, dbl, zipwebkit.
- Library cleanup: miss, missreplace, dup, table.
- Check library: chksteps, checkwave, chkart, nativerate, sizecheck,
  chkincomplete (a track read again that still lacks a detail goes on its
  own line, not among the fixed), lengths (the tenth step).
- The Splitter: split, splitter, splreplay, mp3crc (needs `lame`).
- Export: exportfile, silencemp3; big files: diskblob, bigfile.
- names (no top-level name declared twice: 2.5.037's `sameBytes` once
  replaced the tag writers' own).
