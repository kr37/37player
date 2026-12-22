# Google Drive and other storage

How a shared library is kept in a Google Drive: the folder and its files,
signing in through token.php, saving without a lock, sending and
receiving, one Google account per library, a full Drive and Free up
space, offerings, and what can go wrong there; then the other storage
looked at
(pCloud, Dropbox, iCloud, MEGA, OneDrive, S3). As of 2.8.011 (30 Nov
2026). What a shared library is, merging, joining and the guards that
apply to both kinds are sync.md; this file is what only Drive does. The
words in brackets say where the full entry is: a file in docs/history/
and the version or date to search for; "as-of" is
docs/history/as-of-2026-11-30.md, which has what NOTES.md said about
Google Drive ("Google Drive: what can go wrong, and what happens", 29 Nov
2026) until this file was written. Setting Google up (the Cloud project,
the OAuth client, the secret on the droplet) is GOOGLE-DRIVE-SETUP.md.

## What this touches

A change here can reach these; read the other file's part first.

- **Sync** (sync.md): `driveFetch` answers the same requests as sync.php
  (state, stateid, changes, history, list, file, peaks, logs, log) with
  the same kind of answers, so everything above `sharedFetch` is one code
  for both kinds. A change to what sync asks of sync.php must be answered
  here too, and the other way round: a request Drive can't answer breaks
  every Drive library. The guards in `sharedGetState` (a library that went
  back, 2.8.002) and the brake (2.8.005) work on both; Drive adds its own
  checks before them (`sharedDriveSettleBase`, `sharedDriveEmptyCheck`).
- **History and Undo** (history-and-undo.md): on Drive the saving device
  writes what a version changed (`<version>.changes.json`, from
  `syncChangedIds`) and who saved it (`driveHistoryProps`), since there's
  no server to work it out; Free up space decides how far back History
  reaches.
- **The desktop app** (desktop-app.md): sign-in happens in the person's
  browser and comes back to the shell (oauth.rs, `p37_google_signin`);
  token.php accepts the app's origins and its one-time address. A
  recording sent from a folder library stays on the disk until each piece
  is read (`DiskBlob` through `driveUpload`).
- **Backups and the first run** (backups.md): automatic restore carries a
  Drive library's folder and account, never a sign-in; the first run's
  "Keeping it safe" step asks "Do you use Google Drive?"; a Safari tab's
  Drive library is carried into the Home Screen app (`setupCarryJoin`).
- **Libraries** (libraries.md): New library → Join a shared library →
  Google Drive… (`runPendingLibraryJoin`); each library has its own Drive
  sign-in, in its own settings. An offering taken opens the rail's header
  of the library it went into (`railOpenLib`; "Offerings", below). An
  offering followed is a library of its own (`createLibrary` with
  `follow`), read-only: `libraryCanBeEdited`, `requestAppMode`,
  `copyTargets`, `libraryNeedsBackup`, the imports and the start all ask
  `followInfo` ("Following one", below), or `libraryReadOnlyWhy`, which a
  library that only receives answers too (sync.md).
- **Screens** (screens.md): the top bar's **Sign in to Google**
  (`driveNeedsSignIn`), Settings → Shared library's account and space
  lines and its Offerings list, the chooser and Free up space dialogs;
  every string in nine languages.
- **Export** (import-and-files.md): its third choice makes an offering
  (`offeringMake`), from Export's own list (`exportChoices`), with its
  expiry; an offered playlist or folder chosen again asks whether to
  publish its next edition.
- **Housekeeping** (screens.md, "Redraws"): a line closes offerings that
  ran out (`offeringCloseRanOut`).
- **Privacy** (privacy.html): an offering opens files of the library to
  anyone who has its link; the page says so.
- **The droplet:** token.php is on it, so if the droplet is down, Drive
  libraries stop syncing once the hour's access token runs out. A change
  to token.php takes effect only when kr37 deploys it; the page must work
  with the one deployed. The privacy page (privacy.html) says what goes
  where: a change to what 37 Player sends to Google or the droplet changes
  it in the same commit.
- **The start** (screens.md, "Redraws"): `driveNoteAccount` runs from the
  start's list (2.9.046).

## How it works now

### The library on Drive

- **A folder, "37 Player – <name>",** made by 37 Player in the account's
  My Drive (`driveCreateLibrary`), with four subfolders: `state`, `audio`,
  `artwork`, `peaks`, and a `logs` folder made the first time a device
  sends its logs. The folder's `appProperties` say it's a library (`p37`
  "library", its name `nm`) and name the subfolders' IDs (`st`, `au`,
  `ar`, `pk`, `lg`), so opening it is one request (`driveLibrary`; cached
  in `driveFolders`). While it's being made it says `p37` "creating", so a
  half-made one isn't offered to join. The folder itself can be moved or
  renamed in Drive; what's inside it can't.
- **The versions:** `state/000123.json.gz`, the library document at each
  version, gzipped (`driveGz`; `driveGunzip` reads it, with its own inflate
  where the browser has no DecompressionStream: `gunzipBytes`,
  `inflateRawBytes`, for WebKit before Safari 16.4). Beside each, what it
  changed (`000123.changes.json`), and on the file itself who saved it and
  a summary (`appProperties` `by` and `w`, at most 124 bytes each with the
  key: `driveHistoryProps` shortens the names, then drops them).
  [1.x · 1.4.084; 2.5 · 2.5.015; 2.0-2.4 · 2.2.000]
- **Recordings, artwork and waveforms** are named as on the droplet
  (`<id>.<rev>`). Names are looked up once and remembered (`driveFindFile`,
  `driveNames`, filled by each `list`); of two files with one name, the
  earliest counts (`driveEarliest`). A stand-in waveform is found by its
  size (3601 bytes) and then read. Each waveform is a file of its own, so
  a request for many asks Drive for 6 at once (`GDRIVE_PEAKS_AT_ONCE`):
  one after another, 60 took 24.3 s in Safari. [2.8 · 2.8.024]
- **No "latest" file, on purpose:** the version is the highest-numbered
  file in `state` as Drive lists it (`driveLatest`). Drive can't make two
  writes one, so the listing is the truth. [2.5 · 2.5.043]
- **37 Player sees only what it made** (`drive.file`, `GDRIVE_SCOPE`):
  nothing else in that Drive. The libraries offered to join are the
  folders it made in this account (`driveFindLibraries`).

### Saving a version without a lock

Drive v3 has no conditional write, so "save only if still at version N"
(sync.php's lock) is done by adding and looking (`driveFetch`, state
POST): if the newest listed isn't N, 409 at once; otherwise add the file
for N+1 (or `?next=`, 2.8.008's put-up, if higher), then list that number
(`driveVersionFile`). Another file of that number listed and earlier than
this one: this device deletes its own and answers 409, and the sync
merges and tries again, as after sync.php's 409. Since 2.8.007 a save is
also refused when another file of that number is listed but its own
isn't. A version this device saved keeps its file's ID in the base (`own`,
`sharedBaseOwn`) until it's settled (below). [1.x · 1.4.009; 2.8 · 2.8.007]

### The other requests

- **Not modified:** a sync that finds the newest listed is the version it
  already has answers 304 from the listing alone; nothing is downloaded.
  [2.5 · 2.5.043]
- **History, changes, an earlier version:** listed from `state`, the
  earliest file of each number counting; each `.changes.json` is fetched
  once by each device, which keeps its own index (history-and-undo.md).
- **Sending a file** (`driveUpload`): up to 5 MB in one request
  (`GDRIVE_SIMPLE_MAX`, multipart); bigger ones resumable, in 16 MB pieces
  (`GDRIVE_CHUNK`), each piece read from the disk as it goes. A piece that
  fails asks the session where it got to and carries on from there. Drive
  makes the file only when the last piece arrives, so a dropped send leaves
  nothing (an unfinished session expires after a week). A file already
  listed by name isn't sent again; a waveform may be replaced in place.
  Three files at once (`SHARED_UPLOADS_AT_ONCE`): one at a time managed
  about 11 a minute, since Drive is slow to make each new file. The status
  bar shows how much of a big file has gone (`onProgress`).
  [1.x · 1.4.013; 2.0-2.4 · 2.2.010, 2.2.009 "From the Mac mini, 11 Nov"]
- **Receiving** goes in 16 MB pieces, as from the droplet: `driveFetch`
  passes the Range on to Google (`sharedReceive`, `sharedFetchFileOnce`).
  [1.x · 1.4.060]
- **Time limits:** every Drive request and the token request go through
  `fetchWithLimits` (30 s to an answer for small ones, `NET_SMALL_MS`; a
  body given up after 60 s with nothing more, `NET_QUIET_MS`).
  [2.6-2.7 · 2.7.009]

### Signing in (token.php)

- **Why a server at all:** a page alone gets only an hour's access, and
  renewing it silently is unreliable on Safari, so an iPad would keep
  asking. token.php on the droplet holds the OAuth client secret and makes
  the two exchanges that need it: a sign-in's code for a lasting refresh
  token, and a refresh token for an hour's access. It stores nothing and
  logs nothing. The refresh token is kept on the device, in the library's
  own settings (`cfg.refreshToken`); access tokens only in memory, one per
  library folder (`driveTokens`). Library data goes straight between the
  device and Google. [1.x · 20 Oct, "Other storage"; 1.x · 1.4.009]
- **A redirect, not a popup** (popups fail in an iPad's Home Screen app):
  `driveBeginSignIn` → `token.php?op=start` (with `return`, a nonce kept in
  sessionStorage, `hint`) → Google (`access_type` offline, `prompt`
  consent, so a refresh token every time) → token.php → back to the page
  with the result after `#p37auth=`, which `driveTakeSignInResult` takes
  out of the address at once and matches against the nonce;
  `driveHandleSignIn` carries on with what was being done (`intent`: join,
  sign in again). `driveAvailable` asks `token.php?op=status` first, and
  `driveStartFrom` says why not where it can't (`driveOnlyWebsite` for a
  copy opened as a file, `driveNotAvailable`).
- **Leaving the page stops playing,** so a sign-in while something plays
  asks first: **Stop and sign in** / Cancel. [1.x · 1.4.094]
- **In the desktop app** Google refuses its own web view, so the shell
  opens token.php's start in the person's browser, with `return` a
  one-time address it listens on (`http://127.0.0.1:<port>/p37auth`, RFC
  8252's loopback), and hands back what follows the `#`. Nothing leaves
  the page, so playing goes on. token.php accepts that address (exactly
  that path, on 127.0.0.1) and the app's origins whatever its config says;
  Google's redirect is still token.php, so nothing changed in Google
  Cloud. The app uses 37player.com's token.php (`GDRIVE_TOKEN_URL`). Only
  with bridge 2 (`driveCanSignInHere`; `driveNotInDesktop` on a 1.4
  shell). [1.x · 1.4.200]
- **Which token.php:** the site's own (test.37player.com signs in through
  its copy; each site's token.php is a redirect URI of the one Google
  client). At an old address, the new one's; from a downloaded copy or the
  desktop app, 37player.com's. [1.x · 1.4.010, "The move"]
- **A refresh refused** (access removed in the Google account, or six
  months unused): `driveNeedsSignIn` (not for a peek at another
  library, `cfg.peek`: sync.md); the top bar says **Sign in to
  Google**, which opens Settings → Shared library and **Sign in to Google
  again**. A 401 from Drive is retried once with a new access token first.
  token.php unreachable: the sync fails ("token.php unreachable") and is
  tried again at the next; nothing is changed.

### One Google account per library

- **The Simple Google Drive setup** (kr37's name): every device of a
  library signs in with the same account; for a Center, one made for it
  (`sound@…`, `driveOneAccountTip`). A token belongs to the account chosen
  at sign-in, not the browser's default account.
- **A library remembers its account** (`cfg.account`, from
  `driveAccountEmail`: Drive's `about`, which `drive.file` may ask;
  libraries joined before 1.4.124 learn it once a start, from the
  start's list, `driveNoteAccount`). Signing in again passes it as `hint` (Google's
  `login_hint`), so it's offered first; if another account comes back,
  nothing is kept and "A different Google account" names both
  (`driveSameAccount`: unknown on either side counts as the same). The
  chooser says "Signed in as …", Settings "Stored in the Google Drive of
  …". [1.x · 1.4.009, "Which account (1.4.124)"]
- **That account's storage** holds the whole library, shared with its
  Gmail and Photos (15 GB free). Help 125 suggests a new account just for
  37 Player when the Drive is already full of email and photos.

### Joining and making one

- **Where the shared library is kept** (the join dialog, New library's
  Join, the first run): Google Drive → **Use Google Drive…** → sign in →
  the chooser (`openDriveChooser`): this Drive's libraries, or **Make a new
  library on Google Drive** with a name; the device's name; then the
  question with the sizes (Next until Do it now, as for the droplet). The
  config is `cfg.kind` "gdrive", `cfg.folderId`, and `cfg.code`
  "gdrive <folderId>" so code that wants a code still works.
  [1.x · 1.4.027, 1.4.071]
- **A new library backed out of** at the last question, or failing before
  anything is saved in it, goes to the Drive's trash
  (`driveRemoveIfUnused`, only when its four folders are empty); the last
  question says so (`driveMadeSizeHint`). [1.x · 1.4.134]
- **Carried along:** a Safari tab's Drive library into its Home Screen
  app (`sk` g, `sf` its folder; never a sign-in or the account, which
  would sit in the icon's address), where the chooser opens on that folder
  (`intent.folder`); automatic restore brings a Drive library back after
  a new sign-in with its account as the hint ("sign in to Google again to
  bring it back"). [2.5 · 2.5.051; 1.x · 1.4.093]

### A full Drive, and Free up space

- **Full:** Google answers 403 `storageQuotaExceeded`; `driveError` marks
  it `driveFull`, so it isn't taken for this device being full
  (`isQuotaError` says no). Nothing is written, so no half-written
  version. The status says "The Google Drive of <account> is full…"
  (`sharedFailDriveFull`), the background log "(Google Drive is full)", and
  sending waits half an hour between tries (`sharedDriveFullAt`,
  `DRIVE_FULL_RETRY_MS`), or until Sync now. Sync rounds go on: a small
  save can still get through on a full Drive (Google's refusal isn't
  all-or-nothing), but nothing makes sure it does. Files put in Drive's
  trash by hand still count until it's emptied. [1.x · 1.4.140]
- **How full:** Settings → Shared library, under the library's line:
  "Google Drive: X of Y used (N%)" (`driveSpace`, `fillDriveSpace`,
  `about.storageQuota`); from 90%, in red with a link to Google's storage
  page.
- **Free up space…** beside it (`openDriveTidy`, `driveTidyPlan`; not on a
  device that only receives): keep what History needs for 1, 7 (the
  default) or 30 days, or **Current version only**. It deletes for good
  (not to Drive's trash, so the space comes back at once) versions made
  before then, the newest always kept, with their `.changes.json`; and
  recordings, artwork and waveforms no kept version names, made before
  then. It reads every kept version to know what's named, says what it
  frees before anything goes, deletes four at a time under the sync lock,
  logs its start and end, and asks before the window is closed meanwhile
  (`tidyRunning`). A device missing a file it needs sends it again.
  Every file an offering lists stays, by its Drive ID (below), its
  `loose` too; if the offerings can't be read, nothing is planned.
  [1.x · 1.4.140 "The tidy-up (part 1) for Drive: 1.4.141"; 2.11.037]
- **A short list is never tidied from:** if the newest version Drive lists
  is older than this device's base, nothing is deleted (`tidyListShort`).
  [2.8 · 2.8.006]

### Offerings

Part of a library under a link, for other people to copy (TODO.md #15,
steps 1 and 2; the whole picture and kr37's words: desktop/PLAN-sharing.md).
[2.11 · 2.11.037; 2.12 · 2.12.006]

- **What one is:** one playlist, or one folder with all under it, as it
  was when published. Nothing is sent to make one: its recordings are in
  the library's folder already. It carries its recordings always, and is
  static: nothing follows the library afterwards until its next edition
  is published, under the same link (below).
- **Made from Export's third choice,** "A link (an offering)"
  (`openExportDialog` → `offeringMake`), where the library is on Drive and
  the device sends changes (`offeringCantWhy` says why not, on a line of
  its own under the dimmed row, at full strength: 2.11.039, kr37 met the
  grey choice twice without seeing why).
  Before a person's first, once on a device (`OFFERING_SAID_KEY`), kr37's
  sentence: "Anyone who has the link can copy these recordings. Offer only
  what is yours to offer." Drive is listed first (`list`): a track whose
  recording isn't there yet can't be offered, and nothing is made.
- **Its own file,** `Offerings/<id>.json`, in an Offerings folder the
  library's folder names (`appProperties` `of`, as `lg` names logs;
  `driveOfferingsFolder`), made the first time. `offeringBuild` writes
  it: `p37` "offering", `format` (`OFFERING_FORMAT`, 1), `id`, `name`,
  `from` (the library's name), `edition` (1), `published`, `covers`
  (`kind`, the node's `id`, `playlists`, `tracks`, `bytes`), `tree` (the
  playlist or folder as it is, in a list of one), `tracks` (as the shared
  library's document has them, `syncTrackForDoc`, without `audioFrom`),
  and `files`: for `audio`, `artwork` and `peaks`, each file's name
  (`<id>.<rev>`) with its Drive ID and size. Since 2.12.006 also
  `expires` (a time, or none) and, only while an edition is unfinished,
  `loose` (below). `format` stays 1: takers before 2.12.006 read it as
  before, and a raised number would have told them to update for
  every offering. The key is told neither a
  file's folder nor `appProperties`, and Safari can't read
  `Content-Range` from Google, so a taker has only this file to go by.
- **Opened one file at a time, six at once** (`offeringShareFiles`,
  `offeringShareFile`, `OFFERING_AT_ONCE`): `permissions.create`
  `{type: anyone, role: reader}` on each file it lists, then on its own
  file last (`offeringOpenAll`), so the link works only once all it lists
  can be read. Never a folder. The status bar counts them, with Stop.
  Google's "slow down" (`driveError`'s `slowDown`: 429, or a rate reason)
  is waited out four times, 1, 2, 4 and 8 s.
- **How far it got** is on its file (`appProperties` `st`: "making",
  "open", "ending", "ended"; `offeringSetState`). One interrupted (the
  window closed, the connection lost, Stop) stays "making": the list
  shows it unfinished, with Finish (`offeringFinish`) and Remove. A press
  is answered once (`offeringEntering`, set before the first wait).
- **Every file looked at after opening** (`offeringOpenSurely`,
  `offeringClosedIds`: each file's own permissions, a few at a time): any
  Drive doesn't say "anyone" of is opened again, up to three rounds a few
  seconds apart, and still closed is an error, so an offering is never
  called ready with files a taker can't read. Why: under a folder shared
  by link, Drive answers "done" and gives the file nothing of its own, so
  restricting the folder later closes the offering's files (2.12.003,
  report 2026-12-21-142807-fd2fcb). Settings looks at each open offering
  the same way at most every ten minutes (`offeringLookClosed`); its row
  then says how many aren't shared any more, with "Open them again"
  (`offeringReopen`). The offering's own file is among those looked at
  and opened again (2.12.004: closed, its link said "no longer there"),
  and Turn off opens it once it says ended, so its link says so.
- **The link** is `<the site>/offering#g.<its file's ID>` (`offeringLink`,
  `OFFERING_LINK_BASE`: the page's own site over https, else
  37player.com). After `#`, so no server sees which; `g.` says Google
  Drive, leaving room for the droplet's. Shown with Copy
  (`offeringShowLink`), and Copy a message to send: the link with how to
  open it, the steps for an iPhone or iPad's Home Screen app included
  (2.12.005: kr37 wrote them by hand for the first taker who wasn't
  him); a line says a copy can also be given as a file.
- **The list:** Settings → Shared library → Offerings, on every device of
  the library (`fillDriveOfferings`, `drawOfferings`; `driveOfferings`
  reads each offering's file once and again only when Drive says it
  changed, `driveOfferingDocs`; read at most every half minute, or after a
  change made here, `offeringsChanged`). Publish edition N (below), Copy
  link, Link with instructions (that message; 2.12.012); Turn off, which
  asks once. A row says when it expires, and, in
  amber, "Changed since edition N." Its buttons stand one above another
  where there's no room (a phone).
- **The next edition** (`offeringPublish`, 2.12.006; the plan's "Publish
  the next edition"): the playlist or folder as it is now, under the
  offering's own file, so the link and its ID stay; `edition` one more,
  `published` now. It asks first (`askRadio`): changed or not since
  edition N, that whoever opens the link from now on gets the new one
  and what was copied stays, and the expiry, "As now" first (the date it
  has). From the row's **Publish edition N** (the main button once it
  has changed), or from Export choosing an open offering's playlist or
  folder again, which asks first whether to publish its next edition
  (chosen to begin with) or make a new offering with a link of its own.
  The link gives the edition before until the new one's files can all be
  read: its file first names the files new to the edition (`loose`),
  then they're opened, then every file the edition lists (and its own)
  is looked at as in the making (`offeringOpenSurely`), then its file is
  rewritten as the new edition and its appProperties set, then the files
  only earlier editions listed are closed unless another open or
  unfinished offering lists them (`offeringKeptBy`). A stop or failure
  before the rewrite leaves the edition before, saying so; files its
  file still names as `loose` give the row "An edition wasn't finished",
  with Finish (`offeringCloseLoose`). Not where the playlist or folder
  is no longer in the library: the row says so and has no Publish.
  Only from a device that sends changes. Published, its dialog says
  first that the link is the same and needn't be sent again (2.12.012).
- **Changed since** (`offeringChangedSince`, `offeringLook`): what a
  taker would be given now against the offering's file: each folder's
  and playlist's details and entries in order (`syncMeaningNode`, as
  History counts a change), a folder's own in their order, and each
  track's details as a person changes them (`syncMeaningTrack`: not the
  loudness, length or file details filled in by themselves). Worked out
  when the list is drawn, once for each library state (`lastLibraryHash`)
  and edition (`offeringChangedSeen`). The plan's "mark on a folder that
  has changed" is this line on the row, where the 20 Dec talk put it,
  not a mark in Edit Playlists.
- **Expiry** (2.12.006; kr37, 21 Dec 2026: none to begin with, and a
  week, a month, three months or a year, changeable at each new
  edition): under Export's choice when it's chosen ("Expiry", None
  chosen), and in the edition's question. Drive can't give "anyone with
  the link" an end (permissions expire only for people and groups), so
  the file says when (`expires`, `offeringExpiresFrom`) and so do its
  appProperties (`ex`). A taker's 37 Player takes an offering past its
  date as ended, "it ran out on …" (`offeringRanOut`, `offeringRead`),
  before any device has closed it; one before 2.12.006 doesn't, so the
  files are closed too: housekeeping's "offerings that ran out, closed"
  (`offeringCloseRanOut`), six-hourly by when this device last looked
  (`OFFERING_RAN_OUT_KEY`, per library; never looked, the first turn),
  heavy; on a device that sends changes it lists the Offerings folder once and reads no offering's file
  unless one is due, then ends each due one as Turn off does
  (`offeringEnd`, "ran", quiet: no toast, a failure only logged), its
  `ended` its expiry. Its row says "Ran out …", with Finish until its
  files are closed.
- **Turn off** (`offeringEnd`): its file first says it ended (`ended`,
  "ending"), then the files no other open or unfinished offering lists
  are closed (`permissions.delete` `anyoneWithLink`; one already closed
  or gone counts as closed), its `loose` too, then its file is rewritten
  to say only its name, edition, dates (its expiry among them) and that
  it ended ("ended"), and stays open to the link, so a taker is told the
  truth. Remove, for one never
  finished, closes the same way and deletes its file: nobody had a
  working link.
- **A folder shared by link in Drive** (`offeringFolderOpen`, 2.11.044):
  where the library's folder, or one above it, is "Anyone with the
  link" (a person set it in Drive; 37 Player never opens a folder),
  everything inside is open through it, and Google refuses to take
  "anyone" off a file that has it from above (403, "The authenticated
  user cannot delete the permission. If the permission is inherited …").
  So Turn off can't close the recordings there. Making an offering says
  so first, naming the folder and Drive's Share → General access →
  Restricted, with Offer anyway. Turn off says what is done (the link
  says ended) and what isn't, and the offering stays "ending", its row
  with Finish, which closes the files once the folder is restricted.
  kr37's "37 Player Libraries" folder was so from the 5 Dec test.
- **While one runs** closing the window asks first (`offeringRunning`).
  Nothing of it runs by itself, holds a lock or touches a player.

**Taking one** (2.11.038; the plan's "The taker", kr37, 20 Dec 2026):

- **Read with the API key, nobody signed in** (`OFFERING_KEY`, public by
  design, limited at Google to the Drive API and to 37player.com and
  test.37player.com; `offeringKeyFetch`: `key=` on the address,
  `fetchWithLimits`, logged without the address, since the offering's
  file ID is its link). A taker never sends anything.
- **In the apps the shell reads** (2.12.000, shell 2.12.0; kr37, 20 Dec
  2026: "Yes, I agree to do this with the app"). Google refuses the
  site's key from the apps' page, so there every read of an offering
  goes through one shell command, `p37_offering_read`, with a key of the
  apps' own (desktop-app.md, "Other things the shell does"): the
  offering's own file, a track's details and waveform, a file's details
  (`offeringShellFetch`, which hands the page an ordinary answer, so
  `offeringKeyFetch`, `offeringAskDetails` and `offeringRead` are the
  same code as in a browser), and the recordings, which the shell writes
  straight into the library's folder (below). The shell can read what a
  page can't, so Google's "automated queries" page is known for what it
  is at once (`held` in the answer; the page's header `p37-held`), with
  none of the browser's asking around. The page takes there only where
  the shell says `offering` in `p37_shell_info` (`offeringByShell`): an
  older shell, a build made without the key, and a copy opened as a
  file (`offeringCanTakeHere`) show the card saying it can't, with "Open
  in the browser" and Copy the link. The card's line there says "the
  library open here" (`offerHereLineApp`), not "this browser's library".
- **The link** opens the app's page: the server answers `/offering` with
  it (one rewrite line, GOOGLE-DRIVE-SETUP.md), or the page's own address
  carries `#offering=g.<…>`. It's read once, before anything else looks
  at the address (`OFFERING_AT_START`), the address becomes the app's own
  at once (so the service worker, the sign-in's way back and the rest see
  what they always have), and the link is kept for the tab
  (sessionStorage `OFFERING_START_KEY`, `offeringStartToken`) until its
  card is answered. At a first visit the welcome is answered as "Try it
  out" (`SETUP_HASH`), after the language.
- **The card** (`offeringOpen`, in its turn among the dialogs): the name,
  whose library, playlists, tracks, size, edition and date, and its
  expiry if it has one (one past it says it ran out and when); kr37's note,
  "Please buy your own copy of any recording here that is for sale.
  Stealing creates the karma for poverty.", with the
  offering's albums listed under it and a Copy of their own (2.12.002;
  the giver sees the same list in "The offering is ready"); **Import now**,
  with this browser's library named and its track count, so a person can
  see whether it's their real one (not offered where the library only
  receives updates; a library with a PIN asks for it, `withPin`; in the
  very library it was offered from, where what it covers and all its
  tracks are, the line says instead that using it only copies its
  playlists again: 2.11.039);
  in a browser, **Open in the 37 Player app** (below); **Copy the link**,
  with where to paste it (☰ → Import / Export → Open an offering). In
  Safari on an iPhone or iPad, not its Home Screen app, Copy the link
  comes first, as the main choice, with the Home Screen steps: that app
  keeps a library apart from Safari's and no link opens it; "Import
  now" follows (2.12.005; kr37, 21 Dec 2026). Import /
  Export → **Open an offering** (`openOfferingPaste`,
  `offeringParseLink`) takes a pasted link to the same card, or a whole
  message with the link in it (`offeringFindLink`, 2.12.007: the first
  word that is an offering's link or the apps' address; a field that
  keeps the message's lines, so the link doesn't run into the next).
- **A link opens the app** (2.12.001, shell 2.12.1; kr37, 20 Dec 2026).
  - The app's own address is `player37://offering/g.<the file's ID>`
    (`offeringAppLink`, `OFFERING_APP_SCHEME`; `offeringParseLink` reads
    it too). "player37" because a scheme can't begin with a digit, and it
    is the apps' identifier; the ID is in the path, where its capitals
    are kept.
  - **"Open in the 37 Player app"** on a browser's card (and on the card
    of a copy opened as a file) is a link to that address, on every
    system, with a line saying what happens and that without the app
    nothing does. A page can't know whether the app is installed, so the
    button is always there and never the only way. It uses the app's own
    scheme on phones too: an iPhone doesn't hand an https link to an app
    when it is pressed on a page of that same site.
  - **On an iPhone, iPad and Android the offering's ordinary link opens
    the app** when pressed anywhere else (a message, a mail, another
    site), once the site serves the two files that say the app may
    (`.well-known/`, GOOGLE-DRIVE-SETUP.md section 6). Until then, and
    wherever the app isn't installed, it opens the website as before.
  - **In the app** the shell keeps a link until the page asks
    (`desktopLinksStart`, `desktopTakeLinks`: `p37_links_take`, and
    "p37-link-opened" when one comes while the app runs; the shell says
    `links`). The link is kept as a browser's is (`OFFERING_START_KEY`)
    until its card is answered, so it survives a library being switched,
    and its card comes in its turn among the dialogs (`offeringOpen`; one
    card for a link, however many times it is handed over).
  - **Which library:** the one the app has open, which the card names
    with its track count before anything is copied; to put it elsewhere,
    Close, switch library, and open the link again (Import / Export →
    Open an offering). No question about libraries is added, and the app
    never switches library by itself, which would stop what is playing.
  - **With the app already open** the link goes to the running app and
    its one window: nothing playing is touched, and no second window is
    made (two windows on one library is what one-window stands against).
- **What the link's file says** (`offeringRead`): no answer, a failure of
  Google's own or its "slow down" is "couldn't be read just now", with
  Try again, and says nothing final; only Google answering that the file
  isn't there, or the file saying `ended`, is an ending (kr37, 19 Dec).
  A read that fails with no answer the page could see (a browser says
  "Failed to fetch" alike for a network that didn't answer and for an
  answer without the headers that let a page read it) is asked about
  twice more, for the log alone, after the card has said so
  (`offeringWhyUnread`, 2.11.040): the file's details with the key, its
  contents once without reading the answer, and once not following
  where it's sent. The details answering (`offeringAskDetails`) while
  the contents don't is Google holding back this network's downloads:
  the card says so ("Try again in a while, or from another network"), in
  place of "check the connection" (2.11.043). **Open, and it bears on the whole design:** on 20 Dec
  2026, with three devices of one household each taking the same 130 MB
  offering within the hour, the key's read of a file's contents failed
  for minutes at a time on each in turn (reports
  2026-12-21-041308-562cde, -044315-a1aed3, -045833-cd1b5c); the last
  says Google answered the details (HTTP 200) and answered the contents
  with something a page may not read. Seen with curl from the Mac while it
  lasted: HTTP 403, Google's "may be sending automated queries" page, no CORS
  headers: it holds back downloads by nobody signed in, from one address
  (desktop/PLAN-sharing.md, "What trying it showed" and "Open").
- **Import now** (`offeringImport`; "Use it here" until 2.12.012) copies it into the open
  library, in one save:
  - what was offered goes into a top-level **Received** folder
    (`offeringReceivedFolder`: by that name in any of the nine languages),
    by its own name (a second of that name gets " (2)"), with IDs of its
    own for folders, playlists and entries: they're the taker's to edit;
  - a track already here by its ID is used; one here as the very same
    file under another ID too (the same name, album, artist and length,
    the same size, the same first and last 64 KB: `offeringSameFile`),
    and the received playlists point at it;
  - the others come in at once with their details and waveforms (read six
    at a time), and their recordings and artwork go on the library's
    list of what's still to come, the state record "offeringPending"
    (`offeringLoadPending`: `audio` and `art`, track ID → revision; the
    files' Drive IDs and sizes; which offering each is from);
  - it's shown (2.11.039; kr37's iPad had another library's header open
    on Playing, and nothing showed where it had gone): its folders open,
    the rail's open header (`railOpenLib`) the library it went into, and,
    unless something plays (`playingLately`: the list being followed
    stays), its first playlist the one in view. Nothing playing is
    touched.
- **The recordings arrive afterwards** (`offeringDownloadPending`), one at
  a time (a track's recording, then its artwork; the status bar counts
  tracks, as the toast did: 2.11.039), not while anything plays (the hold that sending and receiving
  keep), started by the import, the start's list and a line of
  `housekeeping` every 5 minutes while any are left. A pressed track is
  fetched first, by the shared library's own press code
  (`sharedTrackComing`, `sharedEnsureAudioWithin`, which ask
  `offeringMissing` first). Each file is received by the shared library's
  code, through `sharedFetch` with `OFFERING_CFG` (`offeringFetch`
  answers it from Google, adding the whole size from the offering's file;
  `offeringArrived`). Until one is here its rows say "on its way from an
  offering". **In the apps** (`sharedReceiveOnDisk`, where the library is
  the offering's and `offeringByShell`) no byte of a recording passes
  through the page: for each 16 MB piece the page asks
  `p37_offering_read` with the file's place in the library's folder and
  the size it must have by then (`at`), and the shell appends Google's
  answer to it; the size comes from the offering's list, a piece that
  can't be had leaves the part file for the next pass to carry on from,
  as with a shared library's. A recording that fails is passed by and the pass goes on;
  three in a row, a full device, or Google holding back the network's
  downloads (then the rows say so: `offeringHeldSince`, cleared when one
  arrives) stop it till the next start of it
  (2.11.041: the first of 45 failed once on a phone, and all 45 waited
  three minutes for `housekeeping`'s turn). The first such failure of a
  pass is asked about for the log (`offeringWhyUnread`).
- **A file "not there" while its offering is open** (`offeringNotThere`
  reads the offering's own file, and it is open): the file is a mistake
  of the giver's, which "Open them again" mends, so it isn't given up. It
  waits an hour (`offeringMissingNow`) and is asked for again, for a week
  (`OFFERING_MISSING_GIVE_UP`); three such in a pass stop the pass, since
  each asking counts toward Google's hold (2.12.003, report
  2026-12-21-142834-0d85e9: 37 of 45 were marked as never coming).
  Taking the same offering again asks again for any of its tracks marked
  as not coming (`offeringImport`, 2.12.004).
- **An offering that ends first** (`offeringNotThere`: a recording
  answered "not there", and the offering's own file says ended or is
  gone): what arrived stays, the rest is marked as not coming, the taker
  is told once, the rows and the press say so, and Library cleanup lists
  those tracks as missing audio.
- **In a shared library** the new tracks are named as this device's to
  send (`audioFrom`), aren't asked of the shared library or sent while
  still coming, and are sent on once here (sync.md). While one is still
  coming, a round that takes changes in counts it as the same recording
  (`sharedSameAudio` asks the offering's list), so it isn't listed to
  fetch from the shared library too (2.11.041, report
  2026-12-21-044315-a1aed3: each had been sent twice).
- **With 37 Player open in another tab** the link's tab stands aside and
  passes the link to the window that has the library, which shows the
  card (`oneWindowOfferPass`; libraries.md, "One window at a time").

**Following one** (2.12.008; the plan's step 2, part b; kr37, 21 Dec
2026: "This library is a read-only offering from elsewhere"):

- **The card's second way, "Follow it"** (`offeringOpen` →
  `followStart`), under "Import now" and the note: a new library named
  after the offering (`createLibrary` with `follow`). Its record `follow`
  is in its own storage (the link's token, name, whose library, edition,
  when published, expiry, since when, a `problem`); the active library's
  is `followInfo` (`followLoad`, before anything is drawn), and the
  device's list keeps the short of it on the entry (`follows`:
  `followNoteEntry`, `followOf`, `followFind`), so the rail and a card
  know without reading the library, and a record that never got written
  is made again from it. Then into it: `switchLibrary` asks first when
  something plays; declined, the library is there, empty, and fills when
  first opened. An offering followed here already: its card says so and
  opens that library. In a followed library "Import now" is off.
- **It fills at its first start** (`followFirstStart`, in place of the
  welcome, with nothing asked about backups; `followFill` → `offeringRead`,
  one read of the offering's file → `followApply`): its tree is the
  offering's, the giver's IDs and all (no Received folder: the library is
  the offering; a playlist offered alone is its one playlist), its tracks
  with their waveforms at once (`offeringFetchPeaks`) and their
  recordings after, the way an import's come (`offeringQueueTrack`, the
  list of what's still to come, `offeringDownloadPending`): by the key in
  a browser, by the shell's read in the apps, into this library's own
  folder, so the shell needed nothing new. An offering that can't be read
  then leaves the library empty, saying why in the card's words
  (`followProblemLine`) on the rail and in Settings, each with Try again;
  a start tries again while nothing of it is here.
- **Read-only, refused plainly** (`libraryCanBeEdited` says no;
  `readOnlyRefuses` at each door, shared since 2.12.013 with a library
  this device only receives; `followExplain` the dialog: kr37's
  sentence, which offering and edition, how to copy from it, and Copy to
  another library): Edit Playlists and Library don't open
  (`requestAppMode`; their tabs are dimmed) and what plays goes on; an
  import by any way, a restore and Replace file say the same. Import /
  Export keeps Export, Open an offering and Copy to another library, and
  those two offer the playlist looked at on Playing with its folders
  (`exportChoices`; in any library since 2.12.012). Settings has "The
  offering" where Shared library is (`renderFollowSection`: the sentence,
  the edition, since when, the link for passing on with Copy and Link
  with instructions (2.12.012; not once ended), and how to stop: remove
  the library) and leaves out History, Library cleanup, File conversion
  and Backups (`FOLLOW_NO_SECTIONS`). Nothing of it is converted
  (`convertTracks`, `runStandardizeStepHere`): its files stay the giver's,
  so an edition's revisions go on matching. It needs no backup
  (`libraryNeedsBackup`, `libraryProtected`), and Copy to another library
  doesn't list it as a place to copy into (`copyTargets`).
- **It says what it is:** the top bar's button reads "Read-only
  offering" (`updateBackupIndicator`; a press opens the dialog), its
  header on the rail has a mark and, open, a line under it ("A read-only
  offering from “…”. Edition N, date."; `railFollowNotes`, `followLine`),
  and Settings → Library's "Syncing with".
- **From another library it is like any other:** on the rail, played
  from, brought from in Edit Playlists' column C; a copy is one-time. Its
  new edition is looked for there too (sync.md, "The peek"): "New" on its
  header opens it, and its look brings the edition in.

**Keeping up** (2.12.010; step 2, part c; kr37, 21 Dec 2026: "How about
6 hours"):

- **The look** (`followLook`): one read of the offering's own file
  (`offeringRead`), 3 s after a start of the followed library
  (`followLookInit`, as a shared library's first round), every 6 hours by
  housekeeping's line (heavy; its time is the record's `lookedAt`:
  `followLookedAt`), and from Settings → The offering's "Look for a new
  edition now" (`followLookNow`). The same edition: nothing. One that
  Google answered without the file (its hold, an error) counts as a
  look: what's here stands, and Settings says why (`lookProblem`). One
  that got no answer at all (a tablet just woken, a phone's app behind
  its lock screen: found on the Pixel, 2.12.011) isn't a read: the next
  is 4 minutes on, then 8, 16… up to the 6 hours.
- **Never while anything plays** (`playingHere`): then nothing is read
  and the look is owed (`followLookOwed`), as is an edition found while
  playing began; housekeeping's line makes it at its first turn after.
- **An edition comes in as a shared library's changes do**
  (`followApply`; `sharedApplyDoc` is the model): the tree is the
  edition's; a track whose recording is the same keeps its waveform and
  isn't fetched again; a new one comes as at the first fill; a changed
  recording is listed to fetch with `has`, so what's here plays until it
  lands (`offeringMissing`, `offeringArrived`); what the edition no
  longer has leaves the device at once, files and all (nothing here to
  Undo); what was loaded stays loaded if the edition has it. A toast and
  the background log say what came.
- **Ended** (`followEnded`, `followEndedLine`, `followNoteEnded`): what's
  here stays and plays, and it says so on the rail (under its line, and
  under its header from another library: the entry's `follows.ended`),
  the top bar ("Offering ended"), the dialog, Settings and one toast.
  Turned off (the file says so): kr37's words, "Access to this library
  has been terminated by the offerer. No more updates will arrive.",
  then "What is here stays." Ran out: "This offering ran out on …",
  known from its date before any look; one look when the date passes
  settles it. Both are final: looked at again only when next opened. No
  longer there: "This offering has ended. What's here stays; no more
  updates will come.", and still looked for every 6 hours, since a file
  can come back; then it is no longer ended and its downloads go on.
  What hadn't arrived is marked as not coming (`followEndPending`), and
  a press says so (`showAudioMissing`).

### What can go wrong, and what happens

Gone through on 29–30 Nov 2026 after the droplet's loss (report
2026-11-29-211719-bc7517), since Drive matters as much (desktop/
PLAN-protections.md, step 5). The difference from the droplet: no server
of 37 Player's and no "latest" file, so most of what can go wrong is
Drive's list being short or behind. [as-of, "Google Drive: what can go
wrong"; 2.8 · 2.8.006]

- **Drive's list comes back empty or short** (a hiccup, files put in
  Drive's trash, the library's folder trashed, a list made before the
  newest file shows in it). The page never merges a library that went
  back (`sharedGetState`, as for the droplet): nothing synced, nothing
  changed here, tried at the next sync; the message says to look in
  Drive's trash (`sharedFailWentBackDrive`). A trashed folder: the sync
  log says "not a 37 Player library (or in the trash)" (`driveLibrary`;
  what Settings says, below). Restoring from Drive's trash (30 days) puts
  it right.
- **A library that really went back** (files deleted for good from the
  trash): every device that had a later version stays stopped; it asks,
  and can put its own library up as the newest version, numbered after
  the one it had (`sharedPutUp`, sync.md). For Drive the dialog says to
  restore from Drive's trash first if that's where they are.
  [2.8 · 2.8.008]
- **Two devices saving one version while the list is behind:** neither
  sees the other's file, both think they saved it, and the earliest
  counts; the other device's base then names a document that isn't the
  shared one, and its next merge would take its own changes for removed
  elsewhere. Each sync first asks which file counts for this device's
  base (`sharedDriveSettleBase`, "stateid"), while a small record beside
  the base says it's this device's own save still to settle
  (`SHARED_BASE_MARK_KEY`, written and removed by `sharedSaveBase`;
  2.9.009: before, every round read the whole base to see). The base
  itself is looked at once a session, for a base marked without its
  record: by a page before 2.9.009, or because the two are saved one
  after the other and the second didn't happen (37 Player stopped between
  them, a full device). Kept for that, not to be taken out later (kr37,
  7 Dec 2026). The same
  file, a minute (`DRIVE_BASE_SETTLE_MS`) after the save: settled, no
  more asking.
  Another: the base goes back to the version before, which both saves came
  from, so the merge keeps both devices' changes; if that version is no
  longer kept, or the device holds part (its base is its part), no base:
  merged as when joining, which takes nothing away. [2.8 · 2.8.007]
- **Joining while Drive lists no versions** (no base yet, so the
  went-back check can't help): a device would take an existing library
  for a new one and send its own up as version 1 beside the real ones. With
  no base and no versions, `sharedDriveEmptyCheck` asks whether the audio
  or artwork folder has anything (`driveHasFiles`); a new library has
  neither and goes ahead. One that has is asked again, three times in all,
  3 s apart (`DRIVE_EMPTY_LOOKS`, `DRIVE_EMPTY_WAIT_MS`); still none:
  nothing synced, and the status says why (`sharedFailDriveNoVersions`).
  [2.8 · 2.8.009]
- **Free up space with a short list:** deletes nothing (above).
- **A file sent only in part:** nothing is made. If the answer is lost
  after a version's file was made, the save counts as failed, and the next
  sync finds that version, its own, as the newest and goes on. A recording
  missing from the list is sent again; one listed by name isn't, so a
  short list costs at most a second copy (the earliest counts).
- **Drive full:** above. **Access removed or six months unused:** sign in
  again, nothing changed meanwhile. **Signed in as another account:**
  refused.
- **The library's folder deleted while joined** (trashed, deleted for
  good, or no longer shared with the account): `driveLibrary` marks it
  (`driveLibraryGone`; Drive answers a deleted or unshared folder with
  404), and `sharedRejectedText` says the folder is no longer on Drive, to
  restore it from Drive's trash or Leave (`driveLibraryGone`'s words). A
  real sign-out (`driveNeedsSignIn`) still says sign in again. The page knows the folder for the
  session, so a list that went back on Drive first looks at the folder
  again (`sharedGetState`): a folder trashed while the page was open says
  it's gone, not "gone back" (2.9.069). [1.x · 1.4.148; 2.9 · 2.9.068]

## Decisions, and why

- **Drive alongside the droplet, not instead of it** (Oct 2026): Drive as
  the *only* storage was tried and dropped (Google Cloud setup, sign-in
  tied to one site, uncertain sharing across accounts). It came back as
  one storage among several, chosen per library, with a small adapter and
  the merge engine unchanged. Centers on the droplet, individuals on their
  own Google Drive. [NOTES.md, "Tried and abandoned"; 1.x · 20 Oct,
  "Other storage"; 1.x · "Hosting"]
- **`drive.file` only** (20 Oct 2026): a non-sensitive scope, so no
  security review. The full `drive` scope is restricted (a paid yearly
  assessment): not worth it. [1.x · 20 Oct, "Other storage"]
- **token.php for the refresh token** (20 Oct 2026): one Google Cloud
  project for everyone, published out of Testing (in Testing, sign-ins
  expire after 7 days); the secret alone opens nobody's Drive.
  [1.x · 20 Oct; GOOGLE-DRIVE-SETUP.md]
- **Add the next number, then look** (20 Oct 2026): works on any service,
  Drive included, which has no ETag for a conditional write. The earliest
  file wins a tie. [1.x · 20 Oct; 1.x · 1.4.009]
- **One account per library** (29–30 Oct 2026): sharing one library
  across several people's own accounts was tested with Google's Picker
  (a test page, `gdrive-picker-test.html`, since removed; in git history):
  picking a folder grants that folder only, never files others put in it,
  not even the folder and files another account made through 37 Player
  (`drive.file` grants are per user). A shared library's files arrive all
  the time, so picking each is no answer; and the Picker stayed blank in
  Firefox until tracking protection was turned off (third-party cookies).
  So a Drive library is one account on every device; people wanting their
  own accounts use the droplet (join codes), or later another service.
  [1.x · 20 Oct, "Google Drive with several accounts"]
- **Sign-in while playing asks first** (1.4.094): a new tab was the other
  idea, but the sign-in comes back into whichever page started it, and a
  second 37 Player window on one library is what the rest of the app
  avoids. [1.x · 1.4.094]
- **A cancelled new library goes to the trash** (kr37, 7 Nov 2026: the
  cleanest, in case another shared library is chosen later; 2.0.001 had
  kept it). The last question says it was set up, for someone on mobile
  data. [1.x · 1.4.134]
- **Free up space deletes for good, and needs no grace period** (kr37,
  31 Oct 2026): a device saves the version first and records it as agreed
  only once the save went through, and sends only files that version
  names; the newest is always kept. So a file on its way is never deleted.
  1.4.142–145 kept the last hour's files on the wrong idea that it might
  be. "Current version only" (kr37: "start fresh right now") gives up
  History. [1.x · 1.4.140]
- **Full, not "this device is full"** (30 Oct 2026, kr37's Drive): Settings
  said "This device is full" on the T470 and the iPad said "Couldn't reach
  the shared library". Sending waits half an hour instead of starting all
  136 files every 3 minutes. [1.x · 1.4.140]
- **Whatever is learned about the droplet applies to Drive** (kr37,
  29 Nov 2026: "Whatever we're learning about the droplet shares, we
  should look and see to what extent it applies to Google Drive").
  [2.8 · 29 Nov; desktop/PLAN-protections.md]
- **Two saves of one version: settle the base** (kr37, 30 Nov 2026).
  Rare (two saves within the seconds Drive takes to list a new file).
  [2.8 · 2.8.007]
- **Joining with an empty list: ask whether it has files** (kr37, 30 Nov
  2026). To the device the two looked the same, and that was the trouble.
  [2.8 · 2.8.009]
- **Big files never whole in the page** (11 Nov 2026, kr37's Mac mini
  froze at 5.48 GB sending a 2.7 GB WAV to Drive): `sharedFetch` had made
  a real Blob before Drive's own piece-by-piece upload began. Now the body
  stays a `DiskBlob` to `driveUpload`, and `driveCall` makes each piece
  real. That WAV then went up in 20 to 25 minutes, the page at 67.8 MB.
  [2.0-2.4 · 2.2.010, 2.2.009]
- **Gzip read by hand where the browser can't** (8 Nov 2026, the Mac
  mini's macOS 12 WebKit): joining an existing Drive library went quietly
  back to the Shared library page, because other devices' state files are
  gzipped. [2.0-2.4 · 2.2.000, "Fixed (2.2.003)"]

### Other storage looked at

- **pCloud** (kr37 and friends use it; kr37 wanted his personal library
  there): approved 1 Nov 2026; `pcloud-test.html` showed the API works
  from a page, uploads work, and two saves of one version work by
  `renameifexists`; but **it can't serve files back to a web page**
  (`getfilelink`: "Invalid link referer", referrer restricted to
  pcloud.com, and links tied to the asking IP). Possible only from the
  desktop app's shell. kr37: "not worth much", the desktop app only if
  ever. [1.x · 1 Nov, "pCloud"; 1.x · 20 Oct]
- **Dropbox:** browser apps get refresh tokens (PKCE), so no server; 2 GB
  free; App folder access; register in minutes, development mode to 500
  accounts but two weeks for production once 50 link. Not started.
  [1.x · 20 Oct, "Other providers' approvals"]
- **iCloud (CloudKit): put aside** (12 Nov 2026): records save, but no
  file upload from a web page gets through (Apple's upload server gives no
  CORS headers). Look again only if Apple fixes it (`tests/cloudkit/`
  shows it). **MEGA: dropped** (kr37, same day): hardly anyone has an
  account, and a second Google account gives 15 GB free with Drive's safer
  sign-in; MEGA would mean a password typed into 37 Player and a session
  that unlocks the whole account. [2.0-2.4 · 12 Nov;
  desktop/RESEARCH-icloud-mega.md]
- **OneDrive and SharePoint: dropped** (kr37, 29 Oct 2026): Microsoft's
  publisher verification needs a verified business partner account, and
  Center tenants would need admin consent anyway.
- **AWS S3:** no approval needed, and conditional writes make the save
  clean, but a Center would need someone technical (a bucket, CORS,
  limited credentials). Later, if asked. [1.x · 20 Oct]
- A new service would be an adapter like `driveFetch` answering the same
  requests, added to `SHARED_WHERE_KINDS`.

## Agreed, not built

- **Offerings, the later steps** (desktop/PLAN-sharing.md): the
  droplet's, the picker.
- **The daily Drive tidy, a Drive space overview** (talked through
  31 Oct 2026; the whole plan, with Mirror and housekeeping, is in
  sync.md). The tidy keeps what an offering lists, as Free up space
  does. Housekeeping's **Drive tidy**,
  daily, by one device that sends changes, marked by a tag on the
  library's folder, this device's other two-way Drive libraries included.
  **The space overview** (Settings → Library → All libraries, with more
  than one Drive library): each one's space, Free up space and Delete from
  Drive; "Google Drive is full" points there; deleting a device's last
  copy of a Drive library offers to delete it from Drive too.
  [1.x · 31 Oct, "Planned (talked through 31 Oct 2026…"; 2.9 · 5 Dec,
  "Sharing by link: the API key"; 2.11 · 19 Dec, "Sharing by link: three
  things tried…"]
- **A full Drive keeps small changes flowing** when only big files can't
  go (the plan's part 3, after the tidy and the space line).
  [1.x · 30 Oct; 1.x · 1.4.140]
- **Shared Library Management inside 37 Player** (kr37, 7 Nov 2026): what
  `sync.php list` and `cleanup` show and do, for Drive too. [2.0-2.4 · 7 Nov]
- **Droplet shares behind a switch in All settings,** Google Drive the one
  offered (desktop/PLAN-protections.md, "Later").
- **The first run's "Keeping it safe" step** (kr37, 26 Nov 2026): "Do you
  use Google Drive?" hides 37player.com's shared libraries behind Yes, and
  "No" has no way back; the choices named for what they are, and a Back.
  [2.6-2.7 · 26 Nov; backups.md]
- Things to try or decide (a sign-in trouble on an iPhone, the deleted
  folder's message) are in TODO.md.

## Tests

Run the ones for what you changed (tests/README.md).

- **drive** (against a fake Google, tests/fake-google.js, and the real
  token.php under `php -S`): token.php's return addresses, the desktop
  app's included; signing in and making a library; backing out of a new
  one; a second device joining in a WebKit without (De)CompressionStream;
  changes both ways; two saves at once and a true tie; an access token
  expiring; a revoked sign-in and signing in again; another account
  refused; an old library learning its account; New library → Google
  Drive; a full Drive; what each version changed; Free up space and
  Current version only; the newest version in the trash (2.8.006); two
  saves while the list is behind (2.8.007); versions deleted for good and
  put up (2.8.008); joining while no versions are listed (2.8.009).
- **offering** (the same fake Google, which shares a file by link and
  answers the key's reads): making one (Export's third choice, from
  Playing too, the Offerings folder and file, only its files opened, "slow down" waited
  out, one interrupted, the list on two devices, Free up space, Turn
  off); taking one (the link's page, the card, Import now with
  waveforms at once and recordings after by the key, nothing fetched
  twice, a whole message pasted, Google not answering, a tab standing
  aside, into a shared library and on, an ended offering); an app taking
  it (the stand-in shell reading with its own key and writing to disk in
  pieces, "Open in the 37 Player app", links handed over by the shell);
  editions and expiry (2.12.006: "Changed since", Publish's question,
  edition 2 in the same file, edition 3 closing what only earlier ones
  listed, one failing part-way, one past its expiry closed by
  housekeeping's line). Each check's history entry lists it whole.
- **follow** (2.12.008; the same fake Google): the card's two ways;
  Follow making a library of its own with no welcome; the giver's tree
  and IDs, waveforms at once, recordings after, the offering's file read
  once; the rail's mark and line, the top bar; Edit Playlists, Library,
  an import and a conversion refused while it plays on; Import / Export
  and Settings as a followed library has them; a playlist copied out;
  from another library; Follow while something plays; a start whose
  queued track is still on its way (2.12.009); an offering that isn't
  there, with Try again; and the stand-in app shell writing every
  recording into the followed library's own folder.
- **keepup** (2.12.010; the same): a start's one read and housekeeping's
  line six hours on; a look Google refused, and one with no connection
  tried again; edition 2 arriving by Settings' button (a track and
  a playlist added, one renamed, nothing here fetched again); never
  while playing (not looked; found while its waveforms or its file were
  read; brought in at housekeeping's turn after; what was loaded still
  loaded); a track and what was loaded taken out; a recording replaced,
  the one here playing meanwhile; turned off, no longer there and there
  again, ran out: the words in each place, what stays, which are looked
  for again; the headers from another library.
- **bigfile:** the biggest read at once for a Drive send with 1 MB pieces
  is 1 MB.
- **netlimits:** `fetchWithLimits`, which `driveCall` and the token
  request go through.
- **moved:** the moved notice for a Drive library, and an old address's
  token.php rewritten to the new one.
- **carry:** a Safari tab's Drive library (its folder) carried into the
  Home Screen app's address.
- Google itself (the consent screen, real accounts, the Picker) only on a
  real sign-in; the fake answers as Google's documentation says.
