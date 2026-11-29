# Plan: redraws (a second look, and three steps)

For kr37, 28 November 2026. Written in the conversation that gave a second
opinion on the redraw finding of `AUDIT-timing.md` (2.1, branch
`timing-audit`). It replaces that report's fix 2 ("the transport built
once"). The other fixes there are untouched.

## What was found

Read against `main` at 91d595a (page 2.7.033). Measured in Chrome in a
session's sandbox on a made-up library of 2,800 tracks; nothing here was
measured on a Mac, an iPad or in WebKit.

- **Each screen redraws whole, not the page.** Playing (`renderRail`,
  `renderPlayer`), Edit Playlists (`renderEditorScreen`) and Library
  (`renderLibraryScreen`) each rebuild themselves. The top bar is never
  rebuilt; Play/Pause, the times, the waveform and the volume already update
  in place.
- **A press lost to a redraw is real** (the audit had it as inferred). With a
  redraw between the mouse button going down and coming up, Play, Next and a
  playlist in column A did nothing: the click needs both on the same element.
  A volume drag stopped following the mouse, and keyboard focus was dropped.
  A double-click with a redraw between its two clicks still played. A tap in
  Chrome's tablet emulation survived. Not tried: WebKit (the Mac app, iPads).
- **It needs a redraw inside the tenth of a second of a press**, so about one
  press in fifteen while a batch of files arrives (a redraw every 1.5 s),
  and rarely otherwise.
- **What one redraw costs** (until the screen has updated; the second column
  is Chrome's CPU throttle at 6×, standing in for a slow device):

  | Screen | Sandbox | 6× slower |
  |---|---|---|
  | Playing, 60 items | 20 ms | 0.14 s |
  | Playing, 300 items | 35 ms | 0.3 s |
  | Edit Playlists (300 + 60 items) | 55 ms | 0.45 s |
  | Library → Table | 25 ms (script) | not measured |
  | Library → Browse, 2,800 tracks listed | 0.35–0.4 s | about 3 s |

- **Browse is the expensive one.** It builds a row for every track listed.
  Of its 350 ms: laying out 2,800 rows 220 ms, counting each track's
  playlists by walking every playlist once per track (`countUsage`) 70 ms,
  building the rows 60 ms. A click on a track waits 250 ms (in case it's a
  double-click) and then rebuilds the list; so does each file received, each
  conversion, and each arrow key.
- **The flicker at a redraw** is the artwork thumbnails: they go back to ♪
  for a frame or two (`fillArtworkThumb` always waits for the row to be seen,
  then for the picture's address).

## The three steps

Each on its own branch, as for the audit fixes.

### Step 1. One gate for background redraws (done: 2.7.036, branch `redraw-gate`)

Built as below; NOTES.md, 2.7.036, has what differs (a track change is still
drawn at once unless something is pressed or the window is hidden; a press
is forgotten after 10 s, a drag after 60 s).

As planned:


About ten places redraw with nobody pressing anything: `sharedRefreshSoon`
(a file received), `sharedApplyDoc`, `reloadLibraryFromStorage` (another
window's save), the converter's `run`, `runStandardizeStepHere`,
`refreshLibMissingAudio`, `runSplitQueue`, the language taken from another
window, and `activateItem` when a track ends by itself. They go through one
function, `redrawSoon()` (grep first), which:

- waits while a finger or mouse button is down (one `pointerdown` /
  `pointerup` / `pointercancel` pair of listeners on the document, also
  `dragstart` / `dragend`), then redraws at once;
- merges: any number of asks before it runs make one redraw;
- skips while the window is hidden and draws once when it's shown again;
- writes a playback-log line for a redraw over 100 ms (which screen, how
  long), which feeds the audit's fix 1;
- never takes more than about a tenth of the page's time: after a redraw
  that took T, the next background one waits at least 10 × T.

A redraw set off by the person's own press stays as it is, at once. Every
redraw is still a whole one, so nothing can show something old; a held one is
only later by the length of the press.

Tests: press, redraw, release on Play, Next, a row, a playlist in column A
(the click must act); a volume drag across a background redraw; five asks
make one redraw; a hidden window draws once when shown. The scheduler's
"presses first" rule (audit, Part 3) uses the same "is something pressed".

### Step 2. Library → Browse fills only the rows in view (done: 2.7.034, branch `browse-window`)

See "Step 2 in detail" below, and NOTES.md's 2.7.034 entry for what was
built and measured: 2,800 tracks 352 → 38 ms, 15,000 tracks 1.84 s → 175 ms.
All five stages are done.

### Step 3. Thumbnails without the blink (done: 2.7.035, branch `thumbs-now`)

Done as below, and widened after kr37's iPad report (2026-11-29-124746-bae477):
Browse's pictures now also start loading a screen before their rows come
into view (the column is the observer's root; with the window as root the
400 px margin never applied inside a scrolling column). NOTES.md, 2.7.035.

As planned:


In `fillArtworkThumb`: when the picture's address is already in
`artworkUrlCache`, put the `<img>` in at once (no observer, no await), so a
redraw draws the same picture in the same frame. Test: after `renderPlayer()`
the count of `img.thumb` in the list is unchanged before the next frame.

### Left alone

- **Playing in sections** (kr37's four: playlists; toolbar, controls and
  title; seekbar; track list). The right sections, but Playing's redraw is
  cheap and step 1 fixes what sections would fix. If an iPad's numbers
  (step 1's log line) later say otherwise: callers never choose sections; one
  "redraw Playing" calls them all and each skips itself when nothing it shows
  has changed; and the test copy compares the screen with a from-scratch draw
  after every redraw, under the whole suite.
- **A comparing helper, or a framework**: no (the screens attach their
  handlers at each draw, holding that draw's objects).

## Step 2 in detail

**The design: every track still has its row element; only rows near the
view are filled in.** A row not yet filled (a "shell", class `lib-shell`) is
an empty `div.lib-row` with its `data-id`, its classes (selected,
previewing, pane-unfocused) and the exact height of a filled row. Filling it
(`libBrowseFill`) puts in its cells and attaches its handlers, exactly what
`renderLibraryTracks` did for every row before.

Why this and not rows that don't exist until scrolled to (as Table does):
everything that finds a row by its ID keeps working unchanged, since the row
is there: `scrollIntoView` after an arrow key and from Show in Library,
`pulseRowById`, touch selection's `rowAt`, the tests. Nothing has to work out
where a row would be. What still grows with the library is one empty element
per track, which costs a few milliseconds per thousand.

**Rules**

- A list of 200 tracks or fewer is drawn whole, as before
  (`LIB_BROWSE_LAZY_MIN`). So is a list that can't be measured (the column
  not on screen).
- **A plain row** can be a shell: one line high. Its height is read once per
  draw from the first plain row, filled (`getComputedStyle(row).height`, so
  fractions of a pixel and the zoom are right), and given to every shell.
- **A row whose height isn't known is filled at once**: names wrapping (the
  Wrap names switch), Show → Kept originals, the single selected track (its
  name in full), a track that isn't here or can't play (its note wraps).
  Stage 4 remembers such rows' measured heights, so they can be shells from
  the second draw on.
- **Filling**: after each draw and at every scroll (one listener on the
  column, and on resize), rows within two screens' height above and below the
  column's visible part are filled. First the range is found by reading
  (binary search on the rows' positions), then filled by writing, so the
  page is laid out once. Filling a plain shell doesn't change its height, so
  nothing moves.
- WebKit sends the scroll's event later than Chrome, so the page's own
  scrolls to a row fill at once, and a press on an unfilled row in view fills
  it first (found by the test in WebKit).
- Playlist use is counted once per draw (`libUsageCounts`, as Table does),
  and only looked up for rows that are filled.
- A row's handlers belong to the draw that made the row, as before: a redraw
  replaces every row, so a row never outlives its draw's list.

**Stages**, each committed working:

1. This plan.
2. Playlist use counted in one pass.
3. Shells for plain rows; filling at draw and at scroll.
4. Remembered heights for the rows that wrap, so Wrap names and a library
   still downloading are fast too. (If this isn't done: those cases cost what
   they cost before, no more.)
5. Tests (`tests/browsefill.js`), timings, NOTES.md, the version.

**To check by test**

- A filled plain row and a shell are the same height to 1/100 px, with and
  without artwork, with the loudness column on and off.
- With 2,800 tracks: far fewer rows filled than tracks; scrolled to the
  end, the last row is filled and the scroll height hasn't changed; the place
  is kept across a redraw.
- Click, Shift-click across unfilled rows, Ctrl/⌘-A, arrow keys past the
  filled rows (the row scrolls into view and is filled), double-click plays,
  ✎ / ⧉ / ✕ on a filled row, drag-out's `draggable`.
- Show in Library scrolls to a track far down, filled.
- A list of 200 or fewer has no shells.
- The existing Library tests still pass: table, ipad, miss, missdel, dup,
  libpreviewcalm, savefast.
