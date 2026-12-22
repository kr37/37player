# Screens and controls

How 37 Player looks and answers a press: the frame (top bar, three tabs,
the PIN), the display settings, the vocabulary of colours and controls,
the toolbars, the three screens, Settings and Help, dialogs, the status
bar, redraws and translations. As of 2.8.011 (30 Nov 2026). The words in
brackets say where the full entry is: a file in docs/history/ and the
version or date to search for; "as-of" is docs/history/as-of-2026-11-30.md,
which has what NOTES.md said about screens until this file was written.
Much of the frame (themes, the PIN, Help, the language machinery) was
built before the history begins; those parts are written from the code.

## What this touches

A change here can reach these; read the other file's part first.

- **Playback** (playback.md): Playing's toolbar and its Loudness picker,
  the overlay for another playlist, All settings' playback rows. A redraw
  must never lose a press on Play, and `activateItem` draws Playing at
  once (below, Redraws). The Library's and Edit Playlists' players follow
  Playing's loudness and slider.
- **Sync** (sync.md): files received and the shared library's changes
  redraw through the gate (`sharedRefreshSoon`, `sharedApplyDoc` →
  `redrawSoon`); Settings → Shared library and its More fold; the joining
  dialog's steps; the top bar's "In sync", "Not syncing", "Sync isn't
  finishing" and shared-changes buttons. A track not here yet has a second
  line under its name (`.not-here-note`), which changes row heights.
- **History** (history-and-undo.md): the History page uses the page tabs,
  the toolbars and Wrap from here; Undo and Redo are the same two buttons
  moved into whichever bar shows (`undoRedoEls`); Undo, Redo and switching
  libraries wait for a dialog's work (`afterDialogIdle`).
- **Files** (import-and-files.md): the status bar carries every import,
  conversion and split; Library → Browse and Table, Show, Convert and
  Library cleanup's lists are drawn here; an import's summary and
  questions wait their turn as dialogs (`showWhenFree`); the 10-minute
  revert waits for an import's looking-through and puts its review aside.
  The rows' small pictures are drawn from the stored artwork, which an
  import now keeps at most 1000 px (`getArtworkThumbUrl`, `artworkToStore`).
- **Libraries** (libraries.md): Settings → Library (All libraries, Where
  this library lives); switching is a reload that keeps the place
  (`PLACE_KEY`; a library with a PIN opens on Playing); Remove from list's wording;
  Edit Playlists' C and D can show another library's read-only copy, and
  what's dragged from it is copied in (`bringInItems`; libraries.md). A second window of 37 Player stands
  aside on a page of its own (`oneWindowAsidePage`, 2.11.015: over
  everything, `#oneWindowPage`, the `.modal` look, the device's language
  and theme; the app's keys don't reach behind it, `oneWindowKeys`), not a
  dialog: the app behind it never started.
- **Backups** (backups.md): the first run's language step, the glow on ▶,
  Import / Export and ◐ (shown on ☰ and on their rows in its menu), the top
  bar's backup button and its colours, the
  Heads-up and daily prompts (`maybeDailyPrompt` runs from `applyAppMode`).
  The watchdog at the top of the page reads the dialogs' backdrop
  (`modalBackdrop`, its `show`) as "a question is open" (2.9.006).
- **The desktop app** (desktop-app.md): the Size setting is the webview's
  zoom there (`p37_zoom`); the device's settings are kept by the shell too
  (`DEVICE_MIRROR_KEYS`); About names the channel; a drag must carry data
  for the Linux app; the shell's watch logs a window that didn't respond;
  Print on Edit Playlists prints from the window there, not from a hidden
  frame (`printSheetsInWindow`; desktop-app.md, "Printing").
- **Platforms** (platforms.md): Safari before 15.4 and `dvh`, WebKit's late
  scroll event and kept dialog scroll, scrollbars only with a mouse, the
  iPad's touch, very small windows.
- **Testing** (testing.md): the playback log gets a line for a slow
  background redraw and the status bar's jobs at an unexpected end
  (`endWatchNote`); the background log, the page's start-up timings, the
  start's jobs and housekeeping's lines. Settings → About shows the
  background log.
- **The start's list** (`startJobsRun`, below, "Redraws") runs jobs of
  libraries.md (`tidyPlaces`, the files tidy), import-and-files.md (what
  this device can play, the converter, conversions left unfinished),
  desktop-app.md (the folders used in place read ahead, the device's
  settings, the newer app), backups.md (the spare copy) and
  google-drive.md (`driveNoteAccount`); its questions take turns in the
  dialog queue (2.9.046).
- **Housekeeping** (`housekeeping`, below, "Redraws") runs lines of
  history-and-undo.md (`undoHourly`), libraries.md (`filesTidyAgain`),
  sync.md and testing.md (`sharedSendLogs`, `bgStillRunning`) and
  backups.md (`updateBackupIndicator`'s hourly look) (2.9.051).
- **The notice board** (`boardWhen`, below, "Redraws") calls the second
  parts of sync.md (a round put off, sending and receiving, sending's
  turn, Review and History waiting for a round), import-and-files.md
  (conversions, the scans, the converter, what this device can play) and
  desktop-app.md (the restart offer, the newer app); playback.md reports
  playing to it (`sayPlaying`, `playingLook`). A new fact needs its
  report at every place where it changes (2.9.055).
- **Every string** goes into all nine languages (below, Translations).

## How it works now

### The frame: top bar, three tabs, the PIN

- **The top bar** (never redrawn as a whole), the same on every tab and
  screen: **☰** at the far left (46×42, for a thumb), the name, the tabs
  **Playing**, **Edit Playlists**, **Library** (`.mode-tab`), ? (Help), and
  the indicator buttons (Not saving, Moved, Update, shared changes, the
  backup button that also reads In sync / In a folder / Still saving,
  Install). On a phone, two rows: ☰ with the indicators at its right, then
  the tabs and ?. ↶ ↷ live in the toolbars.
- **The ☰ menu** (`toggleMainMenu`; kr37, 13 Dec 2026: "move other things
  into it to clean up the top bar"): the version and where it runs from;
  the open library (once there's more than one; opens the switcher);
  Display; Import / Export and Settings, which ask for the PIN on Playing
  (`withPin`); Help, About (Help's), Send feedback, Check for updates (or
  Update now, when a version waits), Refresh. Escape, ☰ again or a press
  elsewhere closes it. The old top bar buttons (the version, the library's
  name, Import / Export, ⚙, ◐) stay in the page, hidden (`topbar-retired`),
  and the menu presses them, so each keeps its handler (on a test copy the
  version shows again, right of ☰ at every size: `onTestChannel`, 2.9.071); the display
  settings and the switcher open under ☰ (`displayAnchor`). ☰ no longer
  opens the playlists on a phone (their tab does). ? and Settings close
  their page when it's open. [2.9 · 2.9.063]
- **The tabs:** `appMode` is "playing", "editing" or "library";
  `applyAppMode` shows one screen and draws it; `editMode` is true on the
  two editing tabs. Leaving Playing ends the overlay; leaving Library stops
  its preview. Playing never lets anything be edited.
- **The PIN** (Settings → Library since 2.11.022; it had a page of its
  own): Edit Playlists and Library ask for it
  (`requestAppMode`), and so do actions on Playing that lead into settings
  (`withPin`: Playing's Playback button, Library cleanup links from
  dialogs, Replace file). Once given it holds for 21 minutes
  (`PIN_UNLOCK_MS`), in memory only. Both PIN dialogs are the same
  translated words (`enterPinTitle`, `pinProtectsBody`, `unlockBtn`). "please" always works
  (`PIN_BACKDOOR`). Settings opens only from the editing tabs, so About is
  also in Help. **One PIN per library** (kr37, 19 Dec 2026): each
  library's is its own on each device (`root.settings.pin`, never sent),
  and whatever changes another library from the open one asks for that
  library's (`askOtherLibraryPin`, `otherLibraryPin`: Rename, Delete… and
  Remove from list… in All libraries, Copy to another library into it;
  asked each time, "please" works). Switching into a locked library asks
  nothing, nor does playing its playlists on Playing; reading isn't
  guarded. A library whose storage isn't there to read has no PIN to ask
  for (`libraryStorageThere`, which also keeps the look from making
  storage). [2.11 · 2.11.022]
- **The 10-minute revert:** Edit Playlists or Library untouched for 10
  minutes (`EDIT_INACTIVITY_TIMEOUT_MS`, `resetEditInactivityTimer`)
  closes any dialog and Help, locks the PIN again and goes back to
  Playing, without playing anything. An import is the exception
  (report 2026-12-10-204037): while a folder is looked through the clock
  doesn't run (`folderImportLooking`), and it starts again, a full 10
  minutes, when that ends and when the review opens. Run out with the
  review open, the review is put aside, not closed
  (`setImportReviewAside`): the status bar says it's waiting, with Open,
  and it comes back, its choices kept, the next time Library or Edit
  Playlists opens, after the PIN (`bringBackImportReview`, from
  `applyAppMode`). [2.9 · 2.9.043]
- **A reload keeps the look and the place** (1.4.052): a script right
  after `<body>` sets the theme from localStorage before the first paint;
  on `pagehide` the tab, the Settings section or the Help topic go into
  sessionStorage (`PLACE_KEY`) and come back through `requestAppMode`, so
  the PIN is still asked after a refresh. A switch into a library that
  has a PIN drops the place instead and opens on Playing with nothing
  asked (`restorePlace`, `placeSwitching`; kr37, 19 Dec 2026); into one with no PIN the place comes back as
  before. A session put back shows its own item's playlist
  (`restoreSession`, 2.7.028). [2.11 · 2.11.025]

### The display menu (◐) and the device's settings

- **Theme:** Dark (the default), Light, Auto (`effectiveTheme`, following
  the device's light or dark, live). **More contrast:** the person's
  choice, or else what the device asks for (`effectiveMoreContrast`).
  **Keep screen on** (the Wake Lock API, asked again whenever the page
  comes back) and **Full screen** (touch devices with the Fullscreen API)
  show only where the browser can. **Size:** four steps, 1 to 1.45.
  **Density:** Compact, Normal, Roomy (`--density`, `--hpad…`).
  **Language.** **Reset column widths.** All applied by
  `applyDisplaySettings`.
- **Size in a browser** magnifies `#app` with a transform (`--ui-scale`),
  not CSS zoom, which made scrolling stop short of the bottom. Settings,
  Help and dialogs sit outside `#app` and don't follow it; menus lifted to
  the top level are scaled by hand (`currentZoom()`). **In the desktop
  app** the shell zooms the webview (`desktopShellZooms`, `desktopZoom`),
  everything grows together and `--ui-scale` stays 1. [2.0-2.4 · 2.4.000]
- **Switches that moved to the toolbars** (Wrap, Album column, track
  waveforms, Library's loudness) are still in the menu's markup, hidden
  (`.popover-section.moved-out`): the bars click them, so their handlers
  and All settings are unchanged. [1.x · 1.4.097]
- **Kept per device, not per library:** `DEVICE_SETTING_KEYS` (language,
  theme, size, contrast, density, the display switches, column widths,
  volume, and more) in localStorage, laid over each library's settings at
  load; in the desktop app also in the shell's device.json. The volume is
  kept 400 ms after it stops moving, and the slider is squared (half way
  −6 dB). [2.0-2.4 · 2.2.038]
- **Column widths:** a computer keeps pixel widths, a line trading width
  between its neighbours. At 900px and under, columns are shares of the
  screen (`--nw900`, `--nw600` on a portrait phone; `narrowColumnWidths`),
  a line sizing only the column to its left, 20–90% (`NARROW_MAX`), the
  row scrolling sideways with snapping. To begin with: Library's Artists
  270px, Albums 300px; Edit Playlists 210 / 480 / 210.
  [1.x · 1.4.053, 1.4.058]
- **Scrollbars are always shown** with a mouse or trackpad (thin, in
  `--scroll-thumb`; `::-webkit-scrollbar`, the standard properties for
  Firefox only); phones and tablets keep their own. [2.5 · 2.5.040]
- **The page's height** is `100vh`, then `100dvh` under
  `@supports (height: 100dvh)`. [2.6-2.7 · 2.7.021]

### Colours and controls: one vocabulary

[1.x · 1.4.149, "Colours and controls"]

- **Green** is what's playing now (the row, its playlist's name in the
  trees, the bars icon `ICON_PLAYING`). **Amber** is what's selected, and
  the Jump to target, and links (`a`, the bare element so a link with a
  class of its own keeps that; 2.9.053: the browser's blue was hard to read
  in dark mode). **Brown** (`--active-bg`) is the chosen option in a
  toolbar or segmented group, the page tabs (`.mode-tabs`, also History's
  and Library's Browse | Table) and Play: a rounded square with a white
  triangle, everywhere (Playing, Edit Playlists' preview, the overlay, the
  splitter). **Muted grey with a ✓** is already played.
- A silence shows a clock and a stop a square, in the row's own text
  colour, in the artwork column. Play is a triangle and disclosure a
  chevron, never the other way round: folders in the trees have no
  triangle (the line down from an open folder shows what's in it,
  `addTreeLine`); Settings' sections have a big chevron and its logs a
  small one (the playback log is always shown, under a heading, since
  2.9.077); every other `<details>` has the logs' chevron and a line down
  the left of what opens. Previous and next are our own bar-and-triangle
  icons (`ICON_SKIP_BACK`, `ICON_SKIP_FORWARD`). Icons are inline SVG in
  the Lucide/Feather style. [as-of, "Chat branch toolbar"]
- **The CSS** for these is one section at the end of the style sheet; its
  colours are variables set on `body.theme-light` (and More contrast) with
  the dark value as each `var()`'s fallback. With More contrast,
  unavailable buttons are faded (opacity .38).
- **Buttons:** a quiet button beside a Remove has a light outline
  (`.btn.outline`). [2.5 · 2.5.055] Questions' buttons (`askChoice`) stand
  in one column at the right, as wide as the widest. [2.0-2.4 · 2.2.030]
- **Weighty choices are radio buttons** with one button that acts
  (`askRadio`); a radio choice in a dialog acts as one button (hover, no
  text selection). Through a task of several steps every go-ahead says
  **Next** and the step that acts says **Do it now**. [1.x · 1.4.034,
  1.4.071]
- **Number fields** in dialogs have full-height up and down buttons
  (`timeSpinnerHtml`, `attachTimeSpinners`): a tap is ±1, held it repeats.
  [1.x · 1.4.149, "Minutes and Seconds"]
- **Library** is warm in Browse and cool in Table's data
  (`--lib-table-*`).
- **The icon** (1.4.122): five bars on black with a centre line, gold
  left, blue right, a red middle bar, drawn on whole pixels at 16, 32 and
  48 px (`art/37player-icon.svg`).

### Toolbars

[1.x · 1.4.097, "Context toolbars"]

- **How:** `fillCtxBar` builds a bar from definitions (icon, label, tip,
  action, on, enabled; `ctxSeg` for a segmented group; `iconOnly`; group
  labels hidden at 600px and under). Each screen rebuilds its bar as it
  draws, so the words follow the language; `refreshCtxBars()` updates
  on, off and unavailable after a selection changes, with no redraw.
  Icon and word side by side on Playing and Library, the word under the
  icon on Edit Playlists and at 600px or narrower. A bar too narrow drops
  its words, some first (`fitCtxInline`; Table's lower bar,
  `fitLibTableView`); the words stay as tooltips.
- **Playing** (`buildPlayingCtxBar`): Wrap, Album, Loudness, **Auto-hide**
  | **Loudness**, a drop-down with By album (recommended), Off, By track
  (`playingLevelControl`, the same control in Settings → Playback) |
  Playback (behind the PIN). A centred chevron folds the bar away, kept
  per browser (`37player.playingToolbarCollapsed`,
  `setPlayingToolbarCollapsed`). **Auto-hide** (kr37, 13 Dec 2026; kept per
  browser, `37player.playingAutoHide`): after 60 s with no press, key or
  wheel (`PLAYING_AUTO_HIDE_MS`), the bar folds and the playlists column
  hides (and the ☰ drawer closes). One timeout, started again by each press
  and by coming to Playing (`resetPlayingAutoHide`), only while it's on and
  Playing shows; it never starts itself again and never touches playing.
  On for a new device (`autoHideOnForNewDevice`, at its first run, if
  nothing was chosen); a device updating keeps it off (kr37, 13 Dec 2026).
  [1.x · 1.4.128; 2.0-2.4 · 2.2.005; 2.9 · 2.9.059, 2.9.062]
- **Edit Playlists** (`#edCtxBar`, across all four columns): Undo, Redo |
  Wrap, Waveforms, Player (`showEdPreviewBar`) | Edit, Split | Copy,
  Paste (n), Delete | Silence, Stop.
- **Library:** the top bar chooses what's shown: Browse | Table, search,
  **Show** (`renderLibShow`, `libQuickFilter`: All, Last import, missing
  details, Can't be played, Missing audio, Damaged files, Kept originals,
  Not on this device; each with its count), Duplicates, the totals. In
  Browse each column has a heading and a bar (`libGroupTop`): Artists and
  Albums have Delete, then Edit, which reads **Merge** with two or more
  chosen (`ctxMerge`, `mergeLibraryGroups`); Tracks has the selection's
  count and time, Undo, Redo | Wrap, Player, Loudness | Edit, Split,
  Convert, Delete. Table's lower bar (`buildLibTableViewControls`) is how
  it's shown (Fit / Scroll / Full, Wrap, Columns, Player, Waveforms) and
  what to do with the selection. [2.6-2.7 · 2.7.043; 2.5 · 2.5.059]

### Playing

- **The rail** (`renderRail`): the playlists, folders with only their
  icon and no triangle, spaced so a wrapped title reads as one, and a line
  down from each open folder. It folds away by a tab on its right edge,
  the toolbar's tab on its side, saying Playlists down it (`#railTab`,
  `setPlayingRailHidden`, kept per browser as `37player.playingRailHidden`;
  open at the first start after switching library, a phone's drawer too:
  `railOpenOnce`, 2.11.042;
  kr37, 13 Dec 2026); its line goes with it and its width comes back with
  it. The tab sits halfway between Playing's toolbar and the line under
  the waveform, on a phone too (`railTabPlace`, `railTabWatch`:
  `--rail-tab-top`, at a drawing or a change of size; 2.12.012). It slides out to the left and back (`RAIL_SLIDE_MS`, a negative
  margin, so the player widens as it goes), not when less motion is asked
  for. The tab is a drag point for the width too: a press that moves
  drives the line's own drag (the handle's `_drag`); one that doesn't is a
  click. The tab's strip lets presses through to the line. **On a phone**
  (the ☰ drawer layout, max-width 760px or max-height 520px,
  `isDrawerLayout`) the tab floats at the screen's left edge,
  Playing starting where it ends (`main.player`'s 28 px, so it covers no
  row's play button; 2.11.008), and rides on the drawer's edge: a tap opens or closes the drawer, a drag
  pulls it out with the finger (a third or more: open), and pushing the
  open drawer left, or tapping the dimmed layer behind it (`#railScrim`),
  closes it (`setRailDrawerOpen`, `railDrawerFollow`; slides by a
  transform). The drawer is 78% of the real screen, at most 300 px before
  the display scale (`--ui-scale`). [2.9 · 2.9.059, 2.9.061, 2.9.062]
- **Several libraries on the rail** (2.11.021, TODO #14;
  `renderRailLibraries`): with more than one library on the device,
  a header bar for each (`.rail-lib-head`, a chevron and the name; the
  active library on top, the others in the list's order, `railLibraries`),
  one open at a time (`railOpenLib`, `railPressLibrary`): pressing a header
  opens it and closes the other; the open one pressed opens the next one
  down, from the last the first, passing over the unreadable
  (2.12.012). A lock ends each header
  (`railLock`, 2.12.012): open, not pressable, on the active
  library; shut on the others, a press making that one active
  (`switchLibrary`); shut on an active followed offering, a press saying
  what it is; none on an unreadable one. The open
  library's folders and playlists scroll between the headers
  (`.rail-lib-body`); any of them plays, another library's from its
  read-only copy (libraries.md, "Playing's own library"), with no Edit on
  Playing and its tracks with no recording here marked "Not on this
  device" (`markRowNotHere`, `otherTrackAway`). **With one library there
  are no headers at all.** Nothing of a library is read until its header
  is pressed; the press opens it at once with "Reading…". A closed header
  whose library is queued or playing shows the playing bars. At a start
  the open header is the library of what was put back, else the active
  one (`restoreSession`). A library that can't be read keeps its header,
  greyed, with a line saying why (`railUnreadable`, `railWhy`), and a
  press tries again; for a folder library in a browser tab that needs its
  permission again, the browser asks inside that press. The headers stay
  put while they take no more than half the rail's height; past that the
  whole rail scrolls as one list (`.flow`, `railFitHeads`: after a
  drawing, when the drawer opens, at a resize), on a phone's drawer too.
  Another library's playlist chosen while something plays opens in the
  overlay, as any other. Playing's toolbar stays the window's. A followed
  offering's header has a quiet mark and, open, a line under it
  (`railFollowNotes`; google-drive.md).
  [2.11 · 2.11.021; the idea: 1.x · 5 Nov]
- **The player** (`renderPlayer`): the
  toolbar, transport, title, waveform seekbar, volume, and the list. With
  no playlists at all it says "First, make a playlist on “Edit
  Playlists”." (`noPlaylistsYetToBegin`). [2.5 · 2.5.032]
- **Another playlist while one plays** opens over it in the overlay
  (`openPlaylistOverlay`, `renderPlaylistOverlay`, `overlayPl`), headed
  **Browsing** with the count and **Use this playlist** (makes it active
  at its first item without starting), **Play from here** (the selected
  item at the waveform's cursor, warning first while something plays) and
  **Close**. On windows up to 850px high the live player above shrinks to
  give the list room. Title clicks, double-clicks, Enter, Escape and a
  click outside work as before. [2.0-2.4 · 2.2.006, 2.2.007]
- **Track rows:** the row playing or chosen next shows its title in full.
  The album column gets the title's treatment: cut short where the title
  is, wrapped where it wraps, at most min(170px, 22%) of the row
  (`.talbum`). [2.6-2.7 · 2.7.027] Loudness shows in whole dB, a track's
  own volume in bold (`fillPlayLoudCell`, `fmtDbInt`).
- **Deleting a track that's playing** warns in a strip at the top of the
  question, in the colours of what's playing (`.delete-playing`).
  [1.x · 1.4.162]

### Edit Playlists

- **Four columns** with labels: A "Organize playlists here" (slate blue),
  B "Edit playlist here" (purple), C with D "Choose songs here" (plum; D
  "and here"). Open folders in A and C hang from a line placed between
  the ⠿ handle and the triangle (`addTreeLine`, positions divided by the
  zoom). [1.x · 1.4.097, 1.4.130]
- **Albums** in C are name and artist (`getAlbumGroups`): a name used by
  two artists is listed once for each, the artist small under it. An
  album dragged into B goes in whole, in D's order (`albumTracksInOrder`),
  always a copy. [1.x · 1.4.130]
- **A playlist's row in C is dragged the same way** (2.11.032; kr37, 19
  Dec 2026: "drag either a playlist or an album into any location in a
  playlist"): it carries its entries in order, silences and stops too
  (`wireBringDrag`; never a move within the tree, C only lends), and goes
  in before the row it's dropped on, or at the end below the rows
  (`performDrop`). On a touch screen a long press on a playlist's or
  album's row picks its entries up (`setupTouchEditing` reads the row's
  `p37drag`; no selecting in C). **Dropped on B with no playlist being
  edited** (tracks from D too), a dialog asks the new playlist's name,
  the dragged one's to begin with; it's made at the end of column A and
  opened in B (`newPlaylistFromDrag`; B's empty text says so). Another
  library's playlist row carries both: its entries for a playlist, the
  whole of it for column A (`bringDrag`). [2.11 · 2.11.032]
- **Another library in C and D** (2.11.026; TODO #14 step 2): with more
  than one library, a choice at C's top ("From:", `renderEdLibPick`,
  `edPickLibrary`; the active library first; drawn again only when what
  it says changes, so a redraw doesn't close it). Chosen, C shows that
  library's playlists and albums and D their tracks, from its read-only
  copy (`editorLibC`, `edLibOther`, `edAlbumGroups`; libraries.md,
  "Playing's own library"), "Reading…" until it's here and why when it
  can't be read (`renderEdLibWaiting`, pressed to try again). Nothing of
  it changes from here: its rows take no drop and their ⋯ menu has only
  "Copy into this library" (`edOtherNodeMenu`; the playlist D shows has
  it as a button, `#edBringPlaylist`), D takes no drop, Edit, Split and
  L don't answer for its tracks (`getSingleSelectedForEdit`; the preview
  does, `getSingleSelected`), and Export and Copy to another library
  aren't offered them. What is dragged, double-clicked, pasted or added
  from D into a playlist is copied in, and so is a row of C dragged into
  column A (`wireBringDrag`; column A's rows and the bar under them take
  it, `addDrag`, `addRootEndDropZone`): libraries.md, "Copying in from
  another library". What C had chosen in each library is kept for the
  visit (`edLibSpots`). [2.11 · 2.11.026, 2.11.027]
- **Columns A and B scroll while a mouse drags near their edges**
  (2.11.033; kr37, 19 Dec 2026, the Mac app, whose WebKit scrolls
  nothing for a drag): while one of 37 Player's own drags is under way,
  a pointer within `DRAG_SCROLL_EDGE` (40px) of a column's top or
  bottom, or up to 70px past it (over its heading or the bar above),
  scrolls it, faster the further in (`dragScrollStep`, from the
  document's `dragover`; frames only while it's in such a place; it stops
  at the drop, at the drag's end, and when the pointer isn't heard for
  0.4 s). The drag's end also clears `dragCtx`, which a tree row dragged
  and let go nowhere used to leave set. Touch drags scroll by their own
  code. [2.11 · 2.11.033]
- **A filter in the heads of columns A, C and D, and Select all in D**
  (2.11.034; kr37, 19 Dec 2026). Each head ends in a magnifier
  (`edHeadFor`); pressed, the head's words give way to a box and the
  column shows what matches as it's typed (`edFilterQ`; any case,
  anywhere in the name): in A and C a playlist or folder by its name; a
  folder for what's inside it is open with only that, and one whose own
  name matches is open with all beneath it (`edNodeMatches`,
  `renderEditorFolderNode`; no Add rows while filtered); C's albums by
  name or artist; D's entries by track name, artist or album
  (`edItemMatches`), silences and stops by name, under their own
  numbers. ✕ or Escape empties and closes it, the tree as it was.
  Filtering changes nothing and isn't kept. **Column A's filter ends at
  the first click or tap on one of its rows** (2.11.035; kr37, 20 Dec:
  "a graceful exit"): the playlist opens in B, or the folder opens; the
  folders above it are opened, and A is scrolled so the row stays where
  it was pressed, as far as the list allows (`edFilterLeave`; the
  screen's distance divided by `currentZoom`, since Size is a
  transform). A row's ⋯ menu and a drag don't end it; New folder and
  New playlist under the tree do, and so does a playlist made by a drag,
  which also scrolls A to its end to show it. C's filter stays until
  closed. **Select all** starts D's bar when D shows more than one row
  (`edSelectAll`, Ctrl+A too): it takes what D's filter shows
  (`paneOrderedIds`), as Shift does; on a touch screen it turns on D's
  tap-to-select. B has no filter. **The heads stay in the page between
  drawings** (`edClearCol` empties a column around its head), so the box
  keeps its focus and a half-typed character; empty these columns with
  `edClearCol`, never `innerHTML`. [2.11 · 2.11.034, 2.11.035]
- Where one track is needed and several are selected, Edit, the preview
  and Paste use the one clicked last (`selectionFocus`, an amber edge).
  **L** shows the selected tracks in the Library (`showTracksInLibrary`).
  [1.x · 1.4.095]
- **The preview** (Player in the bar): its own player for the track last
  selected in B or D, paused when the main one starts. It loads only on
  Play or a click in its waveform (`ensureEditorPreviewSource`), and waits
  for the track's length at most 5 s (`ED_PREVIEW_WAIT_MS`), then goes on
  and logs it; a click made meanwhile seeks once the length is known
  (2.9.017, the timing audit's fix 15).
- **A row's ⋯ menu** (`openRowMenu`, `rowMenuBtnHtml`; kr37, 13 Dec 2026),
  on Edit Playlists' columns A, B and C and on Library (artists, albums,
  tracks in Browse and Table): one ⋯ at the row's right end, in place of
  Print, ⧉, ✎ and ✕. Its place is kept on every row (`visibility`), so a
  name never wraps or moves; it shows on hover under `(hover:hover)`, on
  the chosen row (a folder's once tapped, on touch) and while its menu is
  open. The menu opens under the ⋯ at its right edge (above it when
  there's no room below), the deleting or removing item last, under a
  line, in rust: a folder (`edFolderMenu`): Print…, Rename…, Delete…; a
  playlist (`edPlaylistMenu`): Name and notes…, Duplicate, Print…,
  Delete…; an item in B (`edItemMenu`): Edit…, Show in Library (a track),
  Remove from this playlist; an artist or album (`libGroupMenu`): Rename
  … everywhere…, Delete all of its tracks…; a track (`libTrackMenu`):
  Edit details… (all the selected, on one of several), Duplicate,
  Delete…. Items hold IDs and find their things when chosen. Escape (back
  to the ⋯), Tab, a press elsewhere, the ⋯ again, a scroll, a resize, a
  dialog, a tab change, or a redraw that takes its ⋯ away (a
  `MutationObserver` on the list) close it. While it's open, ↑ ↓ Home End
  move through it and no other key reaches the screen behind it.
  [2.9 · 2.9.064]
- **Every drag carries data:** column A's carries the playlist's or
  folder's name, an item drag the item's name; without it the Linux app
  (WebKitGTK) offered the drag to no one. [2.6-2.7 · 2.7.033]
- Imports here ask no questions: files and folders dropped or chosen are
  copied in. [2.0-2.4 · 2.0.004]
- Playlist details: the notes box is six lines, can be dragged taller;
  Enter in the name saves. [2.0-2.4 · 2.2.038]
- **Print** (in a playlist's or a folder's ⋯ in A) opens 37 Player's own
  dialog first (`openPrintDialog`): text size (8–24 pt; the titles' and
  lengths', the rest a fixed fraction of it, `--fs`), paper (Letter or A4,
  first guessed from the language, `printGuessPaper`; the sheet asks the
  browser for it with @page size), fit each playlist on one page, number
  the rows, waveforms, albums, kept for the device (`printOptions`,
  `root.settings.printSheet`) when Print is pressed, with a preview of the
  first page and a page count. Fit only ever makes text smaller, to no
  less than 7 pt, to 95% of the height the paper leaves (`printFitSizesIn`,
  `printBox`; 97% laid out for the smaller of both papers still spilled a
  line on kr37's Letter page). Row numbers are each item's place, stops
  and silences included (kr62: something to say aloud). From Print until
  the person is back on the page (`printWhenBack`), the window's title is
  the playlist's or folder's (`printUseTitle`, `printTitleNow`, kept by
  `updateLibrarySwitch`), so a PDF is named after it; made a name a file
  can have (`printFileTitle`: / \ : as " - ", * ? " < > | left out), since
  the Mac's Save dialog read "HJ / WFJ / MD / OSG" as folders. [2.9 · 2.9.025,
  2.9.026]

### Library

- **Browse | Table** (the header's first item, so it doesn't move).
  **Table** (`renderLibraryTable`): one sortable table, Name pinned while
  scrolling sideways, columns chosen under Columns; only the rows in view
  (± 30) are in the page (`libTableDraw`), except with Wrap on, when rows
  differ in height and it's drawn whole. ↑ ↓ go by the table's own order
  (`libTableIds`, `libTableScrollTo`). View, sort and columns are kept per
  device (localStorage `37player.libTable`). [1.x · 1.4.069, 1.4.097]
- **Browse's track list** keeps an element for every track but fills only
  the rows within two screens of the view (`renderLibraryTracks`,
  `libBrowseFillInView`; an empty row is a `.lib-shell` at a filled row's
  height). A row whose height depends on its words is measured once and
  remembered (`libBrowseHeights`); a change of width, Wrap, density or
  language draws it again (`libBrowseRemeasure`). 200 tracks or fewer
  (`LIB_BROWSE_LAZY_MIN`) are drawn whole. A press on a row in view not
  yet filled fills it first. Each track's playlists are counted once per
  draw (`libUsageCounts`). [2.6-2.7 · 2.7.034]
- **The player** is one line at the bottom of the page in both views
  (`#libPlayerBar`): ⏮ ▶ ⏭, album and name, the time, the waveform (a
  second line on a narrow screen); Player hides it. While it plays, the
  bars are refreshed only when its audio loads or changes, not at each
  position update (`canSplitLibraryPreviewNow`). [1.x · 1.4.168;
  2.6-2.7 · 2.7.017]
- **Search** redraws once typing pauses (150 ms). [2.0-2.4 · 2.2.035]
- **Show → Kept originals** puts the current and original file under each
  name in Browse, and "c: …" over "o: …" in Table where they differ.
  [1.x · 1.4.097]

### Settings

- A page over the screen (`openSettingsPage`), its sections in this order
  (`SETTINGS_SECTIONS`): **Undo history** (not a section: it opens History
  and closes Settings), **Library** (id `info`: All libraries folded at the
  top, `libsMoreOpen`, then this library and Where this library lives),
  **Shared library** (the less used switches under a closed **More**,
  `sharedMoreOpen`; a Drive library's Offerings, and an offering's
  card, `offeringOpen`: google-drive.md),
  **Playback**, **Library cleanup**,
  **File conversion** (id `standardization`), **Backups**, **All
  settings**, **About**. Drawn by `renderSettingsSection`. The PIN is in
  Library, after this library's counts (`#pinBox`; what's typed there is
  kept across a redraw, `pinDraft`), with a note that it's this
  library's on this device; All settings' PIN row links there, and a
  place kept as "pin" opens Library (2.11.022).
  [1.x · 1.4.132; 2.5 · 2.5.013]
- **A page's layout** (kr37, 16 Dec 2026, TODO Next #4a): an explanation
  goes in a soft box with an info icon (`.settings-info`); a setting of its
  own, with what belongs to it, in a white box under a bigger heading
  (`.settings-box`, `.settings-box-h`); a main drop-down is
  `.settings-select` (the page's text size, not the browser's small
  default; `.small` for the lesser ones beside it). So far File
  conversion. **Playback** begins with Allow background processes during
  playing (`idleSwitchHtml(true)`), then loudness, a quiet track, the
  lock screen, and the playback log, always shown (TODO Next #4c).
  [2.9 · 2.9.077]
- **All settings** (`renderAllSettings`, `allSettingsRows`): a table,
  Setting / Value / What it does, grouped This device / This library /
  Everyone in the shared library. Display settings, language, the
  lock-screen switch, work during playback and loudness change in the
  table (the display ones by working the menu's own controls); the rest
  link to their page (`goToSettingsSection`). [1.x · 1.4.031]
- **About** (`aboutSectionInto`, shared with Help's), in this order (kr37,
  11 Dec 2026): the page's version, where it runs from (the desktop app's
  version), the converter's (`aboutConverterLine`), a d build's note that
  it's a test build (`aboutTestBuild`), the site of its own channel
  (`aboutShowSite`), then Check for updates and Send feedback as plain
  `.btn`s, like Settings → Library's Rename (2.9.054; 2.9.053 had them
  between two lines, not what kr37 meant).
  In Settings only, the background log, folded (kr37, 11 Dec 2026: under
  Shared library it was "multiple steps, opening two dropdowns, and then
  needing to scroll"; testing.md, "The logs").
  [2.0-2.4 · 2.2.031; 2.5 · 2.5.006, 2.5.049; 2.9 · 2.9.052, 2.9.053]

### Help

- **Topics are Markdown** in `help/NNN Title.md` (the number is the
  order). `help/generate_help.py` embeds them into `37-player.html`
  between `HELP_TOPICS:BEGIN` and `END`, and those are the help
  (`ACTIVE_HELP_TOPICS`), wherever the page runs. It also still writes
  `help.json`, which the page no longer fetches: until 2.8.013 a page
  served over http(s) waited for it before drawing its first screen, with
  no time limit, and let it replace the topics (kr37, 1 Dec 2026, asked
  why it was fetched at all; desktop/AUDIT-timing.md, 2.11 b). A body's
  `{{setup-locally}}` is filled in at render. English only, by design.
- **The page** (`renderHelpScreen`): the topics, then **About** (made by
  the app, `HELP_ABOUT_ID`, so it's there for people without the PIN),
  then Send feedback. Dialogs open a topic directly (`openHelpTopic`: the
  can't-be-played dialog → Audio playback problems, help 140).
  [2.5 · 2.5.006, 2.5.059]

### Dialogs, toasts and the status bar

- **One dialog area.** `openModal` replaces whatever is there (right for
  the steps of one task); `closeModal` empties it. A new dialog starts at
  its top (`scrollTop` 0), since WebKit kept the last dialog's scroll on a
  shorter one. [2.5 · 2.5.034]
- **Dialogs nobody asked for just then wait their turn**
  (`showWhenFree(label, fn, ownSelector)`, `myModalTurn`): shown once no
  dialog is open and none has opened for 600 ms, one at a time, in order;
  meanwhile the status bar says "…: waiting until the open dialog is
  closed". A task's own dialog isn't in the way, and work finishing closes
  only its own dialog (`closeOwnModal`). Not a stack. The queue
  (`pumpModalQueue`) has no clock: with a dialog in the way it waits on the
  notice board for `noDialog`, which `dialogClosed` reports from
  `closeModal` and from an import's review put aside
  (`setImportReviewAside`); the 600 ms are one timeout, counted from the
  last closing. The brake, "went back", files opened over a dialog and
  the "ordinary files" notice take their turn in it too.
  [2.0-2.4 · 2.2.028; 2.9 · 2.9.055]
- **The start's questions take turns in it** (`startQuestions`, 2.9.046):
  a restore or rejoin that didn't finish, the browser's copy of a library
  now in a folder (`offerRemoveBrowserCopy`), the Install guide carried on
  or the trial's end (`setupOnStart`), "Is this another device?"
  (`askSharedDeviceCopy`), and last the libraries the app found
  (`showDesktopStartNote`), each after whatever the start opened itself
  (the welcome, a recovery). Before, the first two opened straight over
  whatever was there at 0.8 and 1.5 s, and the last two looked every
  700 ms. [2.9 · 2.9.046]
- **A dialog closes first, then does its work**
  (`afterDialog(textKey, failKey, work)`): the change shows at once, the
  jobs run one at a time in order, and the status bar says "Saving…"
  (`bgSaving`, `bgDeleting`, `bgReplacing`) only past half a second
  (`AFTER_DIALOG_SHOW_MS`). Something that fails says so once the screen
  is free (`afterDialogFailed`), except a save, which the top bar already
  shows. Closing the window asks while a job waits (`closingWouldStop`),
  and Undo, Redo, Update now and switching libraries wait
  (`afterDialogIdle`). [2.5 · 2.5.031]
- **The browser's `alert()`** still says many short things (about 77);
  in the desktop app it's the system's message, on top of any dialog and
  not waited for (shell 2.9.1; before, nothing showed: desktop-app.md).
  **Never `confirm()`:** the app's returns a Promise, which reads as yes;
  a question is `askChoice` (the Splitter's leave, 2.9.001).
  [2.9 · 2.9.001; report 2026-12-06-042753-82e043]
- **A window standing aside for another** (2.11.015; libraries.md, "One
  window at a time") isn't a dialog: the app hasn't started behind it, so
  its page (`oneWindowAsidePage`) is its own, over everything, built from
  the dialogs' look (`.modal`, `.modal-actions`, `.btn.primary`).
- **Toasts** (`showToast`): one line at the bottom, 4.5 s, `role=status`.
- **The status bar** (`#globalOperationBar`) shows every job on a line of
  its own (`activeOps`, keyed; `setActiveOperationProgress`,
  `clearActiveOperation(key)`): its words cut short with "…" (all of them
  on hover), then its own Stop and any links (Converting's Settings and
  Help, `convertBarLinks`) at the right edge, so Stop doesn't move with
  the words and the bar keeps its height (kr37, 3 Dec 2026: during Check
  library Stop moved with every track's name, and beside syncing the bar
  flickered between one line and two). [2.8 · 2.8.018] Each line is kept
  between updates and only its words change (`opBarLines`): rebuilt at
  every update, Stop was replaced between press and release when a job
  counted fast, and the click never landed ("Couldn't click stop").
  [2.8 · 2.8.019] Clicking it brings
  the job's dialog back (`reopenOperationDialog`,
  `rememberOperationDialog`). While it shows, `#app` is shorter by its
  height (`--opbar-h`, `trackOperationBarHeight`), so every screen ends
  at its top. [1.x · 1.4.102, "The bar at the bottom"; 2.0-2.4 · 2.2.037]
- **Saving shows in the top bar:** a failing save turns the backup button
  red, Not saving (`noteSaveFailed`); one that hasn't finished after 30 s
  reads **Still saving** in amber, red at 2 minutes (`saveSlowCheck`),
  counted in time awake (2.9.022). [2.6-2.7 · 2.7.002]
- **An unexpected end is said at the next start** in a browser: while on
  screen the page keeps a record of what it was doing (`endWatchNote`, the
  status bar's jobs and the track playing), and a record left behind is
  said once (`endWatchSay`). [2.6-2.7 · 2.7.015]

### Redraws

[desktop/PLAN-redraws.md; 2.6-2.7 · 2.7.034–2.7.038]

- **Each screen redraws whole:** Playing (`renderRail`, `renderPlayer`),
  Edit Playlists (`renderEditorScreen`), Library (`renderLibraryScreen`).
  The top bar is never rebuilt; Play/Pause, the times, the waveform and
  the volume update in place. Playing's waveform (`drawWaveform`, at each
  timeupdate and each step of a silence) isn't drawn while the window is
  hidden, and is drawn once when it's shown (2.9.015, the timing audit's
  fix 14); the times and the lock screen's position go on. A language change redraws what's showing
  (`refreshCurrentView`), with no reload. Measured on 2,800 tracks in
  Chrome: Playing 20–35 ms, Edit Playlists 55 ms, Table 25 ms, Browse
  38 ms (it was 350 ms before its rows were filled as they're seen).
- **Redraws nobody pressed for go through one gate** (`redrawSoon`): a
  file received, the shared library's changes, a library reloaded after a
  save refused as out of date, each conversion, Standardize, the
  missing-audio recount, the split queue, the "what can this device play"
  check, files opened from outside. It waits while a mouse button, a
  finger or a drag is down (`pressDownNow`) and 350 ms
  after the release (`pressHeld`); merges asks into one; waits for a
  frame, so a hidden window draws once when shown; after a redraw that
  took T waits 9 T before the next (at most 5 s); and logs one over
  100 ms (at most a line a minute). A lost release only delays: a press is
  forgotten after 10 s, a drag after 60 s. `activateItem` still draws at
  once, unless something is pressed or the window is hidden.
  [2.6-2.7 · 2.7.036]
- **The start's jobs wait for a press too** (`startJobsRun`, 2.9.046; the
  timing audit's fix 13, home 1): once the screen is drawn, the folders
  used in place are read ahead of the first Play at once; the other ten run
  one after another once the first press has been answered, or 20 s with
  no press (`START_JOBS_AFTER_MS`), both counted from the draw while the
  first job runs (2.9.048), each after nothing is pressed
  (`pressHeld`) or taking effect (`pressTiming`). **The order is what
  matters most first** (`startJobsList`, 2.9.047, kr37, 11 Dec): what this
  device can play (it decides what needs converting), the converter,
  conversions left unfinished (no minute's wait), the spare copy, the
  scans, the device's settings to the app, Drive's account note, an
  offering's recordings still to come (2.11.038), the
  folders used in place tidied, the library's files tidied, and the newer
  app last, not before 90 s (`notBefore`; kr37 likes that it "doesn't just
  pop in your face the first instant"). **Each job has its own wait**
  (`wait`: 10 s for the quick ones, 20 s what this device can play, 30 s
  the spare copy and the newer app, 1 minute the folders used in place, 2
  minutes conversions, for the converter's download, 3 minutes the files
  tidy, two minutes on a Surface): past it the list goes on and logs it, so
  nothing waits forever; a job's error is logged with its name. Only a
  job's own part is waited for: the scans, the converter's download and
  the conversions go on at their own pace once started, and a files tidy
  while converting removes nothing that time (`lockedCalls`), as before.
  The first sync round keeps its own 3 s (kr37, 10 Dec). Before 2.9.046,
  each had its own timer (2.5 to 90 s). A start whose library didn't
  load runs none of it, but offers a newer app and mirrors the device's
  settings. [2.9 · 2.9.046, 2.9.047]
- **Periodic work has one home** (`housekeeping`, 2.9.051; the timing
  audit's fix 13, home 2; kr37's rule of 31 Oct): one call on one timer
  every 5 minutes (`HOUSEKEEPING_EVERY_MS`), and a table
  (`housekeepingTable`) of each line's name, how often and when it last
  ran: Undo's old steps and kept files (hourly, heavy), the library's
  files tidied (6 hours, heavy), the logs sent to the shared library
  (half-hourly; when they last went stays in localStorage,
  `sharedLogsSentAt`, so a reload doesn't send them again), "still
  running" in the background log (10 minutes, on every device since 2.9.052) and the backup button's label
  (hourly, for what changes there with time alone; kr37, 10 Dec), an
  offering's recordings still to come (5 minutes; 2.11.038), offerings
  that ran out, closed, and a followed offering's new edition looked for
  (each 6 hours by its own time, heavy; 2.12.006, .010). A turn
  runs the lines that are due, one at a time. **A heavy line never runs
  while anything plays** (`playingHere`; in any window until 2.11.018)
  **or is pressed** (`pressHeld`, `pressTiming`): it waits for the next turn. A
  light line runs whenever it's due, the logs too, as after a round
  before. A line's error is logged with its name; past its wait (10 s to
  3 minutes) the turn goes on and logs it, and the line isn't started
  again while it runs. Each line's time begins when housekeeping does. A
  start whose library didn't load has none (kr37, 11 Dec). Not
  in it, on purpose: the keeper's note (`noteBackupKept`, set off by a
  backup written), the spare copy after a save, the glow's end.
  [2.9 · 2.9.051]
- **Whatever has to wait, waits on the notice board** ("when it's free",
  the audit's fix 13, home 3; kr37's design, 12 Dec 2026: no waiting and
  checking, "two functions for things that presently wait"). The first
  part ends with `boardWhen(facts, secondPart, what)`; nothing of it runs
  until the board calls the second part. In the middle of a long job the
  same is one function that stops at `await boardUntil(facts, what,
  limit)`. The board keeps only the list of who waits. A fact
  (`boardFacts`) is read from the real state each time, and
  `boardSay(name)`, at the one place where it changes, makes the board
  read the facts of those waiting on it and call the ones whose facts are
  all true. The facts: `noDialog`, `noRound`, `noReview`, `noChoose`,
  `playing`,
  `nothingPlaying` (2 s after the last player stopped, so
  the gap between two tracks isn't a stop), `freeOfPlaying` (nothing
  playing, or "During playback" lets work run), `noHolds`, `sendingsTurn`,
  `safeToClose` (nothing playing, sent, copied or waiting to be saved),
  `noOperation`, `online`; where each is reported is listed in the
  board's comment in the code. With nobody waiting the board does
  nothing and has no timer. **The safety net** (`boardLook`, 30 s, only
  while something waits) reads everyone's facts: one found free was never
  told, is called, and the background log says "the notice board wasn't
  told: …", which is a missing report to fix. kr37, 12 Dec: 30 s for now;
  if the log stays clean, less often, then perhaps no net. Time limits
  (a hold's, sending's hour, 10 s for a round) are single timeouts that
  report their fact. Screen-off syncing's start is not on it (sync.md).
  [2.9 · 2.9.055]
- **A redraw keeps the list's place:** `listAnchor` notes the first row in
  view and its offset, `listAnchorRestore` puts the same row back in the
  same place, in Browse, Playing and the overlay (`overlaySavePlace`;
  only for the same playlist, else it starts at the top).
  [2.6-2.7 · 2.7.037, 2.7.038]
- **Thumbnails without the blink:** a picture already loaded
  (`artworkThumbCache`, `artworkThumbCached`) goes in at once
  (`putArtworkThumb`); others load as their row nears the view
  (`fillArtworkThumb`). Browse's observer has the column as its root, so
  pictures start a screen ahead (`artworkThumbObservers`). The cache keeps
  300, the one used longest ago going first. [2.6-2.7 · 2.7.035]
- **Rows show small pictures** (2.9.057): each picture is drawn once at
  `ARTWORK_THUMB_PX` (160 px) and kept in memory (`getArtworkThumbUrl`; one
  drawing per picture, however many tracks share it), so a list never
  decodes full-size pictures. Edit and the lock screen still use the
  stored picture (`getArtworkUrl`). [2.9 · 2.9.057; import-and-files.md]

### Translations

- **Nine languages** (`LANGUAGES`: en, es, fr, pt, de, zh, vi, el, it), one
  table of strings (`STRINGS`); on 2.8.011 each has all 2,205 of
  English's keys. `t(key, vars)` looks a key up in the language chosen,
  then English, then gives the key itself, and fills `{placeholders}`.
  Where it runs can have its own words (`tDeviceKey`, `T_DEVICE`):
  `<key>Android` on any Android (its Settings → Storage, not an iPad's),
  `<key>Mobile` in the phone or tablet app ("this device", "the 37 Player
  app", a copy away from it by a shared library), used wherever English
  has one. [2.11.008]
  Markup carries `data-i18n`, `data-i18n-title` and
  `data-i18n-placeholder`, filled by `applyStaticTranslations`.
- **The language** is the device's (`DEVICE_SETTING_KEYS`), from the
  browser's at first (`detectDefaultLanguage`), asked once at the first
  run, changed in ◐.
- **Not translated:** Help, by design; and the two "Enter PIN" dialogs
  (`requestAppMode`, `withPin`), whose words are written into the markup
  although `enterPinTitle` exists (TODO.md).

## Decisions, and why

- **One vocabulary of colours and controls** (1.4.149, designed with
  ChatGPT on 2–3 Nov 2026 in the `chat` branch, merged by Claude): a new
  screen copies Playing's buttons rather than inventing its own; reuse the
  theme variables. kr37 asked for Play's rounded square in the overlay and
  the splitter too (1.4.164). [1.x · 1.4.149]
- **One ⋯ for a row's actions** (kr37, 13 Dec 2026): the icons that came
  with hover made column A "quite wiggly" (a folder's name wrapping as
  they appeared), sat so close that he removed a track in column B
  meaning to edit it, and left no room for more. Its place is kept, so
  nothing moves; an accidental press only opens a menu. It replaced 1.x's
  rule that playlist rows in A and C show their icons only once selected
  (hover icons had caught fast clicks). [2.9 · 2.9.064]
- **Folders have no triangle** (kr37: too many icons in a row); the line
  down from an open folder shows the structure. A stop's square is in the
  row's text colour, since red looked pressable. [1.x · 1.4.149, 1.4.130]
- **Toolbars keep their words** (kr37, 28 Oct 2026, from a mockup on a
  Design canvas); a narrow bar drops them only as it must.
  [1.x · 1.4.097]
- **Weighty choices are radio buttons:** buttons that act at once could be
  taken for options. Two buttons acting as a switch need more than colour
  to show which is chosen (he found History's two-coloured toggles hard to
  read). [1.x · 1.4.034; 2.5 · 14 Nov, "History redesign"]
- **Next until it happens, then Do it now** (1.4.075): nothing moves
  before the last step, and the button says which step that is.
  [1.x · 1.4.071]
- **The PIN only guards against accidental edits** (as-of; the repo is
  public, hence "please"): "This protects the library from accidental
  changes during playback." The 10-minute revert serves the same end: a
  station left unattended locks again and shows Playing.
- **A dialog closes first, then does its work** (kr37, 16 Nov 2026: so
  that it feels snappy). Asked whether
  leaving it up has any benefit: no, since a failed save already shows in
  the top bar and is retried. [2.5 · 2.5.031] One exception: Send
  feedback stays until it's known whether the report was sent, since
  that is what the person waits for (kr37, 1 Dec 2026; its wait is
  shortened instead: testing.md, Send feedback). [2.8 · 2.8.030]
- **Dialogs that open by themselves wait** (kr37: "Import finished" made
  the dialogs he was working in disappear). Not a stack: bringing back a
  half-finished dialog with its work in flight would be fragile.
  [2.0-2.4 · 2.2.028]
- **Every redraw is a whole one,** so the screen always matches the data
  (kr37, Cleanup 6: no targeted redraws that could leave something old on
  screen). A held redraw is only later, by the length of the press.
  Playing in sections, and a comparing helper or a framework, were left
  alone. [2.6-2.7 · 2.7.036; desktop/PLAN-redraws.md, "Left alone"]
- **Browse's rows are shells, not Table's rows that don't exist** until
  scrolled to: everything that finds a row by its ID keeps working
  (scrolling to a row, Show in Library, Shift-click, touch). Below about
  12 ms per thousand tracks would take Table's way. [2.6-2.7 · 2.7.034]
- **Keep the list from jumping** (kr37, 29 Nov 2026: "a nice courtesy",
  though the jump is a cue that the download is happening).
  [2.6-2.7 · 2.7.037]
- **Size is a transform in a browser, the webview's zoom in the desktop
  app** (kr37, 13 Nov 2026): CSS zoom stopped scrolling short; the
  transform blurred in WebKitGTK and left Settings, Help and dialogs at one
  size. Font-relative units everywhere would be sharp but meant most of
  the stylesheet. Scaling dialog text with Size was tried (1.4.148.8) and
  set aside. [2.0-2.4 · 2.4.000; 1.x · 1.4.149, "Minutes and Seconds"]
- **Scrollbars always shown** (kr37: disappearing scrollbars are a hassle
  for less practised people). [2.5 · 2.5.040]
- **Steer people to Loudness By album** (kr37, 6 Nov 2026): a drop-down
  with "By album (recommended)" first and a tooltip saying why, rather
  than Settings-only radio buttons or a pop-up explanation.
  [1.x · 6 Nov, "steer people to Loudness By album"; 2.0-2.4 · 2.2.005]
- **The album gets the title's treatment** (kr37, 28 Nov 2026: "If we're
  wrapping, wrap both; if we're truncating, truncate both").
  [2.6-2.7 · 2.7.027]
- **Merge, named** (kr37, 29 Nov 2026; Delete is left of Edit/Merge
  so it doesn't bounce around). [2.6-2.7 · 2.7.043]
- **A quiet button beside Remove has a light outline** (kr37, 19 Nov
  2026: a ghost button read as plain text beside the outlined Remove; the
  two of equal weight). [2.5 · 2.5.055, 2.5.061]
- **Undo history first in Settings' list** (kr37, 15 Nov 2026: once
  people have settled in, they'll come for this more than to change
  settings). One drop-down for loudness, the same as Playing's: a switch
  looked like a main switch overriding Playing's. [2.5 · 2.5.013]
- **About is also in Help** (kr37, 14 Nov 2026: people without the PIN
  couldn't see the version), and names the channel (19 Nov).
  [2.5 · 2.5.006, 2.5.049]
- **Help is English only;** the UI is in nine languages, and every new
  string goes into all nine (NOTES.md). The Playing controls were
  translated from the start, not left to fall back. [2.0-2.4 · 2.2.008]
- **The glow, not a theme tour** (28 Oct 2026): ▶, Import / Export and ◐
  glow until each is clicked once (or 24 hours have passed since the first
  run, 2.8.012, backups.md), only for a device's first library; a
  drawn tour of the themes was thought too long for someone just looking.
  [1.x · 1.4.092; 2.0-2.4 · 2.2.029]
- **On a phone each column line sizes one column:** trading width between
  neighbours left columns 3 and 4 in less than the screen (NOTES.md,
  "Tried and abandoned"). [1.x · 1.4.053]
- **The icon's red is kept** (kr37, 1.4.122), though faint in a 16-px
  Firefox tab on KDE; a traced waveform, thin bars and a darker red were
  tried and dropped the same day. [1.x · 1.4.122]
- **Wording:** see NOTES.md (not "tick"; a shared library "works well for
  multiple devices"; no personal name). On History, "version" not "save",
  and say what *would* happen in full ("above this line would be undone")
  rather than saving words. [2.5 · 2.5.010, 2.5.024]

## Agreed, not built

- **Help for each screen** (kr37, 6 Nov 2026): ? opens a topic for the
  screen you're on (its parts, keyboard shortcuts, tips), all of Help one
  step away; with it, first-time guidance (quieter labels for columns C
  and D). [1.x · 6 Nov, "help for each screen"; 1.x, "First-time
  guidance"]
- **Very small windows keep play/pause, the track and next** (kr37, 6 Nov
  2026): at small heights the header folds and the player comes first.
  [1.x · 6 Nov, "very small windows"]
- **Searching columns C and D** (kr37, 7 Nov 2026): a magnifying glass on
  the plum bar opens a box over its words. Open: how to go back to just
  the glass. [2.0-2.4 · 7 Nov]
- **A watermark for Library's Show** naming what it shows, none for All
  (kr37, 7 Nov 2026). [2.0-2.4 · 7 Nov]
- **Drag an album onto column A** to start a new playlist with its name,
  at the place dropped (kr37, 6 Nov 2026). Touch drags from column C
  aren't wired at all yet. [1.x · 6 Nov, "drag an album"]
- **More in the rows' ⋯ menus** (built in 2.9.064 with the actions the
  rows had): Show in Finder / Explorer / file manager, Convert, Check for
  duplicates, and "Send this file with feedback" (kr37, 17–20 Nov and
  13 Dec 2026). [2.5 · 17 Nov; 2.9 · 2.9.064]
- **Edit several tracks at once on Edit Playlists,** never changing the
  titles and with no track number (kr37, 20 Nov 2026). [2.5 · 20 Nov]
- **The Mac app's menu bar:** a Settings… item; Undo and Redo there only
  perhaps, since the buttons say on hover what they'd undo (kr37, 15 Nov
  2026). [2.5 · 15 Nov, "the Mac app's menu bar"]
- **The page's background work as a whole** (kr37, 26 Nov 2026): about a
  dozen repeating timers wake the page a few times a second; an
  inventory, then keep, slow or wake on an event (TODO.md, "Next").
  [2.6-2.7 · 26 Nov]
- **Not done:** in a browser, dialogs, Settings and Help don't follow
  Size. [2.0-2.4 · 2.4.000]

## Tests

Run the ones for what you changed (tests/README.md).

- The frame and display: shellzoom, phonecols, emptyplay, restoreview,
  wrapalbum, volume.
- Toolbars and screens: playloud, edtree, table, libmerge, libpreviewcalm,
  pldetails, delplaying, printopts and printapp (Print), railhide
  (Playing's column tab and Auto-hide), raillibs (the rail's library
  headers), libpin (one PIN per library), edlibs and edbring (another
  library in Edit Playlists' C and D; tracks, playlists and folders
  copied in), eddrag (a playlist or album dragged into a playlist or
  onto an empty B, mouse and touch), dragscroll (columns A and B
  scrolling under a mouse's drag), edfilter (the columns' filters and
  D's Select all), phonetab (the tab on a phone),
  mainmenu (☰), rowmenu (the rows' ⋯ menus).
- Settings and Help: allsettings, helpabout.
- Dialogs and the status bar: opbar, dialogq, dlgfast, feedback (a new dialog
  starts at its top), analyzebar, saveslow, endwatch, setup (questions'
  buttons, the guide redrawn).
- Redraws: redrawgate, keepplace, browsefill, thumbs, hiddenwave (the
  waveform while hidden), previewwait (Edit Playlists' preview's wait),
  startjobs (the start's list), housekeeping (its table: due and not
  before, heavy lines held while playing or pressed, errors by name, the
  logs' time kept through a reload), board (the notice board: each report
  calls its waiters, the 2 s after playing, the net and its log line,
  nothing running with nobody waiting);
  browsefill and
  redrawgate also run in WebKit and Firefox through the engines workflow.
- One name space: names.
- Headless Chrome hides scrollbars and can't simulate a WebKitGTK drag:
  those are tried on the device.
