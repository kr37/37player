# 37 Player: notes

The big picture as of 30 November 2026 (page 2.8.011, desktop app 2.8.0). Read this whole, and TODO.md, at the start of every conversation; then the topic file in docs/notes/ for what you're changing (the list is at the end). What happened, release by release, is in docs/history/: search it, don't read it. This file changes only when the big picture does.

## What it is

**The name:** **PujaPlayer** since 2.13.039 (kr37, 25 Dec 2026): the page, Help, the site and the manifests (2.14.000), and the apps from shell 2.14.0 (`com.pujaplayer.app`; branch `pujaplayer`, docs/notes/desktop-app.md, "PujaPlayer was 37 Player"). The names of files and folders on disks and Drives, 37player.com, the code and these notes still say 37 Player, and so do apps up to shell 2.13.2.

A playlist player for live sessions at Kadampa centers: chanting, prayers, mandala offerings, teachings, with silences and stops between them. It's built for an operator who needs the right audio, in the right order, every time, often on an old computer or an iPad. It came out of IKRC's old and new Macs being unable to share a Music.app library, and Music.app becoming hard for non-technical people to use.

- **Purposes, in order** (kr37, 20 Nov 2026): first, a player that helps Centers run their pujas and retreats; everything else comes second. Then, a player for individuals, with shared libraries across their own devices.
- **Platforms, in order** (kr37, 20 Nov 2026): Macs, then iPads, then Windows; Android and Linux matter less. Phones are a "handy sometimes" platform, not the main target.
- **How it runs:** one self-contained page, `37-player.html` (pujaplayer.html at the site, the same file), in a browser or installed from one (a PWA, offline-capable), or inside the desktop app for Mac, Windows and Linux (a small shell around the same page). The library, audio included, lives in the browser's storage (IndexedDB) or, in the desktop app and in Chrome and Edge, as ordinary files in a folder. A shared library (on 37player.com's server or on Google Drive) keeps several devices alike.
- Users so far: kr37, two friends, and Samudrabadra (Fort Myers). Prospective: KMC Texas (three rooms wanting one shared library) and IKRC (Macs and an iPad). Phones are a "handy sometimes" platform, not the main target. (Written in October 2026.)
- **Minimum requirements** (26 Nov 2026): Safari 13.1 (iPadOS/iOS 13.4) or later, or a current Chrome, Edge or Firefox; the desktop app needs macOS 10.15.4 Catalina or later, or Windows 10 or 11. Nothing below these is tested or supported. The reasons, and what was seen on older Macs: docs/notes/platforms.md.

## Where it lives

- **Repo:** `github.com/kr37/PujaPlayer` (public; `kr37/37player` until 26 Dec 2026. Every app built before shell 2.14.4 fetches its pages and updates from the old name through GitHub's redirect, so never make a repository of that name again). Layout:
  - `37-player.html` (the app), `sw.js`, `help.json`, `help/` (topics and `generate_help.py`);
  - `sync.php` and `SYNC-SETUP.md` (shared libraries on the droplet); `token.php` and `GOOGLE-DRIVE-SETUP.md` (shared libraries on Google Drive, and the API key and `/offering` address offerings need);
  - `index.html` (the about page, not the app) and `homepage/` (its icon, logo and screenshots);
  - `scripts/` (`convert_incompatible_audio.py`, `scan_incompatible_audio.py`, `get_ffmpeg.sh`, `pull_droplet_backup.sh`);
  - `tests/` (browser tests; see tests/README.md);
  - `NOTES.md` (this file), `TODO.md` (everything open), `CLAUDE.md` (the rules for AI agents);
  - `docs/notes/` (one file per area: how it works and why), `docs/history/` (the record, by era);
  - `desktop/`: plans, reports and designs for single pieces of work (PLAN-*, AUDIT-*, FILES-DESIGN, PAGE-UPDATES). On the `desktop` branch it also holds the app's source.
- **Site:** `pujaplayer.com/` since 2.14.005 (`37player.com` from 1.4.010 and `player.37dakinis.net` before it are still served, since a browser keeps its library at the address it was made at; docs/notes/platforms.md, "The site's address") is a git working copy of the repo on the droplet, plus `libraries/` (not in git: only the starter track, `STARTER_TRACK_FILE`, since server libraries were removed in 1.4.006). `sync.php`'s data is outside the web root at `/var/lib/37player/`, bind-mounted (fstab) from its own 62 GB DigitalOcean volume, `/mnt/37-player-libraries/var/lib/37player` (since 1 Nov 2026; the websites' `/var/www` is on the 37 GB `/mnt/volume_1`). kr37's own library (`rinzin`, 47 GB on 1 Nov 2026) is most of it; he plans to move his personal library to pCloud once 37 Player can keep a library there, so the droplet holds only Centers'. The fstab bind line should wait for its own volume (`x-systemd.requires-mounts-for=/mnt/37-player-libraries`; it said `/mnt/volume_1`, fix suggested 1 Nov).
- **Release routine:** the droplet's copy is also the live test bed (the laptop mounts it over SSH).
  - Changes made there: run `help/generate_help.py` (embeds the help topics into `37-player.html`, writes `help.json`) commit; push.
  - Changes made by a Claude session go to the standing **`dev`** branch. At the start of a session, bring `dev` up to date with `main` first (`git merge origin/main`). Push to `dev` as work goes; when a batch is ready, open (or update) one pull request from `dev` into `main` and say it's ready. kr37 merges it; `dev` carries on afterwards, it isn't deleted. **Before every push, check whether the open PR has been merged** (`gh api repos/kr37/PujaPlayer/pulls/N -q .merged`). kr37 may merge without saying so, and a merged PR stays editable, so commits pushed afterwards silently miss `main` (1.4.023–024 were stranded after #8 this way). If it's merged: `git merge origin/main` into `dev`, push, and open a new PR for what's left. **Small changes go straight to `main`** when `dev` has nothing unmerged (kr37, Oct 2026); then bring `dev` level with `main`.
  - Testing `dev`: on the droplet, `git checkout dev && git pull --ff-only` (or a separate test site, below); back to `main` with `git checkout main && git pull --ff-only`.
  - Commit and push any edits made on the droplet before starting a session, so the session builds on them.
  - The test site, `test.pujaplayer.com` (also `test.37player.com` and `playertest.37dakinis.net`), is a second working copy on `dev`, with its own IndexedDB on every device (a different address). A test copy of the shared library for it isn't needed (kr37, 29 Oct 2026): he now keeps separate personal and professional libraries, so a test can use a library of its own.
  - **Commits** from Claude sessions are made as `kr37 <kr37@users.noreply.github.com>`, with the session's Co-Authored-By line (kr37, 29 Oct 2026; the name and GitHub's private address since 16 Nov 2026, earlier commits being under his own name and email).
  - `sync.php` changes take effect as soon as the droplet has them. `SYNC-SETUP.md` covers first-time setup and the Apache upload limit.
- **Backups of the droplet:** running (29 Oct 2026). `scripts/pull_droplet_backup.sh`, on a systemd timer on the T470, pulls dated, hard-linked daily copies of `/var/lib/37player/` (SYNC-SETUP.md section 6).
- **Branches:** `main` is what kr37 has approved; `dev` is where page work lands for him to try on test.pujaplayer.com; `desktop` is where the desktop app's own source lives (`desktop/src-tauri` and the workflow that builds the apps), with `main` merged into it now and then. (13 Nov 2026; the branch was `tauri-spike` before.)
- **Desktop builds** (kr37, 7 Nov 2026): a push to `desktop` makes a **d** build, which follows `dev`'s pages (`page-test`); started by hand with channel main, an **m** build, which follows `main`'s (`page-latest`). Claude sessions make the builds; kr37 runs "Desktop app on the home page" to put an m build on 37player.com. Friends get m builds, so only pages kr37 has merged. Both are one app to the computer and share its libraries. The page updates itself inside the app (desktop/PAGE-UPDATES.md).
- **Version numbers** (kr37, 6, 7 and 13 Nov 2026): the first number is an era (2 = the desktop app keeping libraries as files). The middle number follows the shell: it goes up, the page's and the shell's together (x.y.000 and x.y.0), when the page calls or could call on something earlier shells don't have. The third is everything else: every shipped change adds one. `sync.php` carries its own (`SYNC_VERSION`), set to the app's whenever sync.php changes.
- **A release frozen:** when other conversations are about to work, a release waiting for kr37's test is put on its own branches (`release-…`) so their work can't slip into `main` untried (20 Nov 2026).

## How it's built, in brief

- **IndexedDB `temple-sound-library`.** Never rename it, or every user loses their library. Stores: `state`, `audio`, `artwork`. Audio and artwork are keyed by track ID; IDs never change.
- **One window at a time** (2.11.015): a second tab or window of 37 Player in the same browser doesn't open the library; it stands aside, with "Use it here instead" (Web Locks, `ONE_WINDOW_LOCK`; localStorage before Safari 15.4). The desktop, iOS and Android apps run one copy of themselves. docs/notes/libraries.md, "One window at a time".
- **Several libraries on Playing** (2.11.020–022; TODO.md #14): Playing's rail has a header for each library on the device, and any library's playlists play from there, another library's from a read-only copy of its library record. An ID from another library carries its library (`~<library>~<id>`, `isOtherId`), so what's queued, shown or in the player may not be the active library's. Only the active library (`root`) is edited and syncs; each library has its own PIN. Edit Playlists' columns C and D can show another library, and what's dragged from it (tracks, or whole playlists and folders, which have a button too) is copied into the active one, recording first (2.11.026–027). docs/notes/libraries.md, "Playing's own library" and "Copying in from another library"; screens.md.
- **State is split** into the library (`library`, `tree`, `rev`) and the view (settings, session). The library is written only when its hash changes, and only if nothing else has written since (`idbWriteLibraryIfCurrent`: kept as a cheap guard; other windows are no longer kept live, 2.11.018).
- **Old windows:** a window left open on an old version syncs by old rules (a 1.3.021 window and a 1.3.045 one re-saved the library every 3 minutes all night), so each window announces its version on BroadcastChannel `37player-version`, and one that hears of a newer version stops syncing and asks to be reloaded (1.3.047). With one window at a time (2.11.015) windows from then on never run side by side; only a window that has the library announces, and the announcement is kept for windows from before 2.11.015, which take no lock (taken out in 2.11.018, back in 2.11.019, kr37, 19 Dec 2026: "I just wonder if I was too strong in saying that nobody would be using two windows"). It can go once those are gone (TODO.md). Devices also strip local-only fields (`SYNC_LOCAL_TRACK_FIELDS`) from the shared library as they receive it (1.3.046).
- **Rule for all code:** `root.library` and `root.tree` can be replaced at any moment, by a sync or by the library being read again. Hold IDs, never long-lived object references.
- **`sw.js`** can't be inlined (a spec restriction). It looks after only the app page (opened at once from the copy it saved, since 1.4.104; docs/notes/backups.md) and `help.json` (network-first), and skips Range requests.
- **Help** is Markdown in `help/NNN Title.md`, embedded into the HTML by `help/generate_help.py`; the page uses only what's embedded (since 2.8.013 it doesn't fetch `help.json`, which is still written). It's English only, by design.
- **The UI** is translated into 9 languages (en, es, fr, pt, de, zh, vi, el, it). Every new string goes into all nine.
- **The storage layer** (1.4.151): nothing outside it touches IndexedDB or the disk; a library's storage is a library store with one small interface, in the browser's storage or in a folder. docs/notes/libraries.md.
- **The page and the shell:** the desktop app's shell (Tauri 2, Rust) serves the page, reads and writes the library's files, serves recordings to the player and updates itself; the page asks it through a bridge. Every place the two talk was gone through in desktop/AUDIT-boundaries.md (20–28 Nov 2026).
- **Shared libraries:** each version of a library is one small file; devices merge three ways (this device, the shared library, the last agreed base); recordings move in the background. `sync.php` on the droplet, or Google Drive with no server of ours. docs/notes/sync.md, docs/notes/google-drive.md.
- **Offerings** (2.11.037–038; TODO.md #15, desktop/PLAN-sharing.md): one playlist or folder of a Drive library given to other people by a link, `37player.com/offering#…`, as it was when published. The giver's device opens that playlist's files in its Drive to anyone with the link; a taker's browser reads them with an API key and nobody signed in, and copies them into its own library, under Received, or follows the offering as a read-only library of its own that keeps up with each new edition (2.12.008, .010); in the apps the shell reads them, with a key of the apps' own (2.12.000, shell 2.12.0), and a link opens the app: its own address `player37://offering/…` from "Open in the 37 Player app" on a browser's card, and on phones and tablets the link itself once the site serves `.well-known/`'s two files (2.12.001, shell 2.12.1). Later steps (the peek, the droplet) are in the plan. docs/notes/google-drive.md, "Offerings".

## Standing decisions

kr37's decisions that bear on almost any change. The words in brackets say where the full entry is (a file in docs/history/, and the date or version to search for).

- **Temple first.** The principal use on a mobile device is a dedicated iPad in a meditation room; the design should make that case perfect and worry less about phone interruptions. If the screen locks during a puja, playing goes on. [2.6-2.7 · 2.7.020]
- **A fix never interrupts playing.** If something is playing and still works, a recovery (restarting the window, say) waits until nothing plays (kr37, during the audit of the page and the shell). [2.6-2.7 · 2.7.000]
- **Stability first** (18 Nov 2026): clearing up what's convoluted, and cutting memory use and extra processing, serve that, as long as the changes aren't too disruptive. [2.5 · 18 Nov, "The direction from here"]
- **Repairs stay available, and don't run all the time** (20 Nov 2026): a repair lives in Check library or Library cleanup, runs when a person asks, and says what it found. [2.5 · 20 Nov, "kr37's rule for repairs"]
- **No one-time fixes in the code.** Fix the rule going forward and make the app cope with old data; a conversion is kept only while a device unopened for a while might still need it. Ordinary housekeeping (tidying leftover temporary files) is fine. [2.5 · "One-time conversions looked at the same day"]
- **What a track is** (29 Nov 2026): to kr37, and in what we tell people, a track is the file with its details and artwork, all of it. Bringing a track back means its details, recording, artwork, waveform and loudness; say "the track's entry" when only that is meant. [2.8 · 29 Nov]
- **Partial sync is a LEFT JOIN** with the device on the left: everything on the device is also in the shared library, which may hold more. "Partial" only means the device holds less. [docs/notes/sync.md]
- **Every file playable everywhere** (20 Nov 2026): only MP3 and AAC in M4A play on every device, so the recommended setting converts every other kind as it comes in, and a shared library holds only those. Files a browser can't play are kept, never thrown away. [2.5 · 2.5.060; 1.x · 1.3.048]
- **Tag edits never need a re-encode, and never silently destroy tag information.** The right audio in the right order matters most. [docs/notes/import-and-files.md]
- **Ask nothing until it matters** (28 Oct 2026): before the first import there's nothing to lose; the first import is the moment for protection questions. [1.x · 1.4.092]
- **People's own files go to the Trash, never deleted outright** (17 Dec 2026): what 37 Player takes away from a folder of the person's (Move's originals, files identical to the library's, folders left empty) goes to the Trash (the Recycle Bin on Windows), so it can be undone; a removed library's folder too. Only the library's own files, after their waiting time, are deleted. A choice that cleans up the person's drive is made up front and said in the review, not asked after. [2.10 · 2.10.000]
- **One window at a time** (kr37, 19 Dec 2026: "very few people will ever think to have multiple windows open, and I'd really prefer everyone be using an app with a stable DB instead of browser windows"): a second tab or window stands aside and never stops what plays in the first. The mitigations for several windows went in 2.11.018 (kr37, 19 Dec: "Go ahead with a full cleanup"); a few cheap guards stay (libraries.md). [2.11 · 2.11.015, 2.11.018; desktop/PLAN-one-window.md]
- **A dialog closes first, then does its work** (16 Nov 2026): the dialog goes, the status bar says what's happening, then the work. [2.5 · 2.5.031]
- **Wording:** not "tick" or "tick box" (too British for an international app); "check" can read as "look this over". A shared library "works well for multiple devices". [2.0-2.4 · 2.2.029; 2.0-2.4 · 2.2.023]
- **No personal name in public-facing text** (16 Nov 2026): the app, help, website and privacy page don't say who makes it; in the repository write "kr37". [2.5 · 16 Nov]
- **Colours and controls:** reuse the existing vocabulary and theme variables; no new button style for a new screen. Weighty choices are radio buttons, and two buttons acting as a switch need more than colour to show which is chosen. [1.x · 1.4.149, "Colours and controls"; 1.x · 1.4.034]
- **Periodic work has one home** (31 Oct 2026): no jobs scattered through the code; one housekeeping call (`housekeeping`, built in 2.9.051: its table in docs/notes/screens.md, "Redraws"). [1.x · 31 Oct, "Planned (talked through 31 Oct 2026…"; 2.9 · 2.9.051]
- **Nothing waits and checks** (12 Dec 2026): what has to wait for a dialog to close, a sync round to end or playing to stop ends its first part by telling the notice board which second part to call (`boardWhen`); nothing of it runs meanwhile, and no loop looks again. A 30 s safety net logs any report that was missed. [docs/notes/screens.md, "Redraws"; 2.9 · 2.9.055]
- **The droplet hosts Centers' libraries only,** not individuals'; individuals use their own Google Drive. [1.x · "Hosting"; the first line of Tried and abandoned, below]

## Stability: the questions every change answers

Very stable at retreats and temples: no freezes, no hangs, no crashes. Two audits went looking for where 37 Player could freeze or crash (desktop/AUDIT-boundaries.md, 20–28 Nov 2026; desktop/AUDIT-timing.md, 30 Nov–12 Dec); these are their goals, kept so that every change is held to them, not only the next audit (kr37, 12 Dec 2026). Before building, go through them; the change's entry in docs/history/ says which ones it touched and how it meets them.

1. **Playing is never interrupted.** Only Playing's player gets that respect; a fix or a recovery waits until nothing plays.
2. **A press is answered at once.** A dialog closes first, then does its work.
3. **Nothing waits forever.** Every call across a boundary (to the shell, the network, another window or device, the media process) has an end, and copes with failing, answering twice, or answering after a reload.
4. **Nothing waits and checks.** A wait is two parts and a `boardWhen`; periodic work lives in `housekeeping`; no new clock runs all day.
5. **Quiet when idle.** No pass over the whole library when nothing changed.
6. **Nothing slow holds what others need:** the shell's main thread or its shared pool, the converter's lock, a save.
7. **If it does freeze, something notices and logs it,** and the window can still close.
8. **Simple:** could the next session follow it without the audit in hand?

A new audit is for a new kind of crossing (the Wi-Fi share), or when reports show freezes again; it measures what these questions can't.

## Tried and abandoned (don't go back)

- **Server libraries** (ready-made collections to download, from `libraries/` on the site, with Settings → Remote for their address): removed in 1.4.006. Publicly hosting recordings isn't something kr37 can do; shared libraries (joined by code, not public) replace it, and Import / Export points to Settings → Shared library instead.
- **Screen off:** filling only the gap between tracks with silence didn't stop the drop-out. Routing all playback through Web Audio didn't either: the phone also paused tracks itself.
- **Wi-Fi-only syncing:** removed. Devices that quietly stayed out of date were worse than the data use.
- **Phone columns trading width with their neighbour** (1.4.053): a pair's total stayed fixed and the line to their left ate into it, so columns 3 and 4 often fit in less than the screen. On a phone each line sizes one column.
- **Merging two people's reordering of the same playlist:** that's where automatic merges go wrong. Keep both copies instead.
- **Master/follower roles for sync:** a joined device can edit, and can have things of its own.
- **Google Drive via OAuth as the *only* storage:** Google Cloud setup, sign-in tied to one site, and uncertain sharing across accounts. It comes back as one storage among several, per library (docs/notes/google-drive.md).
- **A localhost helper for backups:** too much to install. Backups are automatic in Chrome/Edge and manual zips elsewhere.

## The topic files (docs/notes/)

Read the one or two your task touches. Each has five parts: what this touches (in other areas); how it works now; decisions, and why; agreed, not built; tests (docs/PLAN-notes.md, step 4; `playback.md` was the pattern). The entries tagged with a file's name in docs/history/ (`Topics:.*<name>`) are the fuller source.

- `playback.md`: the playback model, silences and stops, the screen off and the lock screen, loudness, interruptions.
- `sync.md`: shared libraries: versions, merging, transfers, partial sync, Review changes, joining and leaving, the protections of 29–30 Nov 2026, sync.php.
- `google-drive.md`: Google Drive as storage, and what can go wrong there; the other storage looked at.
- `libraries.md`: where a library lives: the storage layer, several libraries, folder libraries and readable names, Use in place / Copy / Move, a full device.
- `backups.md`: the backup folder, backups by hand (.37p), who keeps backups, the backup button and its prompts, restoring, an unreadable library record, automatic restore, the first run and the Install guide, the saved copies (sw.js).
- `import-and-files.md`: import, tags, File conversion and the converter, damaged files, Library cleanup and Check library, the Splitter, export.
- `history-and-undo.md`: Undo and Redo (a sync's changes included, 36 hours), the History page, Roll back, Bring back, what each version records, the files kept aside so a track comes back whole.
- `desktop-app.md`: the shell and how the page talks to it, how recordings are served, page updates and the app's own, builds and channels, signing, the wry patch, the watch, closing, what differs on Windows and Linux.
- `screens.md`: the top bar, the three tabs and the PIN, the display menu, colours and controls, toolbars, Playing, Edit Playlists and Library, Settings, Help, dialogs and the status bar, redraws, translations.
- `platforms.md`: the ways to run it and how the page tells them apart, minimum requirements, what older WebKit lacks, WebKit, Safari, iPad, Chromium, Firefox and WebKitGTK quirks, what plays where, memory with long recordings, old Macs.
- `testing.md`: the test copy and the stand-ins, running the tests, WebKit and Firefox, full runs, the playback and background logs and the watches that write into them, Send feedback and the reports, test pages, what has been tried on real devices.

## The history (docs/history/)

`1.x.md` (to 1.4.200, 7 Nov 2026), `2.0-2.4.md`, `2.5.md`, `2.6-2.7.md`, `2.8.md`, `2.9.md`, `2.10.md`, `2.11.md`, `2.12.md`, `2.13.md` (the newest: new entries go at its end), and `as-of-2026-11-30.md` (NOTES.md's reference sections as they stood that day, word for word; nothing is added to it). On the `desktop` branch, `shell.md` is the shell's own log. Each entry has a `###` line with its version, date and title, and a `Topics:` line. To find why something is as it is, search for the function's name, the version, the report's ID or the date:

    grep -n '^### 2.7.02' docs/history/*.md
    grep -n -A1 '^### ' docs/history/*.md | grep -B1 'Topics:.*playback'
