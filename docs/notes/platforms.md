# Platforms and browser quirks

The ways 37 Player runs and what each engine does differently: how the page
tells them apart, the minimum requirements, older WebKit, WebKit, Safari,
the iPad and iPhone, Chromium, Firefox, WebKitGTK, which kinds of audio
play where, memory with long recordings, and old Macs. As of 2.8.011 (30
Nov 2026; shell 2.8.0). The words in brackets say where the full entry is:
a file in docs/history/ and the version or date to search for; "as-of" is
docs/history/as-of-2026-11-30.md, which has what NOTES.md said about
platforms until this file was written ("Platforms and browser quirks").

## What this touches

A change here can reach these; read the other file's part first.

- **Playback** (playback.md): Web Audio's faults in WebKit and the route
  refused before Safari 15 (`LEVEL_ROUTE_ALLOWED`); a page that can't set
  a player's volume (`VOLUME_CONTROLLABLE`); the silent loop and the lock
  screen on phones and tablets, a computer's silence clock
  (`useSilenceClock`, `silentLoopUsed`); WebKit reporting a passing player
  error more readily (the `p37stuck` mark).
- **Files** (import-and-files.md): WebKit's storage of slices
  (`webkitOwnBytes`, `putRewrittenAudio`) and the doubled files it made
  (`looksDoubled`); the converter's build without SIMD; Apple Lossless
  converted at import; what this device can play (`checkPlayableHere`);
  the waveform and loudness made a piece at a time (below, Memory).
- **Undo** (history-and-undo.md): in WebKit's browser storage a kept file
  must be stored as bytes of its own, or it goes with the record it came
  from (`recordBlobSlots`, `webkitRecordOwnBytes`, `webkitFromRecords`).
- **One window at a time** (libraries.md): Safari before 15.4 has no Web
  Locks or BroadcastChannel, so its windows ask each other through
  localStorage (`oneWindowByAsking`); a window asleep in the background
  doesn't answer, and stands aside once it finds another took it.
- **Libraries** (libraries.md): which browsers can keep a folder
  (`backupFolderSupported`: Chrome and Edge on a computer, Brave with its
  flag); a full device, and Safari handing the page empty storage
  (`storageLooksUsedBefore`, `isQuotaError`).
- **Backups** (backups.md): the first run and the Install guide say what
  fits the device (`setupEnvironment`, `deviceOs`); Safari's 7-day erasure;
  the Home Screen app's storage of its own; a big file handed over on an
  iPad (`handOverFileOnIos`).
- **Sync** (sync.md): received files typed by their content
  (`typedAudioBlob`); files received in pieces, and a file that closed the
  page not received again (`sharedDownloadCrashed`); sending's check of a
  recording's first bytes read as a stream in Chromium (`recordingBytes`,
  below).
- **Google Drive** (google-drive.md): WebKit before Safari 16.4 has no
  DecompressionStream, so a Drive library's state is unpacked by the
  page's own code (`driveGunzip`, `inflateRawBytes`).
- **Screens** (screens.md): the page's height (`dvh`, `html.fit-height`),
  touch (no hover, long-press drags), scrollbars only with a mouse, Size
  as a transform or the webview's zoom.
- **The desktop app** (desktop-app.md, "What differs on each system"): the
  Mac app is the system's WebKit, as old as that Mac's Safari; Windows is
  WebView2; Linux is WebKitGTK with GStreamer. A quirk found in the app may
  be the engine's, not the shell's.
- **Testing** (testing.md): the engines workflow runs the tests in WebKit
  and Firefox, and where the engines really differ; an iPad, an old Mac and
  the Linux app are tried by hand.
- **Sharing and Drive** (sync.md, google-drive.md): the site's address is
  in the default server, every link, and Google's settings (below, "The
  site's address").

## How it works now

### The site's address

- **pujaplayer.com** (test.pujaplayer.com) since 2.14.005 (kr37, 26 Dec
  2026: "I'd prefer to phase out 37player.com."). It was 37player.com
  from 1.4.010, and player.37dakinis.net before. The droplet serves the
  same files under every name (`SITE_HOST`, `OLD_HOSTS`).
- **A browser keeps a library for each address,** so an old address never
  redirects by itself. There, a browser that has nothing is sent on to the
  new address before anything is read (`neverUsedHere`, `movedUrl`); one
  that has a library stays, with **PujaPlayer has moved** in the top bar
  (`updateMovedIndicator`, `openMovedDialog`): a shared library is joined
  again at the new address, one kept in a folder is opened there with
  Find a library folder… (`movedFolder`), any other is exported and
  imported, or restored from its backup folder. Nothing opens by itself.
  The home page at an old address says where the site is now and doesn't
  redirect, for the same reason (index.html).
- **Saved addresses follow** (`newAddressFor`, `moveOldAddresses`): a
  joined library's sync.php, the server address, the update check. The
  server is the same one, so a device on an older page and one on a newer
  meet as before, and "no server named" in a link or a token means the
  site's under any of its names (`isDefaultServer`).
- **The page's name there is pujaplayer.html** since 2.14.007 (kr37, 26
  Dec 2026: "Make it pujaplayer.html", over puja-player.html: one word,
  as the name and the address are). It is a link to 37-player.html, in
  the repository, so a site that pulls has both; 37-player.html stays the
  file's name here (the workflows, the tests and every older install,
  bookmark and update check ask for it) and stays served. One address has
  one library whichever name opened it. Each name has a service worker and
  an install of its own (sw.js's state is per page; manifest.php with
  `app=pujaplayer.html` gives the manifest under that name, so the site
  needs PHP for it). The page seldom names itself: `PAGE_HERE` for an
  offering's link (pujaplayer.html at the site, 37-player.html anywhere
  else), `SITE_PAGE` in the update address and in `movedUrl`,
  `newAddressFor` for a saved one. The copy in a backup folder is still
  37-player.html (`writeAppCopyIfNeeded`).
- **Not Drive's sign-in:** Google knows each token.php by its address
  (google-drive.md, "Which token.php").
- **The apps** have no address of their own (their libraries aren't the
  site's), so nothing moves there; they take links at the old names and,
  from shell 2.14.3, the new.
- **37player.com stays registered and served** for as long as a browser
  may hold a library there: whoever held a lapsed name could serve a page
  to it.

### The ways to run it

Eight ways, but three engines, two places for the library, and a shell or
not. A quirk belongs to an engine or to the storage, so it's written below
under its engine.

| Way | Engine | The library is in | Notes |
|---|---|---|---|
| iPad or iPhone, on the Home Screen | WebKit | browser storage | first-class (the iPad); touch; no folders |
| iPad or iPhone, in a Safari tab | WebKit | browser storage | Safari may erase it after 7 days unused (37 Player warns) |
| Safari or Firefox on a computer | WebKit, Gecko | browser storage | works; no folders, so no automatic backups |
| Chrome, Edge or Brave on a computer | Chromium | browser storage, or a folder | first-class; Brave needs its File System Access flag |
| The desktop app on a Mac | WebKit, the system's own | a folder, always | first-class; macOS 10.15.4 at least |
| The desktop app on Windows | Chromium (WebView2) | a folder, always | first-class |
| The desktop app on Linux | WebKitGTK, playing through GStreamer | a folder, always | since 2.3.000; not first-class |
| Android tablets and phones | Chromium (Chrome) | browser storage; a folder in recent Chrome | touch, as the iPad |

Chrome on Linux runs as on any computer. Chrome on an iPad or iPhone is
WebKit, as Safari is. [as-of, "Ways to run it"; 2.0-2.4 · 2.3.000]

### Telling them apart

- **By engine or by what a browser can do,** not by a device's name:
  `WEBKIT_ENGINE` (AppleWebKit without Chrome, Chromium or Edg in the
  user agent, the one test for it since 2.12.023; `window.__p37WebKit`
  pretends it in tests), `IN_DESKTOP_APP`, `backupFolderSupported()`
  (`showDirectoryPicker`), `COARSE_POINTER` (a finger), `hover:none` in the
  styles, `VOLUME_CONTROLLABLE` (a player's volume can be set),
  `LEVEL_ROUTE_ALLOWED` (WebKit without `aspect-ratio` is older than Safari
  15).
- **The setup's advice looks at the device,** because what it says depends
  on it: `setupEnvironment()` (iOS, Android, installed or not, the browser
  by `browserLabel()`, folder access, Brave, Safari on a Mac) and
  `deviceOs()` for the desktop app's download. An iPad's Safari reports
  itself as a Mac: a Macintosh user agent with more than one touch point
  is counted as iOS. `useSilenceClock()` counts a touch screen the same
  way (`"ontouchend" in document`, which the engines' adapter fakes for
  its iPad).
- **What this device can play** is tried once with tiny samples (WAV,
  AIFF, FLAC, Opus, Ogg, WebM: `PLAYABLE_SAMPLES`), from memory in a
  hidden player, and kept per device (`checkPlayableHere`); tried again
  only when the browser, the app or the Mac's system changes
  (`playableHereKey`: the user agent, the shell's version and system).
  [2.6-2.7 · 2.7.013]

### Minimum requirements

Written down 26 Nov 2026. Nothing below them is tested or supported.

- **A browser:** Safari 13.1 (iPadOS and iOS 13.4) or later, or a current
  Chrome, Edge or Firefox. The page uses optional chaining (`?.`), which
  older browsers can't parse, so there it doesn't start at all. Raise this
  line when the page starts using something newer.
- **A Mac:** macOS 10.13 High Sierra or later in Safari (High Sierra's last
  Safari is 13.1.2). The desktop app needs macOS 10.15.4 Catalina or later
  (below); an older Mac refuses to open it, with macOS's own message
  (shell 2.7.12). Older systems can't reach 37player.com at all: they don't
  trust Let's Encrypt's current root (ISRG Root X1, trusted from macOS
  10.12.1), so the site fails before the page loads.
- **Windows:** whatever WebView2 runs on (Windows 10 and 11).
- **Linux, the desktop app:** a .deb for Ubuntu 22.04, Debian 12 and newer,
  and an .rpm (desktop-app.md).
- The home page says the same: the Mac download is for 10.15.4 or newer,
  and Safari 13.1 or newer on an older Mac. [as-of, "What it is"; 2.6-2.7 ·
  27 Nov, "Older Macs"]

### Older WebKit: what it lacks, and what 37 Player does

A Safari update on an older macOS brings a newer WebKit for Safari only.
Other apps' web views, the desktop app's included, keep the one the system
came with, so the Mac app can be older than that Mac's Safari.

| Missing before | What 37 Player does |
|---|---|
| Safari 13.1: `?.` | nothing to do: the page can't start (the minimum) |
| Safari 14.1: Blob's `arrayBuffer()`, `text()`, `stream()` | filled in from `new Response(blob)` at the top of the main script, only where missing (2.7.023; Catalina's own WebKit) |
| Safari 15: a good route from a player into Web Audio | no route at all (`LEVEL_ROUTE_ALLOWED`); tracks play at their own level, cuts still apply (2.7.022) |
| Safari 15.4: `dvh` | `#app`'s `100dvh` height under `@supports (height: 100dvh)`, after a plain `100vh` (2.7.021) |
| Safari 15.4: Web Locks, BroadcastChannel | one window at a time: the windows ask each other through localStorage instead (`oneWindowByAsking`; libraries.md, "One window at a time", 2.11.015); the other windows' live updates and "playing in any window" don't reach across |
| Safari 16.4: DecompressionStream | a .zip's and Drive's packed files unpacked by the page's own code (`inflateRawBytes`, `driveGunzip`) |
| Safari 16.4: WebAssembly SIMD | the converter is built without SIMD, for every device (1.4.166) |

[2.6-2.7 · 2.7.021, 2.7.022, 2.7.023; 1.x · 1.4.166; google-drive.md]

### WebKit, everywhere it runs

Safari on a Mac, iPads and iPhones, the Mac app; WebKitGTK too.

- **Storage keeps a slice as the start of the whole original.** IndexedDB
  stored a blob that is a slice of another, or made from slices, as the
  first bytes of the whole original: re-tagged files (1.4.016) and the
  tracks of an imported .zip (1.4.173). So on WebKit `IdbLibraryStore.put`
  first copies a recording or artwork into bytes of its own
  (`webkitOwnBytes`): everything up to 256 MB, and anything else up to
  1.5 GB that isn't a picked File (a received file put together from
  pieces, a .zip's slice, `webkitSlices`); a bigger File is one that was
  picked, which WebKit stores fine. The copy is read as a stream through
  one 32 MB buffer, each full buffer made a Blob of its own, so the page
  holds 32 MB whatever the size (2.9.049: until then every 32 MB read was
  kept to the end, and an iPad was closed putting together a 637 MB WAV it
  had received, reports 2026-12-11-183407-1cb23e, -183556-d8694b).
  `putRewrittenAudio` reads a re-tagged file into one piece, stores it,
  reads it back and puts the old file back if it's wrong. Damage from
  before is found by its pattern (`looksDoubled`: a second RIFF header at
  byte 12, or ID3 then ID3; `looksLikeZipStart`: "PK" at the start).
  [1.x · 1.4.016, 1.4.018, 1.4.173]
- **One read of a stored file past about 100 MB is refused** (the Mac's
  WebKit 27.3, 23 Dec: "NotReadableError: The I/O read operation
  failed", at once, from `stream()` and `arrayBuffer()` alike). Every
  byte is stored: the first 100 MB reads, and the whole reads back
  complete 32 MB at a time. So `blobReadThrough`, under the copy
  (`webkitOwnBytes`) and the check after a received file
  (`blobReadableBytes`), reads as one stream and, where WebKit refuses,
  carries on in slices of 32 MB from the byte it had reached (2.13.005):
  only on a refusal, so a file whose data is longer than it says is still
  found, and never in Chromium, where slices of stored recordings can end
  the page. A slice is only read there, never stored. Other reads of a
  whole stored recording (analysing and measuring, the Splitter, a .zip
  export, a repair) are as they were: TODO.md. Not yet tried on an iPad,
  which received 637 MB on 11 Dec.
  [2.13 · 23 Dec, "The Wi-Fi share: the audit of the connection"; 2.13.005]
- **WebKit suspends a page whose window can't be seen** (macOS 27.3, the
  Mac's own log, 23 Dec): covered, minimised or behind a sleeping
  display, WebKit calls it "Background" and four minutes later suspends
  it (a page never seen, within seconds), and nothing in it runs until
  it is seen again. The Mac's 37 Player app spent most of an evening so.
  Playing keeps a page awake. **The Mac app asks not to be, from shell
  2.13.1** (kr37, 23 Dec: "Yes, let's fix in the shell"): WebKit's
  inactive scheduling policy "none", which Tauri calls background
  throttling, on macOS 14 and later; measured, a hidden copy ran on
  where one without it was suspended in 7 s. Only the Mac: the iPad and
  iPhone apps are as they were, the page held back behind a locked
  screen (playback.md), and Safari and a Mac before macOS 14 still
  suspend. (desktop/AUDIT-wifi-share.md, F13; docs/history/shell.md on
  `desktop`.) [2.13 · 2.13.005; shell 2.13.1]
- **Storage keeps a Blob read from it, stored again, as the same file.**
  A Blob read from an IndexedDB record and stored in another record points
  at the first record's file: once that record was replaced or deleted,
  the copy read "NotFoundError: The object can not be found here", now
  and then (WebKitGTK 2.52, persistent storage: a 20 MB recording, 8 times
  in 10; Playwright's private contexts on GitHub every time). Undo's kept
  copies and joining's kept recording, state records holding a recording,
  weren't copied, so an Undo or Redo putting one back failed. So every
  Blob a record holds, in any store (`recordBlobSlots`), gets bytes of its
  own first (`webkitRecordOwnBytes`); one read from a record is noted
  (`webkitFromRecords`) and copied up to 1.5 GB like a .zip's slice, not
  taken for a picked File. The copy keeps a File's name and date (before,
  every recording stored in WebKit came back nameless). A move inside one
  transaction (`rekey`, joining) keeps its file. Not the desktop and iOS
  apps: their libraries are folders, where every record's Blob is a file
  of its own. [2.11 · 2.11.012]
- **A recording over 256 MB isn't re-tagged** in WebKit's browser storage
  (`BIG_REWRITE_BYTES`): that read it all into memory and, in a shared
  library, sent all of it again. The library's details are current; other
  players reading the file see its old tags. [1.x · 1.4.187]
- **An untyped file plays only if WebKit recognises it** (by an ID3 tag at
  the start), so split MP3 parts received as `application/octet-stream`
  wouldn't play on the iPad. Audio gets its type from its content wherever
  it becomes an address (`typedAudioBlob`, `sniffAudioFormat`), and is
  stored with it. [1.x · 1.4.082]
- **A private window may not keep recordings:** WebKit's private sessions
  can't put a Blob in IndexedDB ("Error preparing Blob/File data to be
  stored"), on and off for years (WebKit bugs 188438, 198278, 268037).
  [testing.md, "In WebKit and Firefox too"]
- **Seeking takes its own time,** and `play()` on a player still counting
  as "ended" starts from 0: the Splitter waits for `seeked` before playing
  a range and stops 80 ms short of a track's end (`splitPlayRange`).
  [1.x · 1.4.135]
- **Player errors come more readily:** a passing error once left Pause
  playing instead (2.3.001); only a track used in place, in the desktop
  app, is ever marked stuck. [playback.md]
- **It reads only `-webkit-user-select`:** `user-select: none` alone does
  nothing there, so Shift-click on rows selected their text too. The style
  sheet always says both, and tests/table.js checks that it does.
  [2.13 · 2.13.024]
- **No folder access** (`showDirectoryPicker`) in any WebKit browser.
- **Timers in a hidden or covered window run late,** so a silence is timed
  by a silent recording's `ended` (`runSilenceClock`). [playback.md]

### Safari

- **It erases a site's data after 7 days without use,** unless the app is
  on the Home Screen (iPhone, iPad) or the Dock (Mac). The first run, the
  Install guide and the Heads-up say so. In the field tests of October
  2026 the iPad's library came through two weeks unused. [1.x · 1.4.002,
  1.4.092; 1.x · 19 Oct, "Sync field tests"]
- **The Home Screen app has storage of its own,** apart from the Safari
  tab's, and starts as a new install. So it's installed before anything is
  imported, and the tab's choices are carried into it by its start address
  (`setupCarryQuery`, manifest.php). [backups.md; 2.5 · 2.5.051]
- **A full device:** a write's transaction is aborted with no reason
  (`tx.error` null); `settleTx` marks such an abort and `isQuotaError`
  counts it as full. And with the disk full, Safari once gave the page
  empty storage with no error, and everything came back once there was
  room: a library that looks used before but opens empty is treated as
  not loaded (`storageLooksUsedBefore`, `libraryNotLoaded`). Safari
  reported a 32.4 GB quota while the disk was full, so
  `storage.estimate()` can't warn ahead. [1.x · 1.4.060; libraries.md]
- **The page is put back at the top:** the page itself never scrolls, but
  Safari nudges it (its toolbar shrinking, a text box focused); it's
  scrolled back except while typing, where Safari keeps the box above the
  keyboard.
- **Safari before 15.4:** a newer value mixed with `var()` needs
  `@supports`, not a plain line before it: a declaration with `var()` is
  checked only when used, and then becomes `unset` (the player bar sat
  under the lists, and nothing scrolled). `.lib-col-head`'s `color-mix()`
  likewise. [2.6-2.7 · 2.7.021]
- **Apple Lossless plays in WebKit** and nowhere else, so it's converted
  wherever it's imported (below, What plays where).

### The iPad and the iPhone

- **A pressed mouse in the Mac app leaves `:hover` on every row it passes**
  (kr37's picture, 25 Dec 2026), so rows dragged over look chosen.
  Library's lists select them (`setupMouseDragSelect`) and colour nothing
  else meanwhile. [2.13 · 2.13.033]
- **Touch:** no hover, so a row's ⋯ shows once it's selected (its hover
  rule is under `(hover:hover)`: Safari would otherwise take a first tap as
  a hover, 2.9.064). Touch
  browsers don't drag rows themselves: a long press picks one up and the
  usual drag handlers are fed what a mouse would send (`setupTouchTreeDrag`
  for folders and playlists in Edit Playlists' first column and on Playing,
  `setupTouchEditing` for tracks and items: Edit Playlists' B and D, the
  Library's Tracks in Browse and its Table, where only selecting applies;
  the Table draws only the rows near the view, so its range comes from
  `libTableIds` and the finger's events are listened for on the element
  first touched, which a scroll can take out of the page, 2.9.074). Native `draggable` is off on a coarse pointer. Column
  widths have a wider grip.
- **The page can't set a player's volume** (`VOLUME_CONTROLLABLE` false,
  from `APPLE_TOUCH`: a desktop-mode iPad says "Macintosh" and reads a set
  volume back as set, while ignoring it), so an MP3 is turned down in a
  copy and nothing else is turned down. [playback.md; 2.9 · 2.9.057]
- **Playing off screen** needs the silent loop, made ready by a tap.
  [playback.md]
- **A download goes to a preview page,** not Downloads, in a Home Screen
  app; a backup file is handed over with Save to Files… (`navigator.share`
  from a fresh tap, `handOverFileOnIos`). [1.x · 1.4.078; backups.md]
- **Memory:** iPadOS closes a page that uses too much ("A problem
  repeatedly occurred"), and the page can't tell. MP3s and WAVs are always
  read a piece at a time there (below, Memory), and a page that ended in
  front of someone is noticed at the next start, with what it was doing
  (`endWatchNote`, `endWatchSay`: on an iPad or iPhone it says the system
  usually ended it for memory, and that big imports go better in smaller
  batches). [2.6-2.7 · 2.7.015]
- **Two Home Screen installs on one device** (Heruka KMC's iPad, iPadOS
  16.6, 5 Dec 2026; reports 2026-12-06-003047-1a6ffa and -003338-3352ee):
  with 37player.com's and test.37player.com's both installed, the keyboard
  stopped coming up (pasting still worked), so nothing could be typed:
  WebKit's bug with two Home Screen web apps (bugs.webkit.org 235243),
  nothing in the page. A restart of the iPad brought it back. One install
  per device.
- **Safari's player says double for some .m4a files** (reports
  2026-12-22-064552-e7941f and 2026-12-23-200808-6db984, kp's iPad mini
  and iPhone, iOS 18.7): iTunes 8 AAC .m4a files (44.1 kHz, 2009) whose
  every box says the right length are given twice their length by the
  `<audio>` element's `duration`, while their sound plays and ends at the
  real time; decoding them is right (the iPhone's log: its piece reading
  0:20, the player 0:40). Not seen on a Mac, in the desktop app or in
  Chrome; why, not known. Its length had been stored over 37 Player's own
  count, and Playing's progress, time, waveform presses and lock screen
  went by it: half pace, and a press past halfway went past the end.
  Since 2.12.019 the file's own length wins at measuring (import-and-files.md,
  "The length is held against the recording's own"; Check library's tenth
  step mends old ones), and since 2.13.002 the players go by the track's
  length (`lengthFor`, playback.md). [2.12 · 2.12.019; 2.13 · 2.13.002]
- **Not there:** folder access; Open with and Share to 37 Player; any web
  page's use of Bluetooth.
- **The screen's left edge is the phone's:** a swipe from it is Safari's
  back (not in a Home Screen app), and Android's back with gesture
  navigation, which no page can claim. So Playing's drawer is pulled from
  its tab, never by an edge swipe (screens.md; 2.9.062).

### Chromium: Chrome, Edge, Brave, WebView2, Android

- **Folders** (`showDirectoryPicker`) in Chrome and Edge on a computer;
  Brave after `brave://flags` → File System Access. Recent Chrome on
  Android has them too: kr37's Pixel 6a (Chrome 158) kept a library in a
  folder in Music, and on 4 Dec 2026 its start's folder check never
  answered (TODO.md, "The Pixel's libraries out of reach").
- **Android's copy to a new phone brings a library's recordings and
  pictures only** (kr37's new Pixel 6a, Android 17, 26 Dec 2026): the old
  phone's `Android/media/com.player37.app` came across with every `.mp3`,
  `.m4a` and `.jpg` in its folders and no other file, so with no marker,
  records or playlists. Such a folder isn't a library (libraries.md,
  "Found again"); a whole one goes across as a .37p, by joining its shared
  library again, or as its folder copied by a computer. [2.14 · 2.14.010]
- **Copy a file input's files before clearing its value:** Chromium 141
  empties the input's FileList in place when its value is cleared
  (`Array.from()` first).
- **A slice of a blob read from IndexedDB can end the page** ("Bad blob
  references in BlobRegistry::Register", Chrome 158, Dec 2026), now and
  then, when many stored recordings are sliced while other reads of them
  come and go: a join sending 2,400 small recordings did it about 1 try in
  5. Chrome's own fault: a page with no 37 Player code does it
  (`tests/timing/idbslice.js`). So in Chromium with a library in browser
  storage (`storedSlicesEndPage`), the first bytes of a recording, up to
  4 MB in (`STREAMED_HEAD_MAX`), are read as a stream from the start and
  never sliced (`recordingBytes`): `sniffAudioFormat`, `looksLikeZipStart`,
  `audioLooksWrong` (sending), `looksDoubled` (Check library) and the
  header reader (`readNativeAudioParams`). Reads further in (tags at the
  end, an M4A's index, splitting, the scans) and sending in pieces still
  slice: they go one recording at a time, and pieces held up at 200
  slices a second. The loudness and waveform scans stay slices too (kr37,
  10 Dec: "reasonable enough to leave alone"): a few slices of 1–4 MB a
  second, each followed by decoding, against the join's hundreds of tiny
  ones; the probe hasn't run them. [2.9 · 2.9.044]
- **A stream of a stored recording can fail some seconds in, in Chrome on
  Android** (`read()` rejects with "network error"; the Pixel, Chrome 159,
  24 Dec 2026: in four transfers of five of an 86 MB recording, from a
  few seconds to 20 s into a stream kept open from one piece to the
  next). A giving device
  reads so (sync.md, "Meeting another device", a room): it keeps the blob
  with its stream, which cured it (the same Pixel, four transfers of
  four, no read failing), and should a read fail it reads again from a
  new stream (`peerServeFile`, 2.13.016). So a stream there doesn't keep
  its blob readable once nothing else holds the blob.
- **Installing:** Chrome and Edge offer it (`beforeinstallprompt`,
  `promptInstall`), and move the open tab into the app's window without
  reloading it, so the top bar follows the display mode
  (`setupDisplayModeChanged`). An installed app shares the tab's library.
  [2.0-2.4 · 2.2.030]
- **Open with and Share** (`file_handlers`, `launchQueue`; Android's
  `share_target`, taken by sw.js): Chromium only (`openWithFiles`,
  `takeSharedFiles`). [1.x · 1.4.023]
- **What a browser says about memory:** `navigator.deviceMemory`, which
  Chrome caps at 8; WebKit and Firefox don't say (4 is assumed).
- **An incognito window** gets far less room than `storage.estimate()`
  reports (one gave out at about 1.8 GB of a stated 12.5 GB), and Chrome
  lends it the normal profile's persistence, so persistence counts as a
  sign of earlier use only in WebKit (1.4.181). [1.x · 1.4.060]
- **Pickers:** Brave's hid a .gif under `image/*`, so the artwork pickers
  name the extensions too. [1.x · 1.4.166, "Artwork pickers"]
- **A sideways two-finger swipe is Back** on a Mac's trackpad (and a
  touch swipe in WebView2) once nothing under the pointer scrolls that
  way, and Back leaves 37 Player in a tab. `overscroll-behavior-x: none`
  on `html` and `body` stops it in Chromium and Firefox; Safari ignores
  it, and the Mac app's WebKit view has no swipe. kr62's "crashes" in
  Chrome, 8 Dec 2026, each landing on Chrome's home page. [2.9 · 2.9.016]
- **WebView2** played everything like Chrome in the Windows spike:
  minimised, covered, asleep, media keys, a 1.2 GB WAV. [1.x · 4 Nov,
  "v2.0: Tauri 2 for storage"]

### Firefox

- No folder access, so no automatic backups and no folder libraries; the
  Install guide suggests Chrome or Edge.
- After its own "Leave this page?" box was cancelled, Firefox ignored every
  `location.reload()` in that tab, so switching library asks first in
  words and then skips the browser's question (`leavingOnPurpose`).
  [1.x · 1.4.087]
- Scrollbars take the standard properties (`scrollbar-color`), only in
  Firefox: in Chrome they'd replace `::-webkit-scrollbar`. [screens.md]

### WebKitGTK: the Linux app

The detail is in desktop-app.md ("What differs on each system"); these are
the engine's.

- **Playing from a `blob:` address skips about** (the clock runs, the
  sound comes from elsewhere in the track), and a custom scheme is refused,
  so recordings come over a small http server on 127.0.0.1
  (`desktopHttpUrlFor`). A file not yet in a library is still a blob
  there. [2.5 · 2.5.000]
- **A player routed through Web Audio runs its clock about a second ahead**
  of its sound after a start or seek; `holdClockForSound` holds it.
  [2.5 · 2.5.005; playback.md]
- **A drag with nothing in it** (`dataTransfer`) is offered to no one, so
  every drag carries at least a name. [2.6-2.7 · 2.7.033]
- **A CSS transform blurs,** so Size is the webview's zoom in the app.
  [screens.md] On an iPad or iPhone the web view's zoom (`pageZoom`)
  put fixed layers (every dialog) off centre, down and to the right, so
  the iPad app sizes the page itself (`shellZoomOffCentre`).
  [2.14 · 2.14.011]
- **No WebRTC** (`RTCPeerConnection` isn't there: kr37's T470 on
  Debian, 25 Dec 2026, report 2026-12-25-045242-9bd172). WebKitGTK
  needs it compiled in and then switched on (`enable-webrtc`), and
  distributions' builds, Debian's among them, leave it out. So the Linux
  app neither gives nor takes a Nearby offering: Export's choice is
  closed with the reason (`nearbyCantWhy`), and a Nearby link's card
  says so and that the link works in a browser such as Firefox or
  Chrome (`offeringReadNearby`'s `cant`, 2.13.025; before, it said the
  offering couldn't be read just now, with Try again). [2.13 · 2.13.025]

### A direct connection between two devices (WebRTC)

How each engine behaves when two devices connect on one Wi-Fi, as a
Nearby offering's giver and taker do (sync.md, "Meeting another
device"; the trial of 23 Dec, between a library's devices, with each
pair and its speeds, in desktop/PLAN-wifi-share.md's table).
[2.13 · 23 Dec, "The Wi-Fi share: step 1's trial"]

- **WebKit (Safari, the Mac app, the iPad app), WebView2, Edge and
  Firefox offer `.local` names** in place of their addresses, and
  resolved each other's.
- **Android's web view and Chrome offer real addresses,** IPv4 and IPv6,
  and don't use another's names: the app connects when the other device
  reaches it. So the shell supplies no address.
- **The Android app needs Android 17's local network permission,**
  asked for by `peerAllowed` (shell 2.13.0; desktop-app.md), which waits
  a minute for the answer and then carries on (2.13.013). The Mac app is
  asked nothing. Refused, there or on an iPad or iPhone, an offering's
  card and its giver's dialog say where to allow it (`peerDeniedSaid`,
  2.13.034), naming the app as the system lists it (`appOwnName`: the
  shell's `app_name`, 37 Player in shells to 2.13.2).
- **The iPad and iPhone app needs iPadOS's Local Network permission
  for names, and has to ask for it itself** (shell 2.13.2). A web
  view's traffic needs none (Apple's TN3179), which is why the iPad app
  reached the Pixel's real addresses on 23 Dec; but without it the web
  view neither announces its own `.local` name nor finds another's, so
  it gathered no address and never reached the Mac app, which offers
  names (kr37's iPad, report 2026-12-25-045753-677ef7). iPadOS doesn't
  ask on a web view's behalf: the shell does, through the same
  `peerAllowed`, by using Bonjour once (desktop-app.md). Allowed, it
  connected to the Mac app in 8 to 17 s. An app at shell 2.13.1 or
  older can take only from Android. [shell.md · Shell 2.13.2]
- **Android's Chrome connects only with "Nearby devices" allowed for
  Chrome** in Android's settings (Android 17, Chrome 159). Chrome doesn't
  ask for it: without it the page offers its addresses, takes the answer
  and stays at "ICE new", and nothing reaches it. A connection that
  doesn't open there says what to allow, in its reason and on an
  offering's card (`peerChromeOnAndroid`, 2.13.004).
- **A page off screen** doesn't answer until its sync next runs, and a
  phone's browser loses its connection when it leaves the screen: in the
  Pixel's Chrome (Home or the power button, in mid-transfer or idle) the
  bytes stop within 8 s, both ends call it lost 24 s after, and the page
  itself runs on for about a minute; coming back connects nothing again
  (desktop/AUDIT-wifi-share.md; tests/timing/meet-phone.js). Android
  freezes a browser or the app left in the background or behind the lock
  screen: nothing in it runs (the Pixel, 23 Dec, by adb). So a phone or
  tablet (a coarse pointer) leaves the noticeboard as its page is hidden
  and checks in again when seen (`peerHidden`, `peerPhoneAway`,
  2.13.011); a computer's hidden page stays in.
- **WebKit offers its IPv6 address under a name it never registers**
  (it registers `.local` names for IPv4 only), so of a WebKit device's
  "2 host udp name" one is usable. And an app's **first** use of local
  names on macOS is held up for seconds while the system sets the app up:
  the Mac app's first offer left with only the dead name, and the next
  try worked (the Mac's own log, 23 Dec). So reading a Nearby offering
  tries a connection that never began ("ICE new" at its limit) once
  more by itself (`offeringReadNearby`; the panel's test did, 2.13.009).
  [2.13 · 23 Dec, "The Wi-Fi share: the audit of the connection"]
- **Speeds over one Wi-Fi:** 1 to 6 MB/s for one connection, where
  plain TCP carried 12: about 1 packet in 100 was lost on the way to
  and from the Pixel, and a data channel's congestion control slows
  for each. Piece size and buffer marks change nothing; several
  connections at once carry more (8 gave 3.9 MB/s where 1 gave 1.0).
  [2.13 · 23 Dec, "The Wi-Fi share: why a connection is slow"]

### What plays where

- **MP3, and AAC in M4A,** play on every device; the recommended setting
  converts every other kind as it comes in, and a shared library holds
  only those (NOTES.md, "Every file playable everywhere").
- **Apple Lossless** plays in WebKit, not in Chrome, Edge or the Windows
  app: converted at import wherever it's imported
  (`isAppleLosslessFile`, `alacImported`). [2.0-2.4 · 2.3.003]
- **WMA plays nowhere,** nor do ALAC outside WebKit and compressed AIFF:
  kept, marked (`needsConvert`) and converted by the converter
  (ffmpeg.wasm) or the scripts in `scripts/`. [1.x · 1.3.048]
- **WebM Opus on macOS 12's WebKit:** `canPlayType` says "probably", but it
  doesn't decode; from the app's address the time runs in silence. The
  samples check finds it, and the can't-be-played dialog offers Convert.
  [2.5 · 20 Nov, "The silent WebM, settled"]
- **What MediaRecorder writes as "AAC"** varies; some browsers write Opus
  in an MP4, which `findMp4AudioCodecFourcc` catches.
- **Playlist files report as audio** (`.m3u8` as `audio/x-mpegurl`), so
  import leaves out playlist extensions first, then takes a file by its
  extension or an `audio/` type (`isImportableAudioFile`).
- **A file that plays but won't decode here** (Apple Lossless in Safari,
  FLAC in Ogg, MP2, AC3, CAF, AMR…) gets its waveform and loudness through
  the converter (`analyzeWithConverter`).

### Memory and long recordings

- **Library records in memory:** the active library's, and up to two
  more while Playing plays from or shows another library (libraries.md,
  "Playing's own library"): each is its tracks' details and waveforms
  (720 numbers a track, most of a record), read only when asked for and
  let go when nothing points to it. If an old iPad struggles, the
  waveforms of a copy are what to leave out first.
- **Decoding a whole file holds all of it as raw samples:** a 2-hour
  stereo teaching is about 2.5 GB. That crashed a phone's tab and made a
  laptop give up with a flat stand-in waveform.
- **A budget for a whole decode** (`wholeDecodeBudgetBytes`, against
  `estimatedDecodedBytes`): 2,000 MB on a computer reporting 8 GB or more,
  1,000 MB on a smaller computer (and every Mac in WebKit, which doesn't
  say), 600 MB on a phone or tablet.
- **Past it, a piece at a time** (`tooLongForWholeDecode`; on a phone or
  tablet any MP3 or WAV; in the desktop app every kind that can be cut,
  `desktopPiecesFirst`): MP3 decoded about 3 minutes at a time (45 s on a
  phone), cut at frames, starting after the Xing/Info frame
  (`analyzeMp3InPieces`, `mp3AudioStart`); WAV read a few MB at a time with
  no decoder (`analyzeWavInPieces`); AAC in M4A frame by frame from the
  sample table, each piece given ADTS headers (`analyzeM4aInPieces`,
  `m4aAacFrames`); FLAC, Ogg (Vorbis, Opus), WebM and plain AAC each cut at
  their own boundaries (`analyzeFlacInPieces`, `analyzeOggInPieces`,
  `analyzeMkvInPieces`, `analyzeAdtsInPieces`). Each piece is placed by the
  file's own timestamps (`makeAlignedAnalyzer`), so the result matches a
  whole decode; all feed `makePieceAnalyzer` and `makeLoudnessMeter`.
  Anything else, or a piece-reading that failed, goes through the
  converter, two minutes at a time (45 s on a phone). Failing that, a
  stand-in waveform and no loudness, marked with the budget of the device
  that tried (`loudness.tooLong`), so a device with a bigger budget tries
  again and the result syncs. [as-of, "Long recordings and memory" (1.4.108,
  1.4.114, 1.4.116); 2.5 · 2.5.035]
- **A background analysis that closed the page** is remembered
  (`guardedAnalysis`, localStorage `37player.analyzing`) and that track
  skipped by that version (`analysisCrashed`). A page that leaves in
  the ordinary way (a reload for Update now, a library switch, a closed
  tab) takes its note with it on `pagehide`: no crash, so the next start
  makes the waveform (2.12.022). A received file that closed
  the page isn't received again until Sync now
  (`sharedDownloadCrashed`; a clean end isn't counted, and a press fetches
  it anyway, 2.8.019), and big files arrive 16 MB at a time, stored
  piece by piece (`sharedReceive`). [1.x · 1.4.060]
- **Long work gives way to the page** (`yieldToPage` in the decoding and
  loudness loops): a 90-minute track used to freeze it for 9 s.
- **The start on an old Mac:** most of a long white window is the webview
  fetching, parsing and compiling the page itself (37-player.html is about
  4 MB), before any of its code runs. [2.5 · 19 Nov, "The Mac mini's
  start-up, measured"]

### Old Macs

What was seen on kr37's parents' Mac mini (Late 2012), 26–27 Nov 2026:

- **OS X 10.9.5, Safari 9.1.3:** 37player.com doesn't load (the
  certificate), nor do many other sites.
- **Sierra 10.12.6, Safari 10.1.2:** the home page, and only part of 37
  Player (the script can't be read).
- **Mojave 10.14.6, Safari 14.1.2:** runs fairly well in Safari, the
  Splitter included (the page's height fixed in 2.7.021, the flutter of a
  turned-up track in 2.7.022). The desktop app there drew part of the
  screen and took no clicks: "SyntaxError: Unexpected token '.'" at the
  page's first `?.`, Mojave's own WebKit being Safari 12's. So the app
  needs 10.15.4.
- **Catalina 10.15.7, the desktop app:** its WebKit lacked Blob's
  `arrayBuffer()`: nothing saved until 2.7.023 filled it in.
- **The cure** is a newer macOS where the hardware allows (Mac mini A1347:
  2010–2011 to 10.13, 2012 to 10.15, 2014 to 12). Firefox ESR 78 is the
  last Firefox for OS X 10.9–10.11 and has its own certificates, but it
  has had no security updates since 2021 and 37 Player hasn't been tried
  in it.
- The SKBC Mac mini (Monterey, macOS 12) is where WebKit's slices, the
  missing SIMD and DecompressionStream, the silent WebM and the desktop
  app's page height (`html.fit-height`: `100vh` came out the title bar
  taller than the window) were found. [as-of, "What it is"; 1.x · 1.4.183,
  1.4.184]

## Decisions, and why

- **The platforms, in order** (kr37, 20 Nov 2026): Macs, then iPads, then
  Windows; Android and Linux matter less. Phones are "handy sometimes",
  not the main target. [NOTES.md]
- **Test what a browser can do, not which device it is** (6 Nov 2026,
  kr37 worried that quirks get lost): eight ways but three engines, so a
  quirk is handled by engine or capability and written under its engine
  here. The setup's advice is the exception, since what it says is about
  the device. [as-of, "Ways to run it"]
- **Minimum requirements** (26 Nov 2026): Safari 13.1, or a current
  Chrome, Edge or Firefox; the desktop app on macOS 10.15.4 or later, or
  Windows 10 or 11. Nothing below is tested or supported, and the line is
  raised when the page uses something newer. [as-of, "What it is"]
- **Older Macs are refused plainly** (kr37, 27 Nov 2026): a half-drawn
  window that takes no clicks is worse than macOS's own message. The home
  page points an older Mac at Safari. [2.6-2.7 · 27 Nov, "Older Macs"]
- **Fill in what an old WebKit lacks, or raise the minimum** (2.7.023): a
  missing method is filled in only where it's missing, from what every
  browser 37 Player runs in has; it isn't a repair. If more turns up there,
  fill it the same way, or raise the desktop app's minimum.
  [2.6-2.7 · 2.7.023]
- **No Web Audio route in Safari before 15** (27 Nov 2026): a track turned
  up there took on a steady flutter, "a gentle helicopter", after any
  hiccup. Playing at its own level beats that. [2.6-2.7 · 2.7.022]
- **One converter, without SIMD, for every device** (kr37, 5 Nov 2026),
  over two builds chosen by a SIMD check: one file, smaller, nothing to
  detect; the output is byte for byte the same, at most 1.25× slower.
  [1.x · 1.4.166]
- **Older iPads and Macs keep working** (20 Oct 2026): no Opus in shared
  libraries, since old Safari can't play it; since 20 Nov 2026 a shared
  library holds only MP3 and AAC in M4A. [1.x · 20 Oct, "File formats and
  converting"; NOTES.md]
- **Apple Lossless converted at import, wherever it's imported** (kr37, 13
  Nov 2026): one conversion where the original is, rather than each device
  converting what it receives. [2.0-2.4 · 2.3.003]
- **Linux needn't be first-class** (kr37, 4 Nov 2026): WebKitGTK's media
  playback is the weakest of the webviews. Windows and the Mac came first;
  the Linux app came in 2.3.000. [1.x · 4 Nov, "v2.0: Tauri 2 for
  storage"]
- **The Home Screen first, on an iPad or iPhone** (28 Oct 2026): installed
  later, there are two half-libraries, since the Home Screen app has
  storage of its own; and a Safari tab may be erased after 7 days.
  [1.x · 1.4.092; backups.md]
- **Very big recordings aren't rewritten in WebKit's storage** (1.4.187,
  kr37 agreed): reading all of it into memory, and sending all of it again,
  cost more than stale tags inside the file. [1.x · 1.4.187]
- **The desktop app reads a piece at a time whenever it can** (kr37, 16
  Nov 2026: crashes come mostly while editing, and that's what makes 37
  Player feel unreliable): a whole decode was the biggest single spike of
  memory there. [2.5 · 2.5.035]
- **A copy in memory, not pieces, for an MP3 turned up in a browser** (29
  Nov 2026): a Blob made of the original's slices took minutes and crashed
  Safari on the iPad. [2.8 · 29 Nov, "Loudness without Web Audio";
  playback.md]
- **No Bluetooth between devices** (20 Nov 2026): far too slow, and no web
  page can use it on an iPhone or iPad. A library without the cloud would
  go over WebRTC (desktop/PLAN-wifi-share.md). [2.5 · 20 Nov, "Idea: personal
  libraries without cloud storage"]

## Agreed, not built

- **Rewriting a very big recording's tags in place, piece by piece,** in
  a folder library: "can come later". [1.x · 1.4.187]
- **A faster start on an old Mac,** if the white window stays long: less
  to parse before the first screen, or WebKit keeping the compiled code.
  Not agreed; measured only. [2.5 · 19 Nov, "The Mac mini's start-up"]
- Open questions about devices (WebKit's Undo of a deleted track without
  its audio, the Linux app's page process aborting in GStreamer, the
  not-loaded guard on a full iPad, the .37p-only picker on an iPad) and
  things to try are in TODO.md, "Still open?" and "For kr37".

## Tests

Run the ones for what you changed (tests/README.md).

- WebKit's storage: webkitstore, zipwebkit, convbytes, dbl (pretending
  WebKit with `window.__p37WebKit`).
- A full device and storage that comes back empty: full, quota,
  notloaded, interrupted.
- Received files and crashes: pieces, dlcrash, crash.
- Long recordings: long, wav, m4apieces, morepieces, convpieces,
  desktopmem, bigfile.
- What plays where: playablehere, conv3 (Apple Lossless: the whole path in
  WebKit, the detector in Chrome), convbroken (a stored SIMD converter).
- Setting up for each device: setup, welcome, carry (an iPhone emulated),
  openwith.
- Touch: ipad, phonecols (Chrome only: their gestures come from Chrome's
  emulation).
- Older WebKit: drive, in its run without DecompressionStream. The Blob
  fill-in, `dvh` under `@supports` and the Web Audio refusal before Safari
  15 have no test: they were tried on the Mac mini.
- The swipe that goes Back (the style only; no trackpad headless):
  swipeback.
- Firefox's reload: switchsend. The Splitter seeking: splreplay. A passing
  error: stuckpause. An unexpected end: endwatch.
- **In WebKit and Firefox:** the engines workflow runs these same tests
  through Playwright (`tests/run-engines.sh`, testing.md). Its WebKit is
  Linux's, playing through GStreamer, not Apple's: an iPad, a Mac's Safari,
  the Mac app and the Linux app are tried by hand.
