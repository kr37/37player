# Plan: the project's memory, restructured

Asked by kr37, 30 Nov 2026: NOTES.md (582 KB) has become too big to work
with. Two goals: (1) an AI agent gets the right information for its task
without needing the strongest model at the highest effort for a modest
change; (2) kr37 can keep track of to-dos and loose ends.

**Status: outline only, for kr37 to agree. Nothing has been moved.**
Branch `notes-structure`, off `dev`.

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
| `notes/<topic>.md` | One area: how it works now, each decision and why | only the one or two a task touches | 30–50 KB each; fails over 60 |
| `history/<era>.md` | The record: every release entry, device finding and design talk, word for word, by date | never read whole; searched by version, report ID, function name or date | no limit |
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

### notes/ (eleven files, from what today's NOTES.md holds)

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

Every topic file has the same four parts:

1. **How it works now** (present tense, with the function names).
2. **Decisions, and why.** Each decision as it stands, kr37's own words
   where NOTES.md has them, the date, and the version it came in with, so
   the full entry is one search away in `history/`.
3. **Agreed, not built.** Designs that are settled but not written (sharing
   by link, Use in place in Chrome). TODO.md has a line pointing here.
4. **Tests.**

A decision that changes is edited where it stands. Nothing is appended
under it: the old wording is in `history/`.

### history/ (one file per era, oldest first, new entries at the end)

`1.x.md` (to 1.4.200), `2.0-2.4.md`, `2.5.md`, `2.6-2.7.md`, `2.8.md`, and a
new file whenever the middle number moves, so the file being added to stays
small. Each entry gets a heading line that a search lands on:

    ### 2.8.011 · 30 Nov 2026 · sending gives way to receiving on a slow connection
    Topics: sync

Under it, the entry exactly as NOTES.md has it today. Findings from
devices, measurements, design talks (the seven sketches of Roll back) and
"where things stand" snapshots go in by their date, the same way.

A session adds an entry at the end of the newest file and needn't open the
rest. Looking for why something is as it is: search `history/` for the
function, the version or the report ID.

### TODO.md (about 15 KB), for kr37 first

- **Inbox.** kr37 types anything here, in any form. The next session files
  it and says where.
- **Right now.** Five to ten lines, rewritten (not added to) when a
  conversation finishes: what's released, what's on `dev` and `desktop`
  unmerged, which conversations are working where, any freeze.
- **Waiting on kr37.** Things to try on a device; decisions asked of him.
- **Next.** Agreed work, in order.
- **Later.** Agreed, no date.
- **Ideas, not decided.**
- **Loose ends.** "Not checked on a real device", "looked at, not
  explained", work left half done.

One line each: what it is, who asked and when, where the detail is. Done
items leave the list; their history entry is the record. A to-do exists
only here. `desktop/TODO-2026-11-11.md`'s open items and the PLAN files'
unfinished steps come in as lines pointing at them.

## Where each of today's sections goes

| Today | Size | Goes to |
|---|---|---|
| What it is; Where it lives | 7 KB | NOTES.md (the old Macs' detail to `platforms.md`) |
| Architecture in brief | 16 KB | NOTES.md keeps the rules; the storage layer and readable names to `libraries.md` |
| Playback model; Playing with the screen off | 8 KB | `playback.md` |
| Shared library sync | 75 KB | the opening 25 entries (how sync works) to `sync.md`; the 49 release entries after them to `history/`, their decisions to their own topics (most aren't about sync) |
| Google Drive: what can go wrong | 6 KB | `google-drive.md`, whole |
| Chat branch toolbar | 1 KB | `screens.md` |
| Non-obvious decisions | 141 KB | every entry to `history/` word for word; each decision restated in its topic file |
| Browser quirks and workarounds | 8 KB | `platforms.md` |
| Tried and abandoned | 1.5 KB | NOTES.md |
| Testing | 6 KB | `testing.md`; the rules stay in CLAUDE.md |
| Open / later | 313 KB | release entries, findings and design talks to `history/`; settled designs to "Agreed, not built" in their topic file; every open item to a line in TODO.md |

## How CLAUDE.md points at them

"Keep NOTES.md true" becomes:

- **Read:** NOTES.md and TODO.md, whole, at the start. Then the topic
  file for what you're changing (a table: the task touches → read). Don't
  read `history/`; search it.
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
  means something belongs in `history/`.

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

## For kr37 to decide

1. `notes/` and `history/` at the repo's top (so also on the website,
   unless they get `desktop/`'s "not part of the website" rule), or both
   inside one `docs/` folder?
2. History by era, as above, or one HISTORY.md (simpler to name, but it
   would start at about 450 KB)?
3. Does TODO.md's shape suit how he'd use it, the Inbox in particular?
4. After step 3 the pattern is set. The remaining topic files could go to
   Opus 5.5, if he'd rather not spend Fable on them.
