# 37 Player: for AI agents

## Read first

1. `NOTES.md`, whole: what 37 Player is, how it's built, and kr37's standing
   decisions.
2. `TODO.md`, whole: everything open. See whether your task touches
   something already asked for or planned.
3. The file in `docs/notes/` for what you're changing:

   | The task touches | Read |
   |---|---|
   | playing, silences and stops, the lock screen, loudness | `playback.md` |
   | shared libraries, merging, sending and receiving, sync.php | `sync.md` |
   | Google Drive, other storage | `google-drive.md` |
   | where a library is kept, folders, Use in place, a full device | `libraries.md` |
   | backups, restore, the first run, sw.js | `backups.md` |
   | import, tags, converting, Library cleanup, the Splitter, export | `import-and-files.md` |
   | Undo, History, Roll back, Bring back | `history-and-undo.md` |
   | the desktop app's shell, builds, updates | `desktop-app.md` |
   | colours, toolbars, dialogs, Settings, redraws, Help, translations | `screens.md` |
   | a browser's or a device's quirk, old Macs, memory | `platforms.md` |
   | tests, logs, feedback reports | `testing.md` |

   Each topic file begins with **"What this touches"**: what in other
   areas a change there can reach. Read it, and before changing a function,
   grep its name in `docs/notes/`: another area may lean on it.
4. `docs/history/` is the record of every release, finding and design talk.
   **Search it; never read it whole.** To learn why something is as it is,
   grep for the function's name, the version, the report's ID or the date.
   Where a topic file isn't written yet, `grep 'Topics:.*<name>'` finds its
   entries. Older files say `NOTES.md, "<a title>"`: search `docs/` for the
   title.

## Rules

- **Keep the notes true.** Notes that no longer match the code are a bug,
  like a failing test. Write down the *why*, especially kr37's decisions
  (his words, the date) and what was tried and dropped. In the same commit
  as the change:
  - **Every shipped change** adds its entry at the end of the newest file
    in `docs/history/`: a line `### <version> · <date> · <title>`, a line
    `Topics: <topic files it bears on>`, then what was asked or found and
    by whom (a report by its ID), what changed (the functions), why, and
    the tests. A new middle number starts a new file. On `desktop`, a
    change to the shell goes at the end of `docs/history/shell.md`, which
    only that branch has.
  - **If it changes how something works, or a decision,** change the
    sentence in the topic file that says so. Edit it where it stands;
    don't add a dated note under it. If it reaches another area, say so
    in both files' "What this touches".
  - **To-dos** go into `TODO.md` when asked for or found, and out when
    done. What a conversation didn't get to goes under "Conversation
    to-dos", by the conversation's name.
  - **"Right now" in `TODO.md`:** when a conversation starts work on a
    branch, it adds its line under "In progress" (what it is, its branch,
    what it touches) and pushes that one commit of TODO.md to `dev` at
    once, so other conversations see it; it reads "Right now" as `dev`
    has it before starting. It changes the line as things change, and
    when it finishes, takes the line out and brings the rest of "Right
    now" up to date.
  - **`NOTES.md`** changes only when the big picture or a standing
    decision does.
  - `node tests/notes.js` checks the sizes, that the files named exist,
    and that every function a topic file names is still in the code.
    Over a limit means something belongs in `docs/history/`.
- **Stability:** before building, go through NOTES.md's "Stability: the
  questions every change answers", and say in the change's history entry
  which ones it touched (kr37, 12 Dec 2026).
- **Every shipped change bumps** `<meta name="app-version">` in
  `37-player.html` (only that first tag; docs/history/1.x.md, "Every
  shipped change bumps").
- **One file, one name space:** grep for a function name before adding a
  top-level function.
- **Colours and controls:** reuse the existing vocabulary and theme
  variables (docs/history/1.x.md, "Colours and controls"); don't invent a
  new button style for a new screen.

## Feedback reports

People's Send feedback reports land in the private repository
`kr37/37player-reports`, and `INDEX.md` there lists every report and names
the newest one a session has read.

- **At the start of every conversation**, before the task: add that
  repository to the session (push access) straight away. kr37 approves
  the prompt if one appears. If the session's own permission check
  refuses it with no prompt (it has, each time), ask him in one line; once
  he has said yes in the conversation, the add goes through. Then clone
  it (`--depth 1`) and compare `reports/` with `INDEX.md`. Tell kr37 about
  each new report in a line or two: who and which device, the version,
  what it says, and anything the logs show at a glance. Then add its line
  to `INDEX.md`, move the "newest read" line on, and push. Don't start
  fixing it unless he asks.
- **In a long conversation, check again** at the start of a reply once about
  a day has passed since the last check.
- When something comes of a report (a fix, a decision), its line in
  `INDEX.md` gets the version or the outcome.
- Reports hold personal details (reply addresses, names, device and library
  names). Keep those out of this public repository; the notes can name a
  report by its ID.
- **No people's names in this public repository** (kr37, 8 Dec 2026): not
  in code, notes, tests, commit messages or pull requests. Write kr37 for
  kr37, kr62 for the person who runs IKRC's playlists, kp for a friend
  who uses the desktop app and a Drive library (kr37, 9 Dec), and otherwise a
  report's ID or a plain description ("a Mac at a Center"). Old commits
  keep what they said.

## The droplet is off limits

The droplet (pujaplayer.com, 37player.com, kr37.net) is the production server: it serves
the website and the Centers' shared libraries. **Never connect to it** (SSH,
sshfs, scp, rsync, its web root), even to pass a file along. kr37 deploys.
- Test builds of the desktop app come from GitHub Actions, as pre-releases
  on the repo's Releases page.
- Something to paste on another machine goes in a file in the repo (or a
  gist), not on the website.

## Branches and commits

- `main` is what kr37 has approved; `dev` is where work lands for him to try
  on test.pujaplayer.com. Small fixes may go straight to `main`; bigger work
  goes to `dev`. Keep `dev` level with `main` after a merge.
- Commit as kr37 (`kr37 <kr37@users.noreply.github.com>`), with the
  session's Co-Authored-By line.

## Tests

- `tests/` (see `tests/README.md`): Puppeteer against a test copy of the app.
  Needs `CHROME=<path to Chrome or Chromium>` and `LANG=C.UTF-8`.
- Run single tests for what you changed. **Ask kr37 before running the full
  suite** (`tests/run-all.sh` with no names).
