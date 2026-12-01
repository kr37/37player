# Plan: the project's memory, restructured

Asked by kr37, 30 Nov 2026: NOTES.md (582 KB) has become too big to work
with. Two goals: (1) an AI agent gets the right information for its task
without needing the strongest model at the highest effort for a modest
change; (2) kr37 can keep track of to-dos and loose ends.

**Status (30 Nov 2026, late): agreed by kr37, with the changes under
"Decided" at the end. Steps 1 to 4 and the test are in `dev`, all eleven
topic files written, waiting for kr37 to merge. What's left is under
"Still to do", at the end.**

## What's wrong today (measured on `dev`, 30 Nov 2026, 2.8.011)

- NOTES.md is 582 KB in 921 lines: roughly 150,000 tokens. CLAUDE.md says
  "read NOTES.md", and no session can any more, so each one greps and reads
  pieces, and misses things.
- It holds 742 entries, and about 350 of them are stamped with a version
  (368 different versions are named). Most of the file is a release log
  filed under topic headings.
- "Open / later" is 313 KB (420 entries). About 175 entries (167 KB) are
  release entries. About 66 (47 KB) read as still to do. Some 28 say done,
  fixed or built in their own titles. The rest are dated findings from
  devices, design talks and "where things stand" snapshots.
- Entries went in wherever a session happened to be. The release log from
  2.5.044 to 2.8.011 is nested under "Built: Bring back tracks or
  playlists". "Scrollbars always shown" is under Shared library sync. The
  order isn't by date (2.8.011 comes before 2.8.002).
- The first line still says "the big picture as of 31 October 2026 (version
  1.4.148)".
- To-dos are in three places: Open / later, `desktop/TODO-2026-11-11.md`,
  and the order-of-work lists inside the PLAN files.

The cause: one file does four jobs. How it works now, why it's that way,
what happened, and what's next. Only "what happened" grows without end, and
it has buried the other three.

## The structure proposed

One job per file, and a rule for how each one grows.

| File | Its job | Who reads it, when | Size |
|---|---|---|---|
| `CLAUDE.md` | The rules, and a map: which file for which task | every conversation (loaded by itself) | about 5 KB |
| `NOTES.md` | The big picture **now**, and kr37's standing decisions | every conversation, whole | 30 KB; a test fails over 40 |
| `TODO.md` | Everything open: next, waiting, later, loose ends | every conversation, whole; kr37, any time | 15 KB; fails over 20 |
| `docs/notes/<topic>.md` | One area: how it works now, each decision and why | only the one or two a task touches | 30–50 KB each; fails over 60 |
| `docs/history/<era>.md` | The record: every release entry, device finding and design talk, word for word, by date | never read whole; searched by version, report ID, function name or date | no limit |
| `desktop/PLAN-*.md` and the like | A plan or report for one piece of work | when that work is under way | as now |

A modest change then reads CLAUDE.md, NOTES.md, TODO.md and one topic file:
roughly 25,000 tokens in place of 150,000, and all of it current.

### NOTES.md (about 30 KB)

1. **What it is.** Who it's for, its purposes in order (Centers' pujas and
   retreats first, then individuals), the platforms in order, the minimum
   requirements in three lines.
2. **Where it lives.** The repo's layout, the sites, branches, the m and d
   channels, the release routine, what the version numbers mean.
3. **How it's built, in brief.** The page, the shell, sync.php and Google
   Drive; the storage layer; the library and the view kept apart; and the
   rules for all code (never rename the IndexedDB; `root.library` can be
   replaced at any moment; one name space).
4. **Standing decisions.** kr37's principles that bear on almost any
   change, each in a line or two with its reason and date: temple first; a
   fix never interrupts playing; no one-time repairs in the code; repairs
   stay available but don't run all the time; stability first; partial sync
   is a LEFT JOIN; what a track is; every file playable everywhere; tag
   edits never re-encode; the wording rules; no personal name in public
   text; one home for periodic work.
5. **Tried and abandoned.** One line each, as now.
6. **The topic files,** one line each: what's in it, and when to read it.

No version-by-version entries. It changes only when the big picture does.

### docs/notes/ (eleven files, from what today's NOTES.md holds)

- `playback.md`: the playback model, silences and stops, the screen off and
  the lock screen, loudness (volume, MP3s turned up, Web Audio),
  interruptions.
- `sync.md`: shared libraries: versions, merging, transfers, partial sync,
  Review changes, joining and leaving, the protections of 29–30 Nov,
  sync.php and the droplet.
- `google-drive.md`: Drive as storage: sign-in, what can go wrong, a full
  Drive, Free up space, several accounts; the other storage looked at
  (pCloud, Dropbox, iCloud, MEGA).
- `libraries.md`: where a library lives: the storage layer, several
  libraries, folder libraries and readable names, Use in place / Copy /
  Move, a full device, storage that comes back empty.
- `backups.md`: backup folders, manual backups, .37p, automatic restore,
  the first run, the saved copies (sw.js).
- `import-and-files.md`: import, tags, what a track's file is, File
  conversion and the converter, damaged files, Library cleanup and Check
  library, the Splitter, export.
- `history-and-undo.md`: Undo, History, Roll back, Bring back, the record
  of what each version changed.
- `desktop-app.md`: the shell and its bridge, how recordings are served,
  page updates and channels, builds, self-update, signing, the wry patch,
  what differs on Windows and Linux.
- `screens.md`: colours and controls, the toolbars, Playing, Edit
  Playlists, Library, Settings, dialogs, redraws, translations, Help.
- `platforms.md`: the ways to run it, minimum requirements, WebKit, Safari,
  iPad and Chromium quirks, old Macs, memory with long recordings.
- `testing.md`: the tests, the other engines, the playback and sync logs,
  feedback reports, what has been tried on real devices.

Every topic file has the same five parts (docs/notes/playback.md is the
pattern):

0. **What this touches.** What in other areas a change here can reach, and
   which file to read for it. Added 30 Nov 2026, after kr37 asked whether
   splitting the notes by area loses the habit of noticing how one change
   affects another: a session that reads only one area's file needs the
   links written down.
1. **How it works now** (present tense, with the function names).
2. **Decisions, and why.** Each decision as it stands, kr37's own words
   where NOTES.md has them, the date, and the version it came in with, so
   the full entry is one search away in `docs/history/`.
3. **Agreed, not built.** Designs that are settled but not written (sharing
   by link, Use in place in Chrome). TODO.md has a line pointing here.
4. **Tests.**

A decision that changes is edited where it stands. Nothing is appended
under it: the old wording is in `docs/history/`.

### docs/history/ (one file per era, oldest first, new entries at the end)

`1.x.md` (to 1.4.200), `2.0-2.4.md`, `2.5.md`, `2.6-2.7.md`, `2.8.md`, and a
new file whenever the middle number moves, so the file being added to stays
small. Each entry gets a heading line that a search lands on:

    ### 2.8.011 · 30 Nov 2026 · sending gives way to receiving on a slow connection
    Topics: sync

Under it, the entry exactly as NOTES.md has it today. Findings from
devices, measurements, design talks (the seven sketches of Roll back) and
"where things stand" snapshots go in by their date, the same way.

A session adds an entry at the end of the newest file and needn't open the
rest. Looking for why something is as it is: search `docs/history/` for the
function, the version or the report ID.

### TODO.md (about 15 KB), for kr37 first

In kr37's shape (30 Nov 2026):

- **Inbox.** kr37 types anything here, in any form. The next session files
  it and says where.
- **Right now.** Five to ten lines, rewritten (not added to) when a
  conversation finishes: what's released, what's on `dev` and `desktop`
  unmerged, which conversations are working where, any freeze.
- **Next.** Agreed work; kr37 orders and numbers it.
- **For kr37.** Things to try on a device; decisions asked of him.
- **Fixes and small changes. Big features. Ideas.**
- **Conversation to-dos.** What a conversation didn't get to, dumped under
  its name, not sorted; moved up into the sections later.
- **Still open?** What older notes leave unsettled, for kr37 to say.

One line each: what it is, who asked and when, where the detail is. Done
items leave the list; their history entry is the record. A to-do exists
only here. `desktop/TODO-2026-11-11.md`'s open items and the PLAN files'
unfinished steps come in as lines pointing at them.

Why a session reads it whole: so it notices when its task touches
something already asked for (changing import while "choosing files should
offer Use in place / Copy / Move" is waiting). At 15 KB that costs about
4,000 tokens.

## Where each of today's sections goes

| Today | Size | Goes to |
|---|---|---|
| What it is; Where it lives | 7 KB | NOTES.md (the old Macs' detail to `platforms.md`) |
| Architecture in brief | 16 KB | NOTES.md keeps the rules; the storage layer and readable names to `libraries.md` |
| Playback model; Playing with the screen off | 8 KB | `playback.md` |
| Shared library sync | 75 KB | the opening 25 entries (how sync works) to `sync.md`; the 49 release entries after them to `docs/history/`, their decisions to their own topics (most aren't about sync) |
| Google Drive: what can go wrong | 6 KB | `google-drive.md`, whole |
| Chat branch toolbar | 1 KB | `screens.md` |
| Non-obvious decisions | 141 KB | every entry to `docs/history/` word for word; each decision restated in its topic file |
| Browser quirks and workarounds | 8 KB | `platforms.md` |
| Tried and abandoned | 1.5 KB | NOTES.md |
| Testing | 6 KB | `testing.md`; the rules stay in CLAUDE.md |
| Open / later | 313 KB | release entries, findings and design talks to `docs/history/`; settled designs to "Agreed, not built" in their topic file; every open item to a line in TODO.md |

## How CLAUDE.md points at them

"Keep NOTES.md true" becomes:

- **Read:** NOTES.md and TODO.md, whole, at the start. Then the topic
  file for what you're changing (a table: the task touches → read). Don't
  read `docs/history/`; search it.
- **Every shipped change** adds its entry at the end of the newest history
  file: what was asked or found and by whom (the report's ID), what
  changed, why, the tests.
- **If it changes how something works, or a decision,** change the
  sentence in the topic file that says so, in the same commit.
- **To-dos** go into TODO.md when asked for or found, and out when done.
  Rewrite "Right now" when the conversation's work is finished.
- **NOTES.md** changes only when the big picture does.
- **The sizes are a test** (`tests/notes.js`, beside `names.js`): over a
  limit, or a map naming a file that isn't there, fails. Over the limit
  means something belongs in `docs/history/`.

## Keeping every decision and its reason

1. **The first step is a move, not a rewrite.** Every one of the 742
   entries goes into its new file word for word. A script checks that each
   line of today's NOTES.md is in the new files exactly once. That commit
   alone ends the size problem and can't lose anything.
2. **The short versions are written second, from the moved text.** Each
   decision in a topic file keeps its reason and its version number, so
   the original is one search away.
3. **One commit per file,** each readable as a diff.

## Order of work

1. The move (the script and its check; nothing reworded).
2. TODO.md: every open item, each checked against later entries and the
   code: still open, done since, or can't tell (those listed for kr37 as
   "Still open?", not dropped).
3. NOTES.md in its short form; CLAUDE.md's rules and map.
4. The topic files, one commit each.
5. The size test; the 25 or so references to NOTES.md sections in code
   comments, the PLAN files and tests/README.md pointed at the new places.

Nothing goes into `dev` until kr37 says. While this is open, other
conversations shouldn't edit NOTES.md (a change there would clash with the
move); `dev`, `main` and `desktop` are level on NOTES.md today, so this is
a good moment.

## Decided (kr37, 30 Nov 2026)

1. One `docs/` folder: `docs/notes/` and `docs/history/` ("structured and
   deep rather than long and random"). It has `desktop/`'s rule, so it
   isn't part of the website.
2. History split by era.
3. TODO.md in his shape (above), with the Inbox and Conversation to-dos.
4. Opus 5.5 on High for the remaining topic files, once the pattern is set.
5. CLAUDE.md says to ask kr37 for permission before adding the reports
   repository: a session adding it by itself is refused each time.

## Done so far

- **Step 1, the move** (758a066). 869 non-blank lines carried word for
  word; the check found none lost, none doubled. Release entries, findings
  and design talks: 351 entries in five history files (1.x 198 KB, 2.0-2.4
  85 KB, 2.5 156 KB, 2.6-2.7 92 KB, 2.8 37 KB), in order of version and
  date, each under an added `###` line and `Topics:` line (topics by
  keyword: a search aid, not exact). Reference sections: nine topic files,
  as they stood. Open items went to history too, as the record of what was
  asked and when; TODO.md points at them.
- **Step 2, TODO.md.** Open items checked against later entries and the
  code at 2.8.011; what couldn't be settled is under "Still open?".
- **Step 3, NOTES.md** in its short form (18 KB) with the standing
  decisions, and **CLAUDE.md**'s map and rules. Five lines of the old
  NOTES.md were reworded there (its first line, "One self-contained HTML
  file", "Users so far", the layout's "NOTES.md (this file)", and the
  pointer in "Google Drive via OAuth as the only storage"); the minimum
  requirements' detail went to docs/notes/platforms.md as it stood.
- **The test:** `node tests/notes.js` (sizes, files named, Topics lines).

## Done since (30 Nov 2026, later)

- **The reference sections kept word for word:**
  docs/history/as-of-2026-11-30.md holds what each topic file was given
  from NOTES.md, so rewriting a topic file can't lose anything.
- **docs/notes/playback.md, the pattern.** Written from its old lines and
  the 47 history entries about playing. Every function it names is in the
  code (now part of `tests/notes.js`), every test it names exists.
- **This plan moved** to docs/ (it was desktop/PLAN-notes.md): a file under
  `desktop/` makes the `desktop` branch build an app.
- **"Right now" has "In progress"** lines, one per conversation at work,
  pushed to `dev` at once (kr37's idea).
- **The reports repository:** a session adds it straight away, and asks
  only if that's refused.
- **`desktop`'s notes** are on the branch `desktop-notes` (below).
- **docs/notes/sync.md** (conversation "Cleanup 8a"): written from its old
  lines, the 116 history entries tagged `sync`, and 8 more about sync that
  the keyword tagging missed (their `Topics:` lines now say `sync`). 167
  names, all in the code.
- **docs/notes/libraries.md** (conversation "Cleanup 8a - NOTES.md ->
  libraries.md"): written from its old lines, the 22 history entries
  tagged `libraries`, 21 more the keyword tagging missed (their `Topics:`
  lines now say `libraries`), desktop/FILES-DESIGN.md and
  desktop/PLAN-library-backups-sync.md. Every name in the code, except
  four of the shell's (listed in the file).
- **docs/notes/import-and-files.md** (conversation "Cleanup 8c - NOTES.md
  -> import-and-files.md"): written from its two old lines, the 103 history
  entries tagged `import-and-files`, and 6 more the keyword tagging missed
  (their `Topics:` lines now say `import-and-files`). Every name in the
  code. The old line "Re-encode target is AAC 192 kbps" no longer matched
  the code (Standard, MP3 192k, is the default) and is corrected there.
- **docs/notes/desktop-app.md** (conversation "Cleanup 8d - NOTES.md ->
  desktop-app.md"): a new file, written from the 70 history entries tagged
  `desktop-app`, 14 more the keyword tagging missed (their `Topics:` lines
  now say `desktop-app`), docs/history/shell.md on `desktop-notes`,
  desktop/PAGE-UPDATES.md, desktop/AUDIT-boundaries.md, and the shell's
  source and workflows on `desktop` (shell 2.8.0). Every name in the page,
  except the shell's own (listed in the file).
- **docs/notes/history-and-undo.md** (conversation "Cleanup 8e - NOTES.md
  -> history-and-undo.md"): a new file (NOTES.md had no section on it),
  written from the 25 history entries tagged `history-and-undo`, 17 more
  the keyword tagging missed (their `Topics:` lines now say
  `history-and-undo`), help 128 and the page's Undo and History code.
  Every name in the code. Where the help and two comments still say "the
  last 30" steps and "a day" for kept files, the code (36 hours, however
  many, since 2.8.004) is right: a line in TODO.md.
- **docs/notes/backups.md** (conversation "Cleanup 8f - NOTES.md ->
  backups.md"): written from its three old lines, the 35 history entries
  tagged `backups`, 9 more the keyword tagging missed (their `Topics:`
  lines now say `backups`), desktop/PLAN-library-backups-sync.md, help
  100 and 120, restore.php, sw.js and the page's code (the backup folder,
  the spare and the recovery dialog were built before the history
  begins). Every name in the code. NOTES.md's line on sw.js said
  "network-first"; the page has opened from the saved copy since 1.4.104,
  corrected there. Stale wording found in the backup folder's README, help
  120, a fallback message and a comment: a line in TODO.md.
- **docs/notes/google-drive.md** (conversation "Cleanup 8g - NOTES.md ->
  google-drive.md"): written from its old section ("Google Drive: what can
  go wrong", 29 Nov), the 24 history entries tagged `google-drive`, 15
  more the keyword tagging missed (their `Topics:` lines now say
  `google-drive`), GOOGLE-DRIVE-SETUP.md, token.php, help 125 and the
  page's Drive code. Every name in the code. The 1.4.148 report (a deleted
  Drive folder reads as "sign in again") is still so in the code: moved
  from "Still open?" to a fix in TODO.md, with a stale comment found
  above `GDRIVE_API`.
- **docs/notes/screens.md** (conversation "Cleanup 8h - NOTES.md ->
  screens.md"): written from its two old sections, the 108 history
  entries tagged `screens`, 4 more the keyword tagging missed (2.2.005,
  2.2.031, 1.4.095, 2.5.028; their `Topics:` lines now say `screens`),
  desktop/PLAN-redraws.md and the page's code (the top bar, the PIN, the
  display menu, Help and the strings were built before the history
  begins). Every name in the code. Found: the two "Enter PIN" dialogs
  aren't translated (a line in TODO.md); every language has all of
  English's 2,205 strings.
- **docs/notes/platforms.md** (conversation "Cleanup 8h - NOTES.md ->
  platforms.md"): written from its two old sections, the 47 history
  entries tagged `platforms`, 13 more the keyword tagging missed (1.3.048
  twice, 1.3.049, 1.4.166's artwork pickers, 1.4.168, "v2.0: Tauri 2 for
  storage", 2.2.023, 2.2.030, 2.5.000, 2.5.005, the Mac mini's start-up of
  19 Nov, 2.7.013, 2.7.033; their `Topics:` lines now say `platforms`),
  and the page's code. Every name in the code. Where the old lines and the
  code disagreed, the code: a phone or tablet's budget for a whole decode
  is 600 MB, not 1,000; the desktop app keeps every library in a folder
  (the table said browser storage); the Linux app exists (the table said
  not built); import takes an `audio/` type as well as the extension,
  after leaving out playlist files. Found: the WebKit test is written three
  times (a line in TODO.md).
- **docs/notes/testing.md** (conversation "Cleanup 8j - NOTES.md ->
  testing.md"), the last: written from its old section, the 28 history
  entries tagged `testing`, 18 more the keyword tagging missed (19 Oct's
  sync field tests, 24 Oct's full run, 1.4.183, 6 Nov's crash reading,
  2.0.004, 2.2.009, 2.5.035, 2.5.038, 2.5.055, the Mac mini's start-up of
  19 Nov, 2.5.058, the silent WebM of 20 Nov, 2.7.024's tracing taken out,
  2.7.025's close during a freeze, 2.7.042, 2.8.001 and the releases of
  28 and 30 Nov; their `Topics:` lines now say `testing`), tests/README.md,
  the runners, the stand-ins, the engines workflow, feedback.php and the
  page's logs. Every name in the code, except the tests' own (listed in
  the file). Found: five browser tests not in run-all.sh's list, 68 tests
  without a line in tests/README.md, and Firefox's `AbortError` in
  netlimits (lines in TODO.md). tests/run-engines.sh pointed at
  testing.md, and tests/README.md's "~15 minutes" made "over an hour".

## How to write the next topic file (for the session that does it)

1. Read CLAUDE.md, NOTES.md, TODO.md, this plan and docs/notes/playback.md.
2. Gather the material: the file's present lines, and every history
   entry tagged with its name (`grep -n -A1 '^### ' docs/history/*.md |
   grep -B1 'Topics:.*<name>'`). The tags were made by keyword: also
   search the headings for the area's own words, and add the name to the
   `Topics:` line of any entry that was missed.
3. Read all of it before writing. Write the five parts. "How it works
   now" is the present, with function names; a superseded way is left
   out, or named in one clause under the decision that replaced it. Each
   decision keeps kr37's own words where the entry has them, the date,
   and in brackets the history file and the version or date to search.
4. Check: `node tests/notes.js` (the names must be in the code); the
   quoted wordings and the tests named exist. Where the notes and the
   code disagree, the code is right: say so in the commit.
5. Don't edit the history entries (only their `Topics:` lines). One
   commit per topic file. Update NOTES.md's list and TODO.md.

Suggested order: sync, libraries, import-and-files, desktop-app,
history-and-undo, backups, google-drive, screens, platforms, testing.

## Still to do

- **`desktop`'s own notes.** That branch's NOTES.md has 30 entries main's
  never had (the shell's log, about 33 KB) and two fuller lines. When this
  reaches `main` and `main` is merged into `desktop`, NOTES.md clashes.
  Prepared on the branch `desktop-notes` (off `desktop`, this restructure
  merged in): NOTES.md is main's, and those entries are word for word in
  `docs/history/shell.md` (a file only `desktop` adds to, so later merges
  don't clash), checked the same way. It goes into `desktop` once kr37
  has merged the pull request.
- **`wifitest`'s notes.** The Wi-Fi share design so far is in that
  branch's NOTES.md; it comes into docs/history/ when that work resumes.
- **Comments in 37-player.html** that say `NOTES.md, "<title>"` (eleven)
  are left as they are: changing the page would make a release. The title
  still finds the entry by a search of `docs/`. They're corrected when
  those lines are next touched.
- **The claude.ai Project's pointer** (its doc `claude/NOTES.md`) still
  carries a hand-off of 21 Nov. Once this is in `main` it becomes a pointer
  to NOTES.md and TODO.md only: "Right now" in TODO.md is the hand-off.
