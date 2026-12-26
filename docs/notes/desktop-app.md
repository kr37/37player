# The desktop app

The desktop app for Mac, Windows and Linux, and the iPad and Android apps
built from the same shell: the shell around the page, how
the two talk, how recordings are served, the page's updates and the app's
own, builds and channels, signing, the wry patch, the watch, closing, and
what differs on each system. As of 2.8.011 (30 Nov 2026; shell 2.8.0). The
words in brackets say where the full entry is: a file in docs/history/ and
the version or date to search for. "shell" is docs/history/shell.md, the
shell's own log by shell version, which only the `desktop` branch keeps
(until `desktop-notes` is merged into it, it's on that branch; `desktop`'s
NOTES.md has the same entries). The shell's source is on `desktop`
(`desktop/src-tauri`); the plans and reports behind it are
desktop/PAGE-UPDATES.md (page updates), desktop/AUDIT-boundaries.md (every
place the page and the shell talk, 20–28 Nov 2026), desktop/FILES-DESIGN.md
(the files backend) and, on `desktop`, desktop/SPIKE-RESULTS.md (the
Windows spike of 4–5 Nov 2026).

## What this touches

A change here can reach these; read the other file's part first.

- **Libraries** (libraries.md): in the app every library is a folder
  (`STORAGE_KIND` "desktop": a `FolderLibraryStore` over `DesktopDirHandle`),
  known to the shell as a root (`lib-<id>`; a folder used in place
  `in-<library>-<n>`). Finding libraries by their marker
  (`fs_find_libraries`), copies of one library, the folder following the
  name (`fs_root_rename`), the Trash (`fs_root_trash`) and Use in place are
  the shell's file commands. A change to files.rs is a change there.
- **Files** (import-and-files.md): big files are `DiskBlob`s read where they
  lie (`DISK_BLOB_MIN`); the converter reads through the shell's address
  (`converterInput`); tag writes copy the sound on disk (`fs_append_range`);
  the shell types what it serves by its first bytes, and a recording whose
  name and content disagree is played through a `/.p37type.<ext>` tail;
  files opened with the app come in through the shell.
- **Playback** (playback.md): every recording plays from the shell's
  address (`audioRecordForPlay`), silences come from it (`_silence`), MP3s
  are turned up as it serves them (`/.p37gain.<n>.mp3`), and the app starts
  the sound engine as it opens (`ensureLevelCtx`). A change to how the shell
  serves a file is a change to playback.
- **Sync** (sync.md): a recording is sent read where it lies and received
  onto one file (`sharedReceiveOnDisk`: `fs_write` appending, `fs_copy`);
  closing asks while something is being sent (`closingWouldStop`).
- **Google Drive** (google-drive.md): sign-in happens in the person's
  browser and comes back to the shell (oauth.rs, `p37_google_signin`).
- **Backups** (backups.md): a desktop library is ordinary files, so there
  are no backup prompts (`libraryIsFolder`); device.json and each
  library's local.json keep what the webview's storage held.
- **Screens** (screens.md): Size is the webview's zoom (`p37_zoom`); the
  page's height comes from the window (`fit-height`); About names the
  channel; the Install guide offers the app; the shell's own dialogs speak
  in the page's words; Print on Edit Playlists prints from the window
  (`printSheetsInWindow`, below).
- **Platforms** (platforms.md): the Mac app is the system's WebKit, as old
  as that Mac's Safari; Windows is WebView2; Linux is WebKitGTK with
  GStreamer. A quirk found in the app may be the engine's, not the shell's.
- **Testing** (testing.md): the shell's watch writes into the playback log,
  and so does how long its writes took; feedback reports come from the app
  through feedback.php; a crash is read with the build's symbols.
- **Version numbers** (NOTES.md): a page that calls on something new in
  the shell moves the minor number, the page's and the shell's together.
- **The start** (screens.md, "Redraws"): the folders used in place read
  ahead of the first Play, the device's settings mirrored to the app and
  the check for a newer app run from the start's list (`startJobsRun`,
  2.9.046).

## How it works now

### What it is

- **A Tauri 2 shell (Rust) around the same page.** The JavaScript keeps
  every decision; the shell holds the window, reaches the folders the
  person chose, serves recordings, keeps a few files of its own and updates
  itself and the page. [1.x · 4 Nov, "v2.0: Tauri 2 for storage"]
- **Engines:** the Mac's own WebKit (WKWebView; a universal build, Intel
  and Apple silicon); Windows' WebView2 (Chromium); on Linux WebKitGTK 4.1,
  x86_64 only.
- **The identifier is `com.player37.app`** (2.0 on, d and m builds alike;
  `com.pujaplayer.app` from shell 2.14.0, below). It names the app's data
  folder (`roots.json`, `device.json`, `pages/`, `running.json`) and the
  webview's storage.
  [1.x · 6 Nov, "What the numbers mean"; 2.0-2.4 · 13 Nov, "The branch `desktop`"]
- **The page's address:** `tauri://localhost` on the Mac and Linux;
  `tauri.localhost` on Windows (tauri.conf.json has `useHttpsScheme`).
  Chosen once and never changed: the webview's storage belongs to the
  address. feedback.php and token.php let these origins in.
  [1.x · 1.4.187, 1.4.200]
- **The source** (`desktop/src-tauri/src` on `desktop`): lib.rs (the
  window, the menu, closing, the command list, p37lib), files.rs (roots,
  the file commands, serving recordings, silences), fileserver.rs (Linux's
  local server), pages.rs (page updates), updates.rs (the app's own),
  device.rs, watch.rs, closing.rs, oauth.rs, mp3gain.rs. `desktop/copy-app.mjs`
  puts the page, help.json, the converter (ffmpeg.wasm, no SIMD) and the
  starter track into dist/; on the app's address the page takes them from
  beside itself (`servedBesideApp`).
- **One instance:** a second launch brings the window forward and hands
  over any files it was given. **The window fits the screen:** 1300×900 at
  most, never bigger than the screen's free area (`fit_window`).
- **The Mac's menu bar:** 37 Player (About, Hide, Quit, which is the app's
  own item so it asks the page), Edit (Undo to Select All, acting in the
  page) and Window. [2.5 · 15 Nov, "For later: the Mac app's menu bar"]
- **Sound starts without a click:** wry's autoplay is on in every engine;
  the page starts its sound engine as it opens. [2.6-2.7 · 2.6.009]
- **The page's height** comes from `window.innerHeight` (`html.fit-height`,
  `--app-h`): in Monterey's WebKit `100vh` came out 28 px (the title bar)
  taller than the window, cutting off the bottom.
  [1.x · 1.4.184]

### How the page and the shell talk

- **In the app** (`IN_DESKTOP_APP`), the shell's init script sets
  `window.__p37Bridge` (2) and `window.__p37Device` before the page runs;
  with bridge 2 the libraries are folders (`STORAGE_KIND`).
- **What the shell can do:** `p37_shell_info` (`desktopShellCheck`, kept in
  `desktopShell`): its version, its bridge, and a flag for each call added
  since: `pages`, `device`, `updates`, `zoom`, `trash`, `watch`,
  `append_range`, `typed_path`, `opened`, `slow_route`, `close_seen`,
  `silence`, `append_at`, `page_progress`, `update_progress`, `mp3_gain`,
  `system` (the Mac's version), `files_http` (Linux's server) and
  `bytes_http` (the Android app's server, for file bytes), `save_out`
  (the Android app's Save to… screen), `busy` (the Android app's
  notification while busy), `offering` (it can read offerings: only a
  build that was given the apps' key), `links` (links that open the
  app), and since 2.13.0 "disk_free" (the shell's command for a
  library's disk's free and whole size: `libraryDiskFree`, for a shared
  library's "Bring everything here?", 2.14.008) and `local_network`
  (`p37_local_network`: Android 17's permission and, from shell 2.13.2,
  iPadOS's and iOS's Local Network, which has no call of its own, so the
  app announces a Bonjour service and looks for it: its state or its
  question; "none" on a computer). The page
  uses a newer call only when the shell says it has it, and otherwise
  behaves as before.
- **What the page can't do without:** `<meta name="desktop-bridge">`
  (`DESKTOP_BRIDGE_NEEDED`; 1 today). A downloaded page asking more isn't
  used by the shell, and a page whose shell is too old says to download the
  newer app (`desktopShellOldTitle`).
- **Every call** goes through `desktopInvoke`, which refuses any change to a
  folder used in place (`desktopChangedRoots`), or `desktopInvokeMoving`;
  both pass through `desktopNoteRoute`, which keeps the calls not yet
  answered (`desktopCallsUnderWay`, named when a save runs long) and
  notices Tauri's slower route (below).
- **Messages from the shell:** `p37-close-requested`, `p37-page-ready`,
  `p37-files-opened`, `p37-shell-update-progress`.
- **The shell's threads.** Its main thread draws the window, takes in every
  message from the page (on the Mac reading its body 1 MB at a time, to its
  end; wry read 128 bytes at a time: shell 2.8.1) and hands every answer to
  WebKit. Every picker is a sheet on the window, WebKit's (shell 2.8.1) and
  the shell's folder choosers alike, so an open one holds the window, not
  the main thread. Every command
  that may wait for a disk runs on Tauri's pool for blocking work
  (`blocking`, which grows as needed), never on the main thread or the
  shared pool (one thread per core), where a 2 GB copy or an open folder
  chooser held up every other command. Where order matters it's kept: each
  device.json write takes its turn and an older one never lands after a
  newer one; roots.json is saved one at a time; `fs_root_default` makes one
  folder at a time; kept pages are read before the pages' lock is taken.
  [shell · 2.6.1; 2.0-2.4 · 2.2.000, "From the Mac mini, 8 Nov"]
- **Answers to WebKit on the Mac go on the main thread.** WebKit cancels a
  request on its main thread, and wry checks a request is alive before each
  step of an answer; answered from another thread, a cancel could land
  between the two and the app aborted. p37lib reads on its own thread and
  answers through `run_on_main_thread` (shell 2.5.7), and wry itself is
  patched to hand every answer to the main queue, Tauri's command replies
  included (shell 2.5.8: `desktop/vendor/wry`, through `[patch.crates-io]`;
  `desktop/vendor/wry/PATCHED-FOR-37-PLAYER.md` says how to carry it to a
  newer wry). Windows and Linux answered on their main threads already.
  [2.5 · 20 Nov, "Shell 2.5.7", "Shell 2.5.8", "Upstream"; 2.5 · 2.5.058]
- **The rest of the wry patch** (shell 2.8.1): WebKit's file picker is a
  sheet on the window (`beginSheetModalForWindow`), not `runModal()`, an
  app-wide modal loop run inside WebKit's callback (with recordings coming
  in, a choice never reached the page and the window once took no clicks
  after Cancel); WebKit's completion handler is called exactly once, the
  window closing under the sheet included, since one let go uncalled raises
  and aborts the app (`OpenPanelAnswer`). A request's body is read 1 MB at
  a time until the stream says it ended; one cut short by an error is
  marked, and `fs_write` refuses it. [2.8 · 2.8.017]
- **Tauri's slower route.** When one request on Tauri's own route (a fetch
  to `ipc://localhost/<command>`) fails, Tauri sends it again by the
  webview's message route and stays there until the page reloads; there a
  write's bytes come as a JSON list of numbers and, on the Mac, a read's
  answer too. The shell takes either (`body_bytes`) and answers a write
  "slow"; the page makes a read's numbers bytes again, logs the switch once
  (`desktopIpcSwitched`) and, when nothing would stop, offers **"37
  Player's window should restart"** (Restart now / Not now): the notice
  board calls the offer once `safeToClose` is true
  (`desktopIpcOfferSoon`, then `desktopIpcOfferRestart` in its turn among
  the dialogs; Not now asks again after 10 minutes; a 5 s clock before
  2.9.055). Never seen in a log on a computer but at a reload, whose
  cut-off calls Tauri sends again that way: the page on its way out
  takes none for the switch (`pageGoing`, 2.12.022; testing.md, the
  logs). Insurance. On Android it's
  the only route (Tauri never uses its own there: Android's web view can't
  hand a request's body to the app), so the page only logs it, once, and
  offers no restart (`desktopIpcOnlyRoute`, by the user agent).
  [2.6-2.7 · 2.7.000 · 2.11.003]

### Files: roots, commands and addresses

- **Roots** are the only folders the shell reaches, each by a name on its
  list (`roots.json`): `lib-<id>` (a library's folder), `in-<library>-<n>`
  (a folder used in place), `open-<n>` (a file opened with 37 Player, read
  only, this run only, never saved). Only the person adds a root: the
  system's folder dialog, or the default place `Music/37 Player
  Libraries/<name>`. Every path is checked inside its root: no `..`,
  nothing absolute, no `\`, `:` or NUL, no way out through a link.
  [1.x · 4 Nov, "Groundwork for bridge 2"; 2.6-2.7 · 2.6.000]
- **The file commands:** `fs_list`, `fs_stat`, `fs_read` (a range),
  `fs_write` (the bytes as the body, written aside and swapped in; with
  `p37-append` onto `<name>.p37part`, and `p37-at` saying the size it
  expects), `fs_copy`, `fs_append_range`, `fs_rename`, `fs_remove`,
  `fs_mkdir`, `fs_tidy_leftovers`, `fs_mp3_turnable`. For roots and
  libraries: `fs_roots`, `fs_root_default`, `fs_root_choose`,
  `fs_root_choose_library`, `fs_root_forget`, `fs_root_info`,
  `fs_root_rename`, `fs_root_show` (Finder, Explorer, `xdg-open`),
  `fs_root_trash`, `fs_root_use_found`, `fs_place`, `fs_place_default`,
  `fs_find_libraries`, `fs_places_restore`, `fs_remove_if_empty`. What each
  is for in a library: libraries.md.
- **A recording's address, p37lib:** `p37lib://localhost/<root>/<path>` on
  the Mac, `p37lib.localhost` over http(s) on Windows (`convertFileSrc`;
  `isP37libUrl` knows both). Each request is read on a thread of its own and
  answered with Range; an open-ended Range gets at most 4 MB at a time
  (`SERVE_PIECE`), and a request with no Range gets the whole file (a drag
  out of the Windows app asks that way). The type comes from the file's
  first bytes, else its extension (`mime_for_file`). Two tails are taken
  off before the file is found: `/.p37type.<ext>` (`strip_type_suffix`,
  shell 2.5.6) and `/.p37gain.<n>.mp3` (mp3gain.rs, shell 2.8.0). It answers
  CORS, a preflight included (shell 2.2.2), so the converter's worker can
  read with synchronous Range requests, and a recording marked
  `crossOrigin = "anonymous"` can go through Web Audio.
  [1.x · 1.4.194; 2.5 · 2.5.048, 2.5.057; shell · 2.2.2, 2.7.9, 2.7.11]
- **Silences:** `…/_silence/<ms>` is a silent WAV made on request (8 kHz,
  8-bit mono, up to 2 minutes, Range answered), no file kept anywhere;
  `_silence` is never a root's name. [2.6-2.7 · 2.7.007; shell · 2.7.4]
- **Linux's local server** (fileserver.rs, shell 2.5.0): WebKitGTK plays a
  blob from the wrong place and refuses p37lib for audio, but plays http
  correctly. So on Linux the shell listens on `http://127.0.0.1:<port>/<secret>/`,
  the port and the secret new at each start, with the same roots and
  checks, Range, 64 KB at a time from the disk, a thread per request, and a
  200 ms wait after an accept error (shell 2.7.9). It says where in
  `files_http`; the page uses it for every recording in a library folder
  (`desktopHttpUrlFor`, `isDesktopHttpUrl`) and doesn't keep such an
  address between plays (it names the file's place). [2.5 · 2.5.000]
- **Android's file bytes** (2.11.004, the `android` branch's shell): Tauri
  never uses its own route on Android, so `fs_write`'s and `fs_read`'s bytes
  went as JSON lists of numbers, about 1.5 MB a second (571 MB in 388 s on
  kr37's Pixel 6a, the library's files held meanwhile). There the same
  server takes writes too, and the shell says where in `bytes_http` (not
  `files_http`: the app's own player plays there). `desktopInvoke` sends
  fs_write's pieces as PUTs, with the same headers, as a Blob
  (`desktopPutBytes`), and fs_read as a GET with a Range
  (`desktopGetBytes`); a read the server refuses is asked of fs_read, so
  its error is the shell's. Measured on the Pixel: writes about 20 MB a
  second, reads about 300. [2.11.004]
- **Saving a file the page made, on Android** (2.11.005, the `android`
  branch's shell): its web view takes no downloads, so an export, a backup,
  a log's Save as a file or a cover picture was made and dropped (kr37's
  Pixel 6a). Every such file goes through `downloadBlob`; where the shell
  says `save_out`, `saveOutOnAndroid` writes it into the shell's "outbox"
  (a folder of its own, emptied at each start) by the file server, in
  pieces (`SAVE_OUT_PIECE`), and `p37_save_out` opens Android's Save to…
  screen, which puts it where the person picks and removes it from the
  outbox. "Saved: <name>" is said; backing out says nothing, and a backup
  backed out of doesn't count as made. [2.11.005]
- **Busy off screen, on Android** (2.11.006, the `android` branch's shell):
  hidden, a page is frozen by the web view a minute after the app leaves
  the screen. Where the shell says `busy`, `desktopSayBusy` tells it what
  the operation bar says (at most every 2 s, `BUSY_SAY_MS`), or that
  nothing is under way, by `p37_busy`. While busy, the app shows a quiet
  notification (which opens the app) and
  keeps the page shown to its web view when it leaves the screen, so it
  isn't frozen; when the work ends off screen, the page is hidden again.
  [2.11.006] Android won't start the notification for an app already off
  screen ("Background started FGS: Disallowed" five seconds after leaving,
  kr37's Pixel 6a), and then freezes the whole app about 70 s after it
  left, keeping the page shown or not; at the moment of leaving it still
  allows it. So a shared library's change not yet sent goes at once on
  leaving (`sharedSendOnLeaving`, sync.md), and off screen "nothing under
  way" waits 3 s (`BUSY_END_HIDDEN_MS`), lest one job ending as the next
  begins stop the notification for good. [2.11.010]
- **Big files** are `DiskBlob`s over 32 MB (`DISK_BLOB_MIN`), read from the
  shell in pieces of at most 8 MB only when read; writes over 8 MB go in
  8 MB pieces into `.p37part`, renamed on at the end once its size is
  right; whole files are copied by the shell, never through the page.
  [1.x · 1.4.194; 2.6-2.7 · 2.7.008]
- **Leftovers:** `fs_tidy_leftovers` removes `.p37part` and the shell's
  hidden `.p37tmp-` files more than a day old from a library's own folder,
  never from a folder used in place (`desktopTidyLeftovers`, with the files
  store's tidy). [2.6-2.7 · 2.7.008]

### The device's own settings

- The shell keeps `device.json` in the app's data folder (device.rs: only
  known keys, string values, written beside and renamed, the one before kept
  as `device.json.bak`) and hands it to the page before it runs. The page
  (`DEVICE_MIRROR_KEYS`: the list of libraries, the device's settings, the
  Library table's columns, storage kind, automatic restore, Drive sign-in,
  the playback and background logs) puts back any key missing from
  localStorage and logs it, and sends them all a second after any change
  (`p37_device_put`). A shell leaves out a key it doesn't know and keeps
  the rest (the background log until shell 2.9.3, so a wiped webview lost
  it); shell 2.5.3 refused the whole write for one, so a key a shell
  refuses is dropped and the rest sent again (`deviceMirrorRefused`).
  [1.x · 1.4.192; shell.md on `desktop`, "Shell 2.9.3"]
- A library's own small values go into its folder as `37 Player's own
  files/local.json` (`libraryMirrorKeys`). [1.x · 1.4.195]
- So the **wipe test** passes: delete the webview's storage, then the app's
  data folder too, and the libraries are found again in their place, still
  joined, the folders used in place put back from the library's own record
  (`fs_places_restore`). [2.0-2.4 · 2.0.004; 2.2.009, "From the Mac mini, 11 Nov"]

### The page updates itself (pages.rs)

- **Signed pages:** `.github/workflows/page-release.yml` signs the page
  (`index.html`, `help.json`, their `.sig`, a `page.json`) on every push:
  `main` to the release `page-latest`, `dev` to `page-test`. The key pair is
  kr37's (public in `desktop/src-tauri/page-key.pub`, private in the secret
  `TAURI_SIGNING_PRIVATE_KEY`); the same key signs the app's own updates.
- **A build follows one channel**, fixed when it's built
  (`P37_PAGE_CHANNEL`): an m build `page-latest`, a d build `page-test`.
  Each channel's pages are kept apart in the data folder (`pages/latest`,
  `pages/test`).
- **Checking:** about every 20 hours (looked at hourly, from a minute after
  the start) and when About's Check for updates asks (`p37_page_check`). The
  shell, not the page, downloads, so a page whose check is broken can
  still be replaced: `page.json` first, then the files if newer, size- and
  time-limited, written beside and renamed, checked against the key and
  the bridge. One check at a time, with a folder of its own; a kept page
  that's incomplete or altered is removed and fetched again. The newest two
  are kept, and the one running. [shell · 2.5.1]
- **Which page runs:** at the start the newest usable kept page, served as
  the app's own `index.html` and `help.json` (the same address, so the same
  storage), else the one the app was built with, which is never replaced.
  Used from the next start, or at once with **Update now** (`p37_page_switch`;
  the window reloads; if the shell names no different version the page says
  so, `desktopSwitchFailed`, and stops offering it). [1.x · 6 Nov, "The
  desktop app's page updates itself"]
- **A page that doesn't start** is put aside and the one before it opens
  (`swReverted` says so, and the background log; the shell says it once,
  so every ask of `p37_page_info` goes through `notePageInfo`, 2.11.003):
  a new page says it started (`p37_page_ok`, from
  `signalAppUp`, once its library has loaded) and that its start is getting
  on (`p37_page_progress` at each step, `desktopStartProgress`; and while
  a question is open for the person, from the start watch's tick, since
  2.9.006); the shell gives up after a minute on screen with no progress
  at all or ten minutes on screen in all (`START_QUIET_MS`,
  `START_TOTAL_MS`, `watch_page`), or after two starts without word. About
  can set a page aside by hand. As in the browser's watchdog (2.9.006),
  both clocks stand still while the window is hidden or minimized (on a
  Mac, also wholly covered or on another Space: AppKit's occlusion state,
  which WebKit goes by) and while the computer sleeps, and go on from
  where they were when it's shown (`StartClock`, shell 2.9.2): a page the
  system holds back there can say nothing. [2.6-2.7 · 2.7.010; shell ·
  2.7.6, 2.9.2; 2.9 · 2.9.006]
- **A build carries the newest page** of its channel's branch
  (`copy-app.mjs` with `P37_PAGE_BRANCH`), and refuses one that needs a
  newer bridge than the shell has. [shell · 13 Nov, "A build carries the newest page"]

### The app updates itself (updates.rs)

- Tauri's updater plugin, its packages signed with the page key. Its
  channel's `latest.json`: `desktop-latest` for an m build,
  `desktop-latest-dev` for a d build.
- **When:** the start's list's last job, not before 90 s after the screen
  is drawn (`shellUpdateAtStart`; on a start whose library didn't load, on
  a timer of its own, `shellUpdateLater`), once a start, only when
  nothing would stop (the notice board's `safeToClose`: nothing playing,
  sent, copied or waiting to be saved) and in its turn among the dialogs: "A new
  version of the desktop app …" **Update and restart** / **Not now** (until
  the next start). Check for updates looks for a newer app first, since it
  brings its own page. It saves before installing. [2.0-2.4 · 2.2.040]
- **The download** shows its progress with a **Cancel** (`offerShellUpdate`,
  `p37_shell_update_cancel`) and is given up after a minute with nothing
  arriving or 30 minutes in all; once whole and checked, installing goes on.
  Windows installs passively. [2.6-2.7 · 2.7.011; shell · 2.7.7]
- **The Linux app doesn't update itself:** the updater replaces only an
  AppImage, so a .deb or .rpm says `updates` false (`can_update_itself`).
  Its pages still update; the Install guide says to download the app again
  now and then. [2.0-2.4 · 2.3.000, "The Linux app on the home page"; shell · 2.7.12]

### PujaPlayer was 37 Player (renamed.rs, shell 2.14.0)

- On branch `pujaplayer` (build 121d on): 37 Player becomes PujaPlayer
  (`com.pujaplayer.app`). Folders' and files' names, the program's name,
  the `player37:` scheme and the addresses stay.
- **First start:** `carry_over` copies 37 Player's data folder
  (`roots.json`, `pages/`, `device.json`; never `running.json`), once
  (`carried.json`); the page fills the rest as after a wiped webview.
  `p37_shell_info` says `carried` (logged) and `app_name` (`appOwnName`).
- **A Mac:** an update leaves the file "37 Player.app", which renames
  itself and starts again (`mac_bundle_name`). A 37 Player left in
  Applications: asked once whether it may go to the Trash
  (`offer_old_app_trash`), since two apps would write the same libraries.
- **Windows:** the installer runs 37 Player's uninstaller
  (windows/hooks.nsh); the .msi keeps its upgrade code. **Linux:** the
  packages replace `37-player`. **iPad, Android:** a new app; the old
  one's libraries are out of its reach.
- New folder name suggested (shell 2.14.1). [shell.md, "Shell 2.14.0"; 2.14 · 2.14.000]

### Builds, channels and releases

- **`desktop-mac.yml`** (on `desktop`): a push to `desktop` makes a **d**
  build; Run workflow with channel **main** makes an **m** build; the
  `page_branch` input makes a build carry a page branch's page. Jobs: mac
  (universal, signed and notarized), windows (an NSIS setup.exe and an .msi,
  not signed), linux (ubuntu-22.04, so WebKitGTK 4.1: a .deb and an .rpm),
  each running `cargo test` first; a failed Linux build doesn't hold up the
  others. Published as a pre-release `desktop-test-<n>`, titled "37 Player
  <page> for computers (build N, app <shell>)", files named by version
  (`37-Player-<v>-mac.dmg`, `…-windows-setup.exe`, `…-windows.msi`,
  `…-linux-amd64.deb`, `…-linux-x86_64.rpm`), with the update packages and
  their signatures, and the Mac's symbols.
  [2.0-2.4 · 2.2.000, "the middle number is the bridge"; 2.2.017, "Builds 32d and 33m"]
- **`desktop-latest.yml`** (on `main`, since GitHub runs `workflow_run`
  from the default branch): copies a build's installers to fixed names on
  `desktop-latest` (the home page's; m builds, run by hand with
  the build number) or `desktop-latest-dev` (the test site's; the
  newest d build by itself after each build), and writes `latest.json`,
  with no Linux entry. The home page links to those fixed addresses and
  reads the version from GitHub. [2.0-2.4 · 7 Nov, "The desktop app on the home page"]
- **Also on `main`:** `notary-status.yml` (Apple's notarizations, run by
  hand), `tag-versions.yml` (a tag for each page version, `v2.8.011`, so any
  version's page can be downloaded), `tests-engines.yml` (WebKit and
  Firefox runs). [1.x · 6 Nov, "What the numbers mean"]
- **d and m are one app to the computer:** the same identifier, data folder
  and libraries; installing one replaces the other, and each runs its own
  channel's pages at once. [2.0-2.4 · 7 Nov, "m and d builds"]
- **Who runs them:** Claude sessions make the builds (`gh api -X POST
  …/actions/workflows/<file>/dispatches`); kr37 runs "Desktop app on the
  home page" to put an m build on 37player.com.
- **The branch `desktop`** holds the source (`desktop/src-tauri`,
  `desktop/vendor/wry`) and `main` merged in now and then; it was
  `tauri-spike` until 13 Nov 2026. A push there changing anything under
  `desktop/` makes a build, so plans live in `docs/`.
  [2.0-2.4 · 13 Nov, "The branch `desktop`"]
- **The iPad and Android apps are built at a desk,** not on GitHub:
  desktop/ios-run.sh (an iPad or iPhone by cable; Xcode and the team's ID)
  and desktop/android-run.sh (an Android phone by USB, USB debugging on;
  Android Studio's JDK, the SDK and an NDK), each a debug build put straight
  on the device and started. Both carry dev's newest page and follow dev's
  pages, as a d build does; `P37_PAGE_BRANCH=` (set, empty) builds with the
  checkout's own page, for one not yet pushed. The apps' Drive key comes
  from `GOOGLE_DRIVE_APPS_KEY` in the shell they're run from (above,
  "Offerings are read by the shell"). testing.md, "On a real phone
  or tablet", says how to watch and drive what's on the device. Neither has
  a release build or a store's signing yet. [shell · 2.10.3; 18 Dec 2026,
  "desktop/android-run.sh"]

### Signing

- **Mac:** signed with kr37's Developer ID Application certificate and
  notarized (builds since 39d, 12 Nov 2026; the certificate runs to
  12 Dec 2027). The mac job imports the certificate into a keychain of its
  own, Tauri signs the app, the .dmg is signed and sent to Apple, waited for
  up to 45 minutes and stapled if accepted; not back in time, it's
  published signed anyway and the notarization lands by itself. Six secrets
  (`APPLE_CERTIFICATE` and the like); without them the build is unsigned.
  macOS asks only whether to open an app from the internet.
  [shell · 12 Nov, "The Mac build is signed and notarized"; 2.0-2.4 · 2.3.002]
- **Windows isn't signed:** SmartScreen → More info → Run anyway, and the
  Install guide says so. **Linux packages** aren't signed.
- **Reading a Mac crash:** each build attaches `*-mac-symbols.zip`
  (dSYMs); match its UUID with the report's, then `llvm-symbolizer
  --obj=…/DWARF/player37_desktop --inlining` with 0x100000000 plus each
  frame's offset (or `atos`). [1.x · 6 Nov, "Reading a desktop crash"; 2.5 · 2.5.058]

### Versions

- The page has its own version (`APP_VERSION`); the shell's (tauri.conf.json
  and Cargo.toml) is the page's as of the shell's own last change, like
  sync.php's, and it's the installers' (an MSI takes three parts only).
  About shows both. [1.x · 4 Nov, "Version numbers in the desktop app"]
- **The minor number follows the shell:** when a page calls, or could call,
  on something earlier shells don't have, the page's and the shell's go up
  together (x.y.000 and x.y.0): 2.3 (the app's update, the chosen copy),
  2.4 (zoom), 2.5 (Linux's server), 2.6 (Open with), 2.7 (the audit's
  calls), 2.8 (MP3s turned as served), 2.9 (printing the window), 2.10
  (Move's files to the Trash, `fs_trash`), 2.11 (Choose audio files… by
  path, `fs_files_choose`), 2.12 (offerings read by the shell,
  `p37_offering_read`; links are 2.12.1 and page 2.12.001, an optional
  flag), 2.13 (the Wi-Fi share's two). A shell
  change the page doesn't call
  on moves only the third number. [2.0-2.4 · 2.3.000, "The minor version follows the shell"]
- **The bridge** is what the shell can do that a page may need; 2 since
  2.0 (libraries in folders). The page's `desktop-bridge` is what it can't
  work without; the audit's calls were kept optional so it needn't rise
  (below).

### Closing and quitting (closing.rs)

- Closing the window, the menu's Quit and the system's quit are held back
  and the page asked (`p37-close-requested`). The page answers at once
  (`desktopCloseSeen`: `p37_close_seen`, which at its start also hands the
  shell its dialogs' words in the page's language), asks if something would
  stop (`closingWouldStop`: playing, sending, a copy, a save running long),
  saves (`desktopSaveBeforeQuit`: past 10 s, `QUIT_SAVE_ASK_MS`, it asks
  **Wait** / **Quit anyway**) and then says `p37_quit`.
- **A page that doesn't answer:** after 5 s unanswered, the next close or
  Quit gets the system's own "37 Player isn't responding" (Quit / Wait);
  when the system asked (a log-out, a restart, the Dock's Quit) it comes by
  itself after 10 s; a page noted as not answering gets it at once.
  [2.6-2.7 · 2.7.001; shell · 2.7.1]

### The watch (watch.rs)

- **The window not answering:** a thread asks the main thread to run a
  no-op every 250 ms and counts a wait over 2 s as a stall (when, how long,
  in front or not); a tick that comes far too late is the computer asleep.
- **How the last session ended:** `running.json`, renewed every 30 s and
  removed on a clean exit, so one found at the start means it didn't close
  normally, with the first Rust panic's message if any. A close while the
  page wasn't answering, or with stalls nobody took, keeps it with
  `closed`, so the next start says so. [2.5 · 2.5.035, "What the desktop
  app saw"; 2.6-2.7 · 2.7.025]
- **The page not answering:** the page asks `p37_watch` every 20 s
  (`desktopWatchPoll`), saying whether it's hidden with nothing playing
  (`desktopMaySleep`, told again at once when that changes:
  `desktopWatchTell`). The shell notes a page silent for a minute in front,
  or five minutes away from the front, at once in `running.json`
  (`page_silent_since`, with `main_stalled_since`); a hidden page playing
  nothing isn't counted until it comes to the front, and a computer asleep
  never is. All of it goes into the playback log.
  [2.6-2.7 · 2.7.006, 2.7.016; shell · 2.7.3, 2.7.10]
- **Only recorded, never acted on:** nothing reloads or restarts because
  the page went quiet.
- **How long writes take** (shell 2.8.1, page 2.8.017): the Mac's wry says
  how long it took to read each body on the main thread
  (`p37-body-read-us`), and `fs_write` counts its writes with that and the
  rest of the command (`WriteTimes`), handed over at the next `p37_watch`
  (`writes`). The page adds its own time from each write's ask to its answer
  and logs one line every five minutes while writes go on, and once they
  stop (`desktopWritesNote`), only for 16 MB or more or an answer of a
  second or more. First measured on kr37's MacBook (3 Dec, report
  2026-12-04-003849): 798 writes, 1.9 GB in five minutes of a catch-up,
  each answered in 10 ms on average and 40 ms at most, its bodies all
  whole (none read as a stream). So writes don't hold up the window, and
  the shell receiving recordings itself isn't needed. [2.8 · 2.8.017,
  "The writes' times, first measured"]
- **The page's process ending** (WebKit's page process crashing, or the
  system ending it for memory) is logged and the window reloaded; a third
  time within two minutes, the system's dialog asks **"37 Player's window
  keeps stopping"** (Reload / Quit). Mac: Tauri's
  `on_web_content_process_terminate`; Windows: WebView2's `ProcessFailed`
  (`windows_page_watch`; WebView2 itself gone goes straight to the
  dialog); Linux: WebKitGTK's `web-process-terminated` (`linux_page_watch`).
  [2.6-2.7 · 2.7.005; shell · 2.7.2, 2.7.13, 2.7.14]
- **The start's watch:** before its library opens the page waits on the
  shell several times; after 8 s "37 Player is taking long to start" names
  the step (`startWatchBegin`, `startStepIs`), and the log has each wait.
  [2.6-2.7 · 2.7.004]
- **Big moves** of 16 MB or more through the page are logged (`bigMoveLog`),
  and a start that was a reload says so. [2.5 · 2.5.035]

### Files opened with 37 Player

- The Mac app is listed for audio (`tauri.macos.conf.json`: `public.audio`
  and the usual extensions, role Viewer, rank Alternate, so it's under Open
  with but never the default by itself) and gets the files as an Apple
  Event, at the start or while running. Windows and Linux register
  nothing; files given on the command line, or handed over by a second
  launch, are taken.
- Each file is a read-only root for this run (`open-<n>`); the shell keeps
  them until the page asks (`p37_opened_take`, `desktopOpenedFilesStart`,
  `desktopTakeOpenedFiles`), and they go to the same question as a browser's
  (`takeOpenedFiles`). [2.6-2.7 · 2.6.000]

### Other things the shell does

- **Size** is the webview's zoom (`p37_zoom`, `desktopShellZooms`), so
  all grows together and stays sharp: 1 to 2 in shells to 2.14.1, below
  which the page shrinks itself (`desktopShellZoomMin`, the shell's
  `zoom_min`). [2.0-2.4 · 2.4.000; 2.14.003] The page sizes itself on
  Android (wry's zoom does nothing; `save_out`: no zoom,
  `desktopShellZoomsReally`, 2.11.008) and on an iPad or iPhone, where
  dialogs went off centre (`shellZoomOffCentre`, 2.14.011).
- **Offerings are read by the shell** (offering.rs, shell 2.12.0;
  google-drive.md, "Taking one"): Google refuses the site's key from the
  apps' page, so `p37_offering_read` asks Google's Drive API for one file
  shared by link, with a key of the apps' own: its contents (`start` to
  `end`), or only whether it's there (`details`).
  Small answers go back to the page (base64, at most 8 MB); given a root,
  a path and `at`, the bytes are appended to that file in the library's
  folder instead, only if the file is `at` bytes long (files.rs's own
  check, made before Google is asked), and the answer is the count. The
  answer carries Google's status and, read from `Content-Range`, the
  whole size; a 403 that is an HTML page is Google's "automated queries"
  refusal (`held`). Any other failure comes back with Google's words,
  the key and the file's ID taken out of them; nothing of either is
  logged. On the blocking pool, with time limits of its own.
  **The key** (kr37 made it, 20 Dec 2026: the Drive API only, no
  application restriction, since a key can be limited to one kind of app
  and there are five) is never in the page or the repository: it's
  compiled in from the environment, `GOOGLE_DRIVE_APPS_KEY` (the GitHub
  secret of that name, in desktop-mac.yml's three builds; kr37's shell,
  for the desk builds), or `TAURI_P37_DRIVE_KEY`, which the two run
  scripts set from it because Xcode's build passes on only `TAURI_…`
  variables. A build without it says `offering: false`, and the page
  says it can't take there. It is in every installer: what protects it
  is what it's limited to, and it isn't tied to the app's ID.
- **Links that open the app** (links.rs, shell 2.12.1; google-drive.md,
  "A link opens the app"): the app's own scheme `player37` on every
  system, and on iOS and Android an offering's https link on 37player.com
  and test.37player.com (path `/offering`). tauri.conf.json's `plugins` >
  `deep-link` names them: the bundler registers the scheme (the Mac's
  Info.plist, Windows' registry by the installers, Linux's .desktop file),
  and tauri-plugin-deep-link's build writes the iOS Info.plist and
  entitlement (`applinks:`) and Android's manifest (an intent filter,
  verified for the https hosts). The plugin gathers what each system
  hands over (an Apple Event on the Mac and iOS; the command line on
  Windows and Linux, passed to the running app by the single-instance
  plugin's `deep-link` feature; an intent on Android). The
  shell only keeps the text: links of its own scheme or the site's, at
  most 20, the same one twice within 3 s kept once, until the page asks
  (`p37_links_take`), with "p37-link-opened" and the window brought
  forward when one comes while it runs. Nothing is fetched and no link is
  logged. A Linux build that wasn't installed from the .deb or .rpm has no
  registered scheme. The site's side is `.well-known/` in the repository
  (GOOGLE-DRIVE-SETUP.md, section 6), which lists both apps' IDs, old
  and new; Android's has the signing key's fingerprint, today the desk
  builds' debug key.
- **Google sign-in** in the person's browser, back to a one-time address on
  127.0.0.1 (oauth.rs); `p37_open_url` opens an https address there.
  [1.x · 1.4.200; google-drive.md]
- **The Trash** for a removed library's folder, never a deletion
  (`fs_root_trash`, `canTrashLibraries`, `trashWord`); where there is
  none (the phone and tablet apps), its folder shown in the file manager
  (`canShowLibraryFolders`; libraries.md). [2.5 · 2.5.032; 2.13 · 2.13.021]
- **About names the channel** (`p37_page_info`'s channel, `desktopPageChannel`):
  a d build links to test.pujaplayer.com and says it's a test build
  (`aboutTestBuild`), and, like the test site, shows the version in
  the top bar (`onTestChannel`). [2.5 · 2.5.049; 2.9 · 2.9.071]
- **The Mac's version** (`system`, from the kernel), so the page tries
  again what this device can play after a macOS update (`playableHereKey`).
  [2.6-2.7 · 2.7.013]
- **The Install guide** offers the app on a Mac, Windows and Linux x86_64
  (`desktopAppOffered`, `desktopDownloadUrl`; the test site's from
  `desktop-latest-dev`); on Linux on ARM, or "I can't install apps on this
  computer", Chrome's way. [2.0-2.4 · 2.2.023, 2.3.000]
- **Printing** (shell 2.9.0): the window may print
  (`core:webview:allow-print` in capabilities/default.json). On the Mac,
  WebKit leaves printing to the app, and Tauri answers only the window's
  own `print()`, handing it to the print panel, which prints the whole
  window; a frame's `print()` (how a browser prints the sheet) goes nowhere.
  So in the app, Print puts the sheet into the window as a print-only view
  (`printSheetsInWindow`: a host in a shadow root, shown only when
  printing), on every system. A shell before 2.9.0 refuses and the page
  says to update; before macOS 11 nothing can print the window (wry needs
  `printOperationWithPrintInfo`), and the page says so first. wry sets the
  panel's margins to 0, so the sheet's own `@page` margin keeps it off the
  paper's edge. [2.9 · 2.9.000; report 2026-12-05-172317-aa5b39]
  The page sets its title to the playlist's while printing (2.9.025; kept
  until the person is back on the page, 2.9.026, `printWhenBack`), for a
  PDF's name. The Mac's print panel takes the page's title, but WebKit hands the print
  request over ahead of a title just changed, so print() waits
  `PRINT_TITLE_SETTLE_MS` (300 ms) first (2.9.027). On a Mac, WebKit
  prints the sheet larger than it's laid out, more so at a larger Size;
  the print view is zoomed to undo it (`printWindowZoom`,
  `printPageZoom`; measured with `tests/mac/printpdf.swift`, 2.9.028),
  and the playback log says the zoom used.
  The paper is the panel's, whatever the sheet asks for.
- **The page's `alert()`** (shell 2.9.1): the dialog plugin, loaded for
  the shell's own dialogs, replaces the window's `alert` and `confirm` with
  `plugin:dialog|message`; the capability allows that (`dialog:allow-message`,
  not open or save). From shell 1.4.175 to 2.9.0 it didn't, and every
  `alert()` did nothing in the app. Its `confirm()` returns a
  Promise: the page doesn't use `confirm()` (screens.md).
  [shell · 2.9.1; 2.9 · 2.9.001; report 2026-12-06-042753-82e043]
- **Dragging a track out** of the Windows app to Explorer
  (`addTrackDragOut`) carries its p37lib address; the shell answers it
  whole. [2.6-2.7 · 2.7.014; shell · 2.7.11]

### What differs on each system

- **Mac:** the system's WebKit, as old as that Mac's Safari (macOS 12's has
  no DecompressionStream, no WebAssembly SIMD, and can't decode WebM Opus
  though `canPlayType` says "probably"). macOS 10.15.4 Catalina at least
  (`minimumSystemVersion`; older Macs refuse it with macOS's own message).
  WebKit chooses its player by the address's extension before any answer
  comes. Every piece of a playing recording passes the page's main thread,
  from p37lib or from a blob alike, and WebKit's Networking process holds
  every Blob's bytes. Signed and notarized; updates itself; the menu bar;
  Open with. [2.5 · 20 Nov, "The silent WebM, settled", "The audit …", fix 10;
  2.6-2.7 · 27 Nov, "Older Macs"]
- **Windows:** WebView2, which played everything like Chrome in the spike
  (minimised, covered, asleep, media keys, a 1.2 GB WAV). Not signed; an
  NSIS installer and an MSI; updates itself.
- **Linux:** WebKitGTK 4.1 with GStreamer. Recordings over the local http
  server; a player routed through Web Audio runs its clock ahead, held back
  by `holdClockForSound` (playback.md); a drag needs something in it or no
  drop target sees it (2.7.033); the page's own magnifying was blurred (so
  Size is the zoom). A .deb (Ubuntu 22.04, Debian 12 and newer) and an
  .rpm; doesn't update itself; not signed; Open with not registered. A file
  not yet in a library (an import's check, the Splitter's source) still
  plays as a blob there. [2.5 · 2.5.000, 2.5.005; 2.6-2.7 · 2.7.033]
- **iOS (an iPad app, built from `desktop`; tried on kr37's iPad from 16
  Dec 2026; for the App Store, kr37: "Apple's review is the direction"):**
  the same shell. Switched off there under `cfg(target_os = "ios")`: the
  Trash (`trash_files` false), Choose files by path (`files_choose`
  false: the page's file input, copied in), the updater plugin, and the
  watch. The app
  can't update itself (Apple's rule: a new shell comes through the App
  Store); its pages update as a d or m build's do (since shell 2.10.3; the
  page's iOS parts since 2.10.003), and the start watch counts only time
  the app is in front. The dialog plugin is on there for
  its message boxes, so the page's `alert()` shows (shell 2.10.4; WebKit on
  iOS dropped it silently). Libraries in the app's Documents, whose saved
  paths follow the app's folder after a reinstall (`rehome`), shown in the
  Files app as On My iPad › 37 Player; Show opens a library's folder there
  (shell 2.10.4; kr37 kept it, 17 Dec 2026: "Respect and trust the user and
  give them what's theirs"). Uninstalling the app deletes them; a README at the
  top (shell 2.10.5) and each library's (`FOLDER_README`, 2.10.006) say so,
  with Export for a copy, and nothing about backups. No reminders to
  export (kr37, 17 Dec 2026; backups.md). Its own player plays Playing's playlist
  (`window.__p37NativeAudio`, set by its Swift plugin; playback.md). Back on
  screen, the plugin has WebKit lay the page out and draw it afresh (iOS's
  snapshots had left it squashed). Google's sign-in opens in Apple's
  sign-in sheet (ASWebAuthenticationSession) and web pages in Safari,
  through the same Swift plugin. Import → A folder uses the Files app's
  folder picker (`chooseFolder`), and its recordings are copied in (no Use
  in place: the app may read the folder only while it runs). How to build
  and sign it, and what was learned: [shell · "A bare iOS test"];
  desktop/ios-run.sh.
- **Android (built from `desktop` since shell 2.11.1; tried on kr37's
  Pixel 6a from 18 Dec 2026; not on Google Play yet: Agreed, not built):**
  the same shell. Off as on iOS, because a phone isn't a computer
  (`cfg(mobile)`): the updater, the Trash, choosing files by path, the
  watch, offering to quit. Its pages update as a d build's do. Its own
  player plays Playing's playlist (`window.__p37NativeAudio`, the Kotlin
  plugin in native-audio/android; playback.md), so playing goes on locked
  or under another app. Tauri's own route isn't used on Android, so files'
  bytes go by the shell's file server (`bytes_http`; page 2.11.004). The
  web view can't zoom (wry's `zoom` does nothing there), so the page does
  Size (`zoom` false, shell 2.11.2; `desktopShellZoomsReally`). Libraries
  live in the app's folder in Android › media
  (`android_home`), seen in the Files app; Show opens it there, one level
  above a library.
  Uninstalling deletes them unless "Keep app data" is ticked
  (`hasFragileUserData`; kr37 tried it). Import → A folder uses Android's folder
  picker, asks once for access to files, and copies in. Export and every
  other file the page makes go through Android's Save to… screen
  (`save_out`: an outbox in the app's cache; page 2.11.005). Off screen
  and not playing, Android freezes the app; a quiet notification keeps
  it going while there's work (Busy off screen, above). The page
  has words of its own for a phone (`T_DEVICE`; screens.md, Translations).
  Its own icons (adaptive, with a monochrome layer, and the
  notification's). How it came about and what was tried: [shell · "The
  android branch" (three entries), Shell 2.11.1, 2.11.2]; built and put on
  a phone by desktop/android-run.sh.

## Decisions, and why

- **Why a desktop app, where Chrome or Edge would do** (kr37, 6 Nov 2026):
  folders without permission prompts (they can lapse in Chrome after a
  restart), fewer ways for volunteers to go wrong (the wrong browser, a
  private window, a cleared profile), Macs without Chrome (Safari can't keep
  folders; old Macs can't install a current Chrome), and updates that
  arrive by themselves. [1.x · 4 Nov, "v2.0: Tauri 2 for storage"]
- **The JavaScript keeps every decision; Rust only stores files safely,**
  behind the storage layer (4 Nov 2026). Windows and Mac first; Linux
  needn't be first-class. A .deb came on 12 Nov ("if you get totally
  bored"), worked on his T470, and the Linux app went on the home page on
  13 Nov. [same entry; shell · 12 Nov, "A Linux .deb"; 2.0-2.4 · 2.3.000]
- **Out of the App Store** (kr37, 6 Nov 2026): the sandbox, review of every
  update, and its rules would likely forbid the page updating itself. The
  Developer Program for Developer ID signing and notarization instead; a
  notarized app keeps running after the membership lapses, and renewing is
  needed only to sign a new shell, which page updates make rare.
  [1.x · 4 Nov, "Apple"]
- **One identifier, one address, chosen once** (6 Nov 2026), and the
  identifier changed once, with the name, before the stores fix it at a
  first upload (kr37, 25 Dec 2026: "I'm inclined toward
  com.pujaplayer.app. Could we make the switch relatively painless across
  all our instances?"). The address stays. [1.x · 6 Nov, "What the numbers mean"]
- **Pages from GitHub, test builds following `dev`, Update now offered**
  (kr37, 6 Nov 2026, his answers in desktop/PAGE-UPDATES.md). GitHub builds
  a new app only when the shell changes. The page the app shipped with is
  always there to fall back to (kr37 likes this). Only pages kr37's key
  signed run, since a page can reach the library folders.
- **"Be as persistent as possible"** (kr37, 6 Nov 2026): his test for 2.0 is
  deleting the webview's storage (CCleaner) and finding nothing missing;
  hence device.json and local.json. [1.x · 1.4.192]
- **No move from browser storage at 2.0** (kr37, 6 Nov 2026): only he had
  used the 1.4 app, and the new identifier starts empty anyway; libraries
  from a browser come over by a shared library or a .37p. The libraries'
  place is the person's choice. [1.x · 1.4.195]
- **m and d builds** (kr37, 7 Nov 2026): friends get m builds, so only pages
  he has merged to `main`. [2.0-2.4 · 7 Nov, "m and d builds"]
- **Version numbers** (kr37, 6, 7 and 13 Nov 2026): the first number an era
  (2 = libraries as files through the shell; 2.0.000 was "Use in place
  functioning", and he doesn't download x.0.0 himself, so friends start at
  .001 or later); the minor number follows the shell. When a new call was
  first numbered 2.5.062, he pointed to the rule and it became 2.6.000.
  [1.x · 6 Nov, "What the numbers mean"; 2.0-2.4 · 2.3.000]
- **New calls are optional; the bridge stays 2** (kr37, 23 Nov 2026): pages
  reach the app by themselves every day, but a new shell is installed only
  when someone says yes, and a Center's Mac mini nobody touches may run an
  older shell for weeks. Raising the bridge would stop older shells getting
  any newer page; optional calls keep them getting page fixes without the
  new protections. [desktop/AUDIT-boundaries.md, "Decided (kr37, 23 Nov)"]
- **A build carries the newest page** (kr37, 13 Nov 2026: "a standing
  practice"): a new install ran the branch's old page until its first check,
  and that's also the page fallen back to. [shell · 13 Nov]
- **The app updates itself, early** (kr37, 13 Nov 2026: "is that possible
  to make it earlier for folks?"): only an app that already has the updater
  can update itself, so everyone installing before it needed one more
  download by hand. [2.0-2.4 · 2.2.040]
- **No Test / Main switch in About** (kr37, 19 Nov 2026, considered and set
  aside): choosing the other channel could mean stepping back to an older
  page, and if test had restructured the library or the settings kept on
  disk, an older m page could damage someone's library.
  [2.5 · 19 Nov, "A Test / Main switch"]
- **Linux packages: .deb and .rpm only** (kr37, 13 Nov 2026: avoid Flatpak
  and AppImage); between them they cover most Linux computers.
  [2.0-2.4 · 2.3.000]
- **Size is the webview's zoom** (kr37, 13 Nov 2026): chosen over sizing
  everything in font-relative units as the more coherent within one app;
  everything grows together and narrow-window rules go by the real room.
  [2.0-2.4 · 2.4.000]
- **Open with never takes over** (20 Nov 2026): rank Alternate on the Mac;
  the Windows installers could take over the .mp3 default, not wanted
  unasked. [2.6-2.7 · 2.6.000]
- **The audit** (kr37, 20 Nov 2026: "finding a place where the
  communication between two processes can fail seems like one of the most
  important stability improvements"). He trusted its order of fixes
  (23 Nov): one small step per branch, each shell step a d build for him to
  try. [2.5 · 20 Nov, "The audit of every place …"]
- **The wry patch** (kr37, 20 Nov 2026: "build it all, including the wry
  patch"), kept in the repo; kr37 commented on wry's issue #1822 on 21 Nov,
  after the fix held on the Mac mini. wry fixed it in pull request #1988
  (merged into wry's `dev` 13 Dec 2026, #1856 closed in its favour): every
  answer queued to the main thread, and a responder dropped unanswered let
  go there too, which ours doesn't. Since shell 2.8.1 the patch also
  carries the picker as a sheet and the 1 MB reads, which wry's `dev`
  still doesn't have, so it stays until those are in wry too; both were
  offered to wry on 13 Dec 2026 (the body reads as pull request #2001,
  the picker as issue #2002).
  [2.5 · 20 Nov, "Upstream"; 2.8 · 2.8.017]
- **The watch records and never acts** (kr37, 18 and 23 Nov 2026): for the
  18 Nov freeze a reload would very likely meet the same stuck media
  process, and a restart by itself, perhaps mid-puja on a false alarm, is
  worse than a frozen window someone can see. It adds no thread, timer or
  page call of its own. Reconsider only if the records show freezes a
  restart reliably cures. [shell · 2.7.3]
- **A fix never interrupts playing** (kr37, 23 Nov 2026): the window
  restarts after Tauri's switch only when nothing would stop; reloading at
  once would also have lost edits made since. [2.6-2.7 · 2.7.000]
- **Ask before quitting on a long save** (kr37, 23 Nov 2026): ask, rather
  than quit by itself. [2.6-2.7 · 2.7.001]
- **A new page is given up for no progress, not for time** (kr37, 23 Nov
  2026): a swapping Mac mini once set a good page aside after a minute.
  Counting a page as started when its script first runs, or a fixed three
  minutes, were set aside. [shell · 2.7.6]
- **Silences from the shell, made to length** (kr37, 23 Nov 2026: "the
  shell's silence, made to length", not a folder of silent files), so no
  audio the page made plays in the app. [shell · 2.7.4]
- **A download is answered whole** (26 Nov 2026): a file cut at 4 MB saved
  without a word is worse than the memory a whole answer takes (a dragged
  1.3 GB WAV holds 1.3 GB for that answer). Streaming it would need Tauri's
  responder to take a stream. [shell · 2.7.11]
- **No 30-second write limit on Linux's server:** the one connection that
  waits is a paused player's, and closing it under the pause risks the main
  function for nothing seen. [shell · 2.7.9]
- **Every system gets the page-process fix** (kr37, 27 Nov 2026 for
  Windows; 28 Nov for Linux: "absolutely make give linux the same fix as mac
  and windows"). [shell · 2.7.13, 2.7.14]
- **Older Macs refused plainly** (kr37, 27 Nov 2026, after his parents'
  Mac mini on Mojave: a half-drawn window that took no clicks): 10.15.4 is
  the first macOS whose WebKit reads the page's `?.`. [shell · 2.7.12;
  platforms.md]
- **Removing a library never deletes outright** (kr37, 16 Nov 2026): a web
  page can only delete, the app can use the Trash, so a mistaken yes can be
  undone. [2.5 · 2.5.032]
- **Converting giant files stays in the app** (kr37, 11 Nov 2026); since
  2.5.001 the converter reads from the disk a block at a time, so a big
  file converts by itself there. The native converter in the shell (a
  bridge 3) planned as the fallback hasn't been needed. [2.0-2.4 · 2.2.009;
  2.5 · 2.5.001; import-and-files.md]

## Agreed, not built

- **The Mac's menu bar** (kr37, 15 Nov 2026, for later): a Settings… item
  that opens Settings; perhaps Edit's Undo and Redo acting in the window,
  though he isn't sure (the buttons say what would be undone).
  [2.5 · 15 Nov, "For later: the Mac app's menu bar"]
- **The audit's last fixes:** 20 (kr37's iPad test of the silent loop,
  under way on 26 Nov: playback.md); N (playback in the shell), later, and
  only if sound still stops. (17, C, bodies read in bigger pieces, came in
  shell 2.8.1, with the picker.)
  [desktop/AUDIT-boundaries.md, "The fixes, in order"]
- **Keeping the audit's checks going** (kr37, 23 Nov 2026): once its fixes
  are done, a way to make sure its questions are asked of future features
  and fixes; to discuss. The Wi-Fi share (WebRTC between devices) is a new
  kind of crossing that would want them. [desktop/AUDIT-boundaries.md,
  "Afterwards"]
- **wry:** when a wry release has #1988, move to it (it needs Tauri 2.13
  or later) and drop our change 1; when one also has a sheet for WebKit's
  picker and bodies read in big pieces, `desktop/vendor/wry` and the
  `[patch.crates-io]` entry go.
- **A .37p double-clicked in the desktop app:** needs an exported type for
  .37p on the Mac. [2.6-2.7 · 2.6.000]
- **The in-place limit in the shell itself:** the page refuses to change a
  folder used in place (`desktopInvoke`), the shell doesn't yet
  (TODO.md, "Still open?").
- **Command-line options** (sketched 6 Nov 2026, nothing decided):
  `--bundled-page`, `--list-libraries`, `--library <name>`, or a small window
  with the list. [desktop/PAGE-UPDATES.md, "Command-line options"]
- **The App Store and Google Play** (kr37, 18 and 22 Dec 2026): one
  iPhone and iPad app, not offered on Macs (the desktop app is theirs),
  and the Android app on Google Play, whose new personal accounts first
  run a closed test (12 testers, 14 days). What's left before submitting,
  and why: desktop/PLAN-stores.md.
- Ideas not decided (whether the app encourages a backup or a shared
  library) and things to try on a device (the .rpm on Fedora, an m build
  for the home page) are in TODO.md.

## Tests

Run the ones for what you changed (tests/README.md).

- **The shell's own:** `cargo test` in `desktop/src-tauri` (on `desktop`),
  run by the build workflow on the Mac and Windows before building: paths
  and roots, copies, the Trash, appends and leftovers, silences, types and
  tails, `piece_of`, pages (the check, the choice, a kept page missing a
  file, two checks at once), the app's update stalling, closing, the watch
  (stalls, sleep, a page that may sleep), device.json's order, the sign-in
  listener, Linux's server, mp3gain.rs, `fit_window`, the writes' times,
  offering.rs against a stand-in Google on 127.0.0.1 (the address asked,
  a stretch and its whole size, appending only where the file is as long
  as said, Google's hold, its words without the key or the ID), links.rs (only
  the app's own links kept, one of a pair, a few at most), the disk's
  free space.
  The Mac-only and Windows-only parts compile only on their runners; the
  patched wry's and the shell's Mac code can be type-checked on Linux with
  a Rust library for aarch64-apple-darwin built from source (2.8.017).
- **The page against a stand-in shell** (tests/fake-shell.js; `STORE=desktop`
  builds the test copy as the desktop app, except for tests that open
  IndexedDB themselves): desktop (Check for updates, Update now, About,
  device.json), desktoplibs, inplace, diskblob, appendtwice, tagdisk,
  piecesdisk, typedpath, extfix, fileshttp, playaddr, silenceshell,
  mp3turnshell, openwith, libtrash, denied, shellupd, shellupdprog,
  shellzoom, watchlog, closeseen, slowroute, saveslow, startwatch,
  pageprogress, setup, helpabout, firstplay, hookin; offering (an app
  taking one).
- **By hand, on real builds:** a real update needs two builds in a row;
  on each Windows build, drag a big track out to Explorer (it must arrive
  whole); ending 37 Player's renderer in Task Manager (its command line has
  `com.player37.app`) should reload the window and log it; the wipe test
  (the webview's storage, then the data folder too).

<!-- names not in the page: carry_over, mac_bundle_name, offer_old_app_trash, app_name, GOOGLE_DRIVE_APPS_KEY, TAURI_P37_DRIVE_KEY, OpenPanelAnswer, WriteTimes, beginSheetModalForWindow, runModal, useHttpsScheme, fit_window, run_on_main_thread, body_bytes, SERVE_PIECE, mime_for_file, strip_type_suffix, TAURI_SIGNING_PRIVATE_KEY, P37_PAGE_CHANNEL, START_QUIET_MS, START_TOTAL_MS, watch_page, StartClock, P37_PAGE_BRANCH, can_update_itself, page_branch, workflow_run, APPLE_CERTIFICATE, on_web_content_process_terminate, ProcessFailed, windows_page_watch, linux_page_watch, p37_open_url, minimumSystemVersion, piece_of, android_home, hasFragileUserData, BusyService, bytes_http, save_out -->
