# 37 Player: notes

The big picture as of 31 October 2026 (version 1.4.148). Commit messages hold the detail of each change. This file says how the whole thing works and why it is the way it is. Update it when a decision changes.

## What it is

A playlist player for live sessions at Kadampa centers: chanting, prayers, mandala offerings, teachings, with silences and stops between them. It's built for an operator who needs the right audio, in the right order, every time, often on an old computer or an iPad. It came out of IKRC's old and new Macs being unable to share a Music.app library, and Music.app becoming hard for non-technical people to use.

- One self-contained HTML file, `37-player.html`, running as a PWA. It's offline-capable, and the whole library (audio included) lives in the browser's IndexedDB.
- Users so far: kr37, two friends, and Samudrabadra (Fort Myers). Prospective: KMC Texas (three rooms wanting one shared library) and IKRC (Macs and an iPad). Phones are a "handy sometimes" platform, not the main target.
- **Minimum requirements** (written down 26 Nov 2026; nothing below them is tested or supported):
  - **Browser:** Safari 13.1 (iPadOS/iOS 13.4) or later, or a current Chrome, Edge or Firefox. The page uses optional chaining (`?.`), which older browsers can't parse, so on them it won't start at all. Raise this line when the page starts using something newer.
  - **Mac:** macOS 10.13 High Sierra or later in Safari (High Sierra's last Safari is 13.1.2); macOS 10.15.4 Catalina or later for the desktop app (below). Older systems also can't reach 37player.com: they don't trust Let's Encrypt's current root (ISRG Root X1, trusted from macOS 10.12.1), so the site fails before the page loads. Seen on kr37's parents' Mac mini (OS X 10.9.5, Safari 9.1.3, 26 Nov 2026), where many other sites fail too.
    - The same Mac mini (Late 2012) on later systems, 26–27 Nov 2026: Sierra 10.12.6 with Safari 10.1.2 shows the home page and only part of 37 Player (the script can't be read). **Mojave 10.14.6 with Safari 14.1.2 runs it fairly well in Safari**, the Splitter included, but the player bar isn't held at the window's bottom: with only a track or two in Edit playlists or the Library, it sits just below them. **The desktop app on Mojave doesn't work**: it draws part of the screen and nothing can be clicked. Its console (main's app, page 2.6.008, 27 Nov 2026): "SyntaxError: Unexpected token '.'" at line 24942, the page's first `?.`, so the app's WebKit is older than Safari 13.1 although that Mac's Safari is 14.1.2. A Safari update on an older macOS brings a newer WebKit for Safari only; other apps' web views, the desktop app's included, keep the one the system came with (Mojave's is Safari 12's). So the desktop app needs a macOS whose own WebKit reads `?.`: **Catalina 10.15.4 or later** (it came with Safari 13.1).
  - **Windows:** whatever WebView2 runs on (Windows 10 and 11).
  - The cure for an old Mac is a newer macOS where its hardware allows (Mac mini A1347: 2010–2011 to 10.13, 2012 to 10.15, 2014 to 12). Firefox ESR 78 is the last Firefox for OS X 10.9–10.11 and has its own certificates, but it has had no security updates since 2021 and 37 Player hasn't been tried in it.

## Where it lives

- **Repo:** `github.com/kr37/37player` (public). Layout:
  - `37-player.html` (the app), `sw.js`, `help.json`, `help/` (topics and `generate_help.py`);
  - `sync.php` and `SYNC-SETUP.md` (shared libraries on the droplet); `token.php` and `GOOGLE-DRIVE-SETUP.md` (shared libraries on Google Drive);
  - `index.html` (the about page, not the app) and `homepage/` (its icon, logo and screenshots);
  - `scripts/` (`convert_incompatible_audio.py`, `scan_incompatible_audio.py`, `get_ffmpeg.sh`, `pull_droplet_backup.sh`);
  - `tests/` (browser tests; see tests/README.md);
  - `NOTES.md` (this file).
- **Site:** `37player.com/` (before 1.4.010: `player.37dakinis.net`, still served as a `ServerAlias` so older devices keep working; see "The move" below) is a git working copy of the repo on the droplet, plus `libraries/` (not in git: only the starter track, `STARTER_TRACK_FILE`, since server libraries were removed in 1.4.006). `sync.php`'s data is outside the web root at `/var/lib/37player/`, bind-mounted (fstab) from its own 62 GB DigitalOcean volume, `/mnt/37-player-libraries/var/lib/37player` (since 1 Nov 2026; the websites' `/var/www` is on the 37 GB `/mnt/volume_1`). kr37's own library (`rinzin`, 47 GB on 1 Nov 2026) is most of it; he plans to move his personal library to pCloud once 37 Player can keep a library there, so the droplet holds only Centers'. The fstab bind line should wait for its own volume (`x-systemd.requires-mounts-for=/mnt/37-player-libraries`; it said `/mnt/volume_1`, fix suggested 1 Nov).
- **Release routine:** the droplet's copy is also the live test bed (the laptop mounts it over SSH).
  - Changes made there: run `help/generate_help.py` (embeds the help topics into `37-player.html`, writes `help.json`) commit; push.
  - Changes made by a Claude session go to the standing **`dev`** branch. At the start of a session, bring `dev` up to date with `main` first (`git merge origin/main`). Push to `dev` as work goes; when a batch is ready, open (or update) one pull request from `dev` into `main` and say it's ready. kr37 merges it; `dev` carries on afterwards, it isn't deleted. **Before every push, check whether the open PR has been merged** (`gh api repos/kr37/37player/pulls/N -q .merged`). kr37 may merge without saying so, and a merged PR stays editable, so commits pushed afterwards silently miss `main` (1.4.023–024 were stranded after #8 this way). If it's merged: `git merge origin/main` into `dev`, push, and open a new PR for what's left. **Small changes go straight to `main`** when `dev` has nothing unmerged (kr37, Oct 2026); then bring `dev` level with `main`.
  - Testing `dev`: on the droplet, `git checkout dev && git pull --ff-only` (or a separate test site, below); back to `main` with `git checkout main && git pull --ff-only`.
  - Commit and push any edits made on the droplet before starting a session, so the session builds on them.
  - The test site, `test.37player.com` (alias `playertest.37dakinis.net`), is a second working copy on `dev`, with its own IndexedDB on every device (a different address). A test copy of the shared library for it isn't needed (kr37, 29 Oct 2026): he now keeps separate personal and professional libraries, so a test can use a library of its own.
  - **Commits** from Claude sessions are made as `kr37 <kr37@users.noreply.github.com>`, with the session's Co-Authored-By line (kr37, 29 Oct 2026; the name and GitHub's private address since 16 Nov 2026, earlier commits being under his own name and email).
  - `sync.php` changes take effect as soon as the droplet has them. `SYNC-SETUP.md` covers first-time setup and the Apache upload limit.
- **Backups of the droplet:** running (29 Oct 2026). `scripts/pull_droplet_backup.sh`, on a systemd timer on the T470, pulls dated, hard-linked daily copies of `/var/lib/37player/` (SYNC-SETUP.md section 6).

## Architecture in brief

- **IndexedDB `temple-sound-library`.** Never rename it, or every user loses their library. Stores: `state`, `audio`, `artwork`. Audio and artwork are keyed by track ID; IDs never change.
- **State is split** into the library (`library`, `tree`, `rev`) and the view (settings, session). The library is written only when its hash changes, and only if no other window has written since (`idbWriteLibraryIfCurrent`). A BroadcastChannel keeps other windows live.
- **Old windows:** two windows on one computer share one library, so a window left open on an old version syncs by old rules (a 1.3.021 window and a 1.3.045 one re-saved the library every 3 minutes all night). Each window announces its version on BroadcastChannel `37player-version`; one that hears of a newer version stops syncing and asks to be reloaded (1.3.047). Devices also strip local-only fields (`SYNC_LOCAL_TRACK_FIELDS`) from the shared library as they receive it (1.3.046).
- **Rule for all code:** `root.library` and `root.tree` can be replaced at any moment by another window or a sync. Hold IDs, never long-lived object references.
- **`sw.js`** can't be inlined (a spec restriction). It caches only the app page and `help.json`, network-first, and skips Range requests.
- **Help** is Markdown in `help/NNN Title.md`. It's embedded into the HTML because a `file://` copy can't fetch `help.json`. It's English only, by design.
- **The UI** is translated into 9 languages (en, es, fr, pt, de, zh, vi, el, it). Every new string goes into all nine.

## Tried and abandoned (don't go back)

- **Server libraries** (ready-made collections to download, from `libraries/` on the site, with Settings → Remote for their address): removed in 1.4.006. Publicly hosting recordings isn't something kr37 can do; shared libraries (joined by code, not public) replace it, and Import / Export points to Settings → Shared library instead.
- **Screen off:** filling only the gap between tracks with silence didn't stop the drop-out. Routing all playback through Web Audio didn't either: the phone also paused tracks itself.
- **Wi-Fi-only syncing:** removed. Devices that quietly stayed out of date were worse than the data use.
- **Phone columns trading width with their neighbour** (1.4.053): a pair's total stayed fixed and the line to their left ate into it, so columns 3 and 4 often fit in less than the screen. On a phone each line sizes one column.
- **Merging two people's reordering of the same playlist:** that's where automatic merges go wrong. Keep both copies instead.
- **Master/follower roles for sync:** a joined device can edit, and can have things of its own.
- **Google Drive via OAuth as the *only* storage:** Google Cloud setup, sign-in tied to one site, and uncertain sharing across accounts. It comes back as one storage among several, per library (see Open / later).
- **A localhost helper for backups:** too much to install. Backups are automatic in Chrome/Edge and manual zips elsewhere.
