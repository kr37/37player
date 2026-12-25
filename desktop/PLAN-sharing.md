# Sharing: offerings, Follow and Share (TODO.md #15)

Agreed with kr37 on 19–20 Dec 2026 ("Library Sharing 1"). Step 1 is
built ("Library Sharing 2", 20 Dec): making an
offering in 2.11.037, taking one in 2.11.038. What the build settled is
at the end of step 1's section, and how it works is
docs/notes/google-drive.md, "Offerings". Step 2 was built in three
parts ("Library Sharing 4", 21 Dec): (a), the giver's editions and
expiry, in 2.12.006; (b), Follow as a read-only library of its own, in
2.12.008; (c), keeping up, in 2.12.010. Steps 3 to 5 are built
(2.12.015 to 2.12.017), and step 6 on the droplet (2.12.018, 2.12.021);
step 6 on Drive is not to be built (kr37, 23 Dec). All of it is in
`main` (#78 to #80).
This file is the plan as it stands; how it was reached, turn by turn
and in kr37's words, is in docs/history/2.11.md: "Ways of sharing: the
talk, in order" (19–20 Dec), "Sharing a library by its Drive link"
(19 Dec, what was asked) and "Sharing by link: three things tried on a
real account" (19 Dec). It replaces the parts of the 31 Oct plan
(docs/history/1.x.md, "Planned (talked through 31 Oct 2026…") that it
changes; what it doesn't mention there still stands.

## The picture

A giver makes one of two things, and each can be taken two ways (kr37:
"OK, I love your table"):

| The giver makes | Taken as | |
|---|---|---|
| **An offering:** part of a library, as it was when published, under a link | **imported:** a copy, no tie afterwards | Give |
| | **followed:** a read-only library that changes when the giver publishes again | Follow |
| **A shared library:** the whole of it, live | joined to read only (a code or link that can't save) | Follow, live |
| | joined to read and write | Share, as today |

Beside these, a copy can always be given as a file: a .37p from Export,
carried by anything, needing no shared library.

**Words.** The giver *offers*; the thing is an *offering* (kr37: "Yes
offering is good. We use that word for things other than pujas");
publishing again makes its next *edition* ("Publish a 4th edition"; in
the app's words "edition 4", which translates evenly). The taker
*imports* it or *follows* it. What's imported lands in a *Received*
folder, each import under the offering's name (not 31 Oct's "Borrowed").
"Shared library" keeps its meaning. *Follow* is the one word for keeping up
with what someone offers (kr37, 21 Dec: "'follow'"); "mirror", once
suggested for one's own shared library on Receive updates only, isn't
used: that keeps its own name.

**The rules that were decided:**

- **A two-way share is always a whole library.** kr37: "if you can edit,
  then you're giving your whole library to the share as LEFT JOIN.
  Otherwise it seems really complicated to track changes - what would be
  part of a partial share and what would fall outside." For two-way with
  part of a library: a small library made for sharing, filled from the
  main one (#14's copying).
- **An offering comes straight from the main library,** so there's no
  second copy to keep right (kr37: "Having two copies is definitely a
  hassle. These ritual playlists are finicky, and the teacher may later
  want a change, and you have to make sure you're updating the right
  one").
- **An offering is static, and published again under the same link.**
  Nothing follows the library by itself, and no device does anything
  after a sync. The giver chooses the moment, so a half-finished edit
  never reaches a room (kr37: "That's nice").
- **To begin with an offering is one playlist, or one folder with all
  under it,** picked from Export's list (`exportChoices`). Edit Playlists
  is its editor; no viewer or editor of its own. Later, a picker for
  playlists in different folders (step 5).
- **An offering always carries its recordings.** No sharing of playlists
  alone matched to what the taker has: kr37, "for the more intricate
  playlists, important tracks have been chopped up in various ways, and
  only a careful comparison of the audio to the written prayers can be
  sure." The taker's device skips only what it already holds exactly: the
  same track ID, or the very same file (same size, same first and last
  64 KB, as `sharedAdoptSameFiles` compares). The worst case is a
  needless download, never a wrong track.
- **Read-only is enforced where the records are,** not by the taker's
  choice: on Drive by Google (files shared "Anyone with the link:
  Viewer", read with the API key); on the droplet by sync.php serving an
  offering's files and nothing else.
- **Offerings come from people's own libraries, on Drive or the
  droplet;** 37 Player itself offers nothing (kr37: "I'm OK with
  individuals sharing, just not that it comes from 37 Player
  specifically"; "allow offerings from the droplet as well").
- **Cleanups keep what a current offering lists** (31 Oct): it goes on
  working after its playlists are deleted from the library.
- **A followed library comes up to date when it's the active one,** like
  any library; a peek marks the header of one that has something newer
  (step 3).
- **Expiry is the offerer's choice when making one,** a time or none
  (kr37): none to begin with (kr37, 21 Dec: "Yes"), or a week, a month,
  three months or a year, changeable at each new edition.
- **Dropped from 31 Oct:** an offering kept as a full .37p or .zip on
  Drive; a Borrow screen (with #14 a followed offering is a library on
  the rail, and an import is in the taker's own library); "a newer
  version means sharing again". kr37 wants dialogs to mention the other
  way: the offering dialog that a copy can be given as a file with
  Export, Export that a link can be offered.

## What was tried (kr37's own Drive, 19–20 Dec)

- 37 Player's `drive.file` sign-in can turn "Anyone with the link" on and
  off for a file it made: `permissions.create` `{type: anyone, role:
  reader}`, about 1 s; the permission's ID is always `anyoneWithLink`.
  The key then reads the file's details and contents at once. The file
  beside it stays closed. Turned off, closed at once.
- **One call each, six at a time: about 140 ms a file,** sharing or
  unsharing, with no "slow down" from Google in two runs of 100.
  **Google's batch address is no use** (1.2 s a file).
- A folder opens with one call, but takes 3–4 s to show and up to 5 s to
  close.
- The key isn't told a shared file's or folder's parent: a link to one
  thing doesn't lead to what's beside it.
- `appProperties` aren't visible to the key (5 Dec), so an offering's own
  file names everything it needs. Safari can't read `Content-Range` from
  Google's Range answers (5 Dec), so sizes come from the offering's file.
- **The key is refused from the Mac app's page** (`tauri://localhost`):
  HTTP 403 "Permission denied on the service", naming no referer, and
  Google's key restrictions are for http and https addresses. A page of
  37player.com framed inside the app's page can read with the key (tried,
  it worked), but that isn't the way chosen (below).
- The test page is `drive-share-test.html` on `driveshare`; it signs in
  through the site's token.php and can be run again.

## The order of building (kr37, 20 Dec: "That order seems good.")

Each step is released and tried before the next.

1. **An offering made and imported, on Drive.** In detail below.
2. **Editions and Follow.**
3. **The peek.** Built: 2.12.015.
4. **Offerings from the droplet's libraries.** Built: 2.12.016 (kr37 deploys sync.php).
5. **The picker,** for playlists in different folders. Built: 2.12.017.
6. **A whole library read-only,** with 31 Oct's joining fixes. Built on
   the droplet: 2.12.018, loosened in 2.12.021 (kr37 deploys sync.php);
   on Drive, not to be built (kr37, 23 Dec; below).

**The apps** come beside these, with a shell build: reading with the key
from the shell (built: 2.12.000, shell 2.12.0), and the app opening a
link itself (built: 2.12.001, shell 2.12.1). Making an offering works in the apps from step 1 (that's
the signed-in side).

## Step 1: an offering made and imported, on Drive

In a browser first. This alone replaces sending a .37p.

**The giver** (agreed, kr37, 20 Dec):

- Import / Export → Export: after the list of what to export, a third
  choice beside Native and Portable, "A link (an offering)". One playlist
  or one folder. The library must be a shared library on Drive, on a
  device that sends changes; tracks still being sent can't be offered
  yet.
- Before a person's first offering, once: "Anyone who has the link can
  copy these recordings. Offer only what is yours to offer." (kr37:
  "That sentence is fine.")
- 37 Player writes the offering's own file into an Offerings folder in
  the library's Drive folder: its name, its edition (1) and date, what it
  covers, the playlists and folders as they are, the tracks' details, and
  each recording, artwork and waveform file it uses with its size. Then
  it opens that file and each file it lists, one call each, six at a
  time, with a line of progress; then shows the link with Copy.
- **Settings → Shared library → Offerings,** on every device of the
  library: name, what it covers, edition and date, size; Copy link; Turn
  off (asks once), which closes the files no other offering lists and
  leaves the offering's own file in place saying it has ended and when
  (so a follower can be told so truthfully, step 2).
- Free up space, and anything else that removes files from the shared
  library, keeps what a current offering lists.

**The link** is `37player.com/offering#…` (kr37: "Yes,
37player.com/offering#"). What names the offering comes after `#`, so no
server sees or logs it; a messenger's preview therefore shows 37 Player's
own title. It needs one rewrite line in the site's Apache file (served as
the app's page), which kr37 adds when the step is tried: give him the
line. An address of its own is also what the phone apps can claim later.

**The taker** (agreed, kr37, 20 Dec: "Yes, that's great"). A tab can't
know whether the person has 37 Player somewhere else, and a startup
library of one track may be in it anyway (kr37), so the page doesn't
guess; like Zoom, it offers. A card with the offering (its name, whose
library, playlists, tracks, size) and the note, then:

- **Use it here** ("Import now" since 2.12.012), saying plainly what this browser holds
  ("this browser's library: 'X', 1 track") so a person can see whether
  it's their real one. It imports into Received, under the offering's
  name, and plays from there, tracks fetched as they're pressed; not a
  second player that streams. Tracks already here, by ID or the very same
  file, aren't fetched.
- **Copy the link,** with where to paste it in 37 Player elsewhere:
  Import / Export → Open an offering. This is the only way into an
  iPhone's Home Screen app, which no link can open.
- (With the shell build: **Open in the 37 Player app**, always shown,
  the other two beside it.)

**The note,** in kr37's words, shown when an offering is imported or
followed: "Please buy your own copy of any recording here that is for
sale. Stealing creates the karma for poverty." It goes into the app's
nine languages with care for the second sentence.

**For the build to mind:**

- Reads with the key: no token, `key=` on the address; the key is in
  `drive-share-test.html` and is meant to be public (restricted to the
  Drive API and to 37player.com and test.37player.com). Nothing is ever
  sent by the taker.
- With 37 Player already open in another tab of the browser, the link's
  tab stands aside (#13.5): the offering has to reach the window that's
  open, or wait for "Use it here instead".
- In the desktop and phone apps, taking isn't possible until the shell
  reads with the key. There, Open an offering says so and offers to open
  the link in the browser; nothing of the shell is built in this step.
- Telling "ended" from "couldn't reach": no answer, a server's own
  failure or Google's "slow down" is the network, and says nothing final;
  only Google answering that the offering's own file isn't there, or the
  file saying it has ended, is an ending.
- Google may limit a file downloaded very many times; nothing to build,
  but the words for a refusal shouldn't blame the giver.
- Not in this step: editions after the first, Follow, expiry, the mark on
  a changed folder, the peek, the droplet, the picker.

**What the build settled** (20 Dec, where the plan left it open):

- **The offering's own file** is plain JSON, `Offerings/<id>.json`: its
  name, whose library, edition and date, what it covers, the playlist or
  folder in a list of one (so step 5's picker needs no new form), the
  tracks' details as the shared library's document has them, and for
  each recording, artwork and waveform its file's name, Drive ID and
  size. Not gzipped: a few hundred tracks are a few hundred KB, read
  once, and every browser reads it without help.
- **The link names that file:** `…/offering#g.<its Drive ID>`. `g.` is
  for Google Drive, so the droplet's (step 4) can have its own letter.
- **Its own file is opened last,** so a link works only once everything
  it lists can be read; a mark on the file (`st`) says how far it got,
  and one interrupted shows in the list as unfinished, with Finish and
  Remove.
- **Turn off** leaves the file open to the link with only its name,
  edition, dates and "ended" in it; nothing of what it held.
- **The sentence before a first offering** is said once on each device
  (a device can't know what was offered from another).
- **Offered files are kept by their Drive IDs,** whatever state an
  offering is in; a cleanup that can't read the offerings deletes
  nothing.
- **The one-window hand-over:** a tab opened by a link while 37 Player is
  open in another tab stands aside as any second tab does, and passes
  the link at once, by itself, to the window that has the library, which
  shows the card in its turn (playing there goes on); the standing tab
  says the offering is waiting in the other tab. It keeps the link until
  the card is answered there, so "Use it here instead", or closing the
  other tab, still shows it here. No button: the person asked for the
  offering by opening its link, and the card itself asks before anything
  is copied.
- **The link's address becomes the app's own at once** (the link kept for
  the tab until its card is answered), so nothing else in the page sees
  an address it doesn't know, and the offering's name doesn't stay in
  the address bar.
- **A first visit by a link:** the language, then the card; the welcome's
  question is taken as "Try it out".
- **Where it lands:** straight into Received by its own name (a single
  playlist isn't wrapped in a folder of the same name); a second import
  of the same name gets " (2)". Folders, playlists and entries get IDs
  of their own; tracks keep theirs, which is how one already here is
  known.
- **Recordings come after the details,** as in a shared library: a list
  of what's still to come, a background pass that waits while anything
  plays, a pressed track first, all by the shared library's receiving
  code. An offering that ends first leaves those tracks marked as not
  coming (Library cleanup lists them); nothing is taken away.
- **A library that only receives updates** can't take one (the next
  round would take it away again); the card says so.
- **In a copy opened as a file,** and in an app whose shell can't read
  offerings (before 2.12.0, or built without the apps' key), Open an
  offering shows the same card, saying it can't, with the link to open
  in a browser and to copy. In the apps since shell 2.12.0 the shell
  reads (below, "The apps").

**What trying it showed** (kr37, 20 Dec, a Mac, an iPad and an Android
phone on one network; docs/history/2.11.md, 2.11.039–2.11.042):

- It works: made on the Mac, taken on all three, a pressed track there
  in a moment on the iPad.
- **Google holds back the key's downloads.** After the three devices had
  each taken the same 130 MB within the hour (some 270 files read with
  the key from one address), reading a file's contents with the key was
  refused for minutes at a time, on each device in turn, and still 35
  minutes after the last of them: HTTP 403 with Google's "Sorry... your
  computer or network may be sending automated queries" page, which has
  none of the headers that let a web page read an answer (seen with
  curl from the Mac; a page sees only "Failed to fetch"). The file's
  details still read with the key. So "reads with the API key and no
  sign-in" is not dependable for a busy offering, or for a Center whose
  devices share an address. See "Open".
- **The first taker who isn't kr37** (21 Dec, a friend at a Center, on
  an iPad, no app of ours there): told by message to install 37 Player
  from 37player.com to the Home Screen, then sent the link with kr37's
  own four steps (☰ → Import / Export → Open an offering → paste). It
  worked at the first try: "It works." The steps the giver wrote by hand
  are the ones the card's "Copy the link" line gives, as the plan meant
  for the Home Screen app.

## The later steps: what's decided for them

**2. Editions and Follow.** Publish the next edition under the same link;
an offered folder shows that it has changed since its last edition;
expiry chosen when offering. The taker's choice of Import or Follow: a
followed offering is a library of its own on Playing's rail
(desktop/PLAN-playing-libraries.md, "What sharing will ask of this"),
played from and copied from like any other, a copy being one-time and
asking nothing of the giver. It refuses edits plainly (Receive updates
only lets a change be made and puts it back). It says what it is (kr37:
"This library is a read-only offering from elsewhere") and, when the
offering ends, keeps what it has and says so. kr37's words for that:
"Access to this library has been terminated by the offerer. No more
updates will arrive." They're true when the offering's file says it was
turned off; one that ran out is known from its date; where the library or
the account is simply gone the device can only say it's no longer there
(suggested: "This offering has ended. What's here stays; no more updates
will come."). A followed library looks for a new edition when it's
opened and otherwise every 6 hours (kr37, 21 Dec: "How about 6 hours"),
one read of the offering's own file each time: Google held back a
network's downloads by the key on 20 and 21 Dec (step 1, "What trying it
showed"). In the apps the shell's read (`p37_offering_read`, shell
2.12.0) writes into the root and file the page names, so a followed
library's own folder needs nothing new of the shell.

**What building part (a) settled** (2.12.006, 21 Dec; google-drive.md,
"Offerings"):

- **Where an edition is published:** the offering's row in Settings →
  Shared library → Offerings, "Publish edition N"; and Export, choosing a
  playlist or folder that has an open offering, asks whether to publish
  its next edition (chosen to begin with) or make a new offering with a
  link of its own, since a second link for the same playlist is rarely
  meant. Both ask the expiry again, "As now" first, so an edition never
  drops one silently.
- **The mark** is a line on the row, "Changed since edition N." in amber,
  with Publish then the main button: the 20 Dec talk put "the mark on a
  folder that has changed" in that list, and a mark in Edit Playlists
  would need the offerings read from Drive whenever the tree is drawn. A
  change is what a taker would get differently, as History counts one:
  not loudness, lengths or file details filled in by themselves.
- **The link never breaks during an edition:** the files new to it are
  opened (and looked at) before the offering's file is rewritten; the
  files only earlier editions listed are closed after, unless another
  offering lists them. Its file names what's half done (`loose`), so an
  interrupted edition leaves nothing open that nothing names; its row
  then has Finish.
- **Expiry's end:** a taker's 37 Player goes by the date at once ("it
  ran out on …", kr37's distinction between turned off and ran out kept);
  Drive can't end a link's permission, so housekeeping on a device that
  sends changes closes it within six hours of a visit, as Turn off does.
  An edition can't revive one that ran out; it is offered again.
- **`format` stays 1:** what's added is read only where it's understood;
  a higher number would tell every taker before 2.12.006 to update for
  every new offering.

**What building part (b) settled** (2.12.008, 22 Dec; google-drive.md,
"Following one"):

- **Its tree is the offering's own,** the giver's IDs and all, with no
  Received folder: the library *is* the offering, and with the giver's
  IDs a new edition can come in as a shared library's changes do (part
  c). Its name is the offering's (a second of that name gets "(2)"); the
  person can rename it, as any library.
- **Following goes into the new library at once,** so it's seen filling.
  That is a switch, which asks first when something plays; declined, the
  library is there, empty, and fills when first opened. Nothing is ever
  read or fetched for a library that isn't the active one.
- **"Refuses edits plainly" is a dialog at the door,** not a screen that
  opens and takes nothing: Edit Playlists and Library stay on the top
  bar, dimmed, and a press says kr37's sentence, which offering this is,
  and how to copy from it. Hiding the tabs would say nothing; letting
  them open would need every control inside them to refuse.
- **What stays in reach:** Export, Open an offering, Copy to another
  library (which there offer the playlist looked at on Playing, since no
  Edit Playlists opens one); Settings → Library, The offering, Playback,
  All settings, About; a PIN, which then guards those.
- **Nothing of it is converted on the taker's device:** its files stay
  the giver's, so part (c) can tell a changed recording by the edition's
  own revision. One this device can't play says so, as anywhere.
- **No backup, no welcome:** what's here comes from the link, so the top
  bar's backup button says "Read-only offering" instead and is the
  standing sign of what the library is.
- **The header's mark** is used for "this is a followed offering" (with
  the line under an open header). The peek's "a newer version waits"
  (step 3) will be a second, in the top bar's "new" look.
- **To stop following** is to remove the library (Settings → Library →
  All libraries, from another library); there's no separate "unfollow".
- **The shell needed no change,** as expected: the stand-in shell's
  `p37_offering_read` writes every piece into the followed library's own
  folder (tests/follow.js).

**What building part (c) settled** (2.12.010, 22 Dec; google-drive.md,
"Keeping up"):

- **A new edition never comes in while anything plays.** An edition
  changes the lists being played from, and kr37's first rule is that
  playing is never interrupted. So a look that finds something playing
  isn't made at all (nothing is read), and one that found an edition
  while playing began leaves it; housekeeping's line, which is heavy and
  so waits for playing to stop, makes it at its first turn after, within
  5 minutes. A shared library's changes do come in while playing, but
  those are edits made one at a time; an edition can take away the very
  playlist that plays.
- **"When it's opened" is 3 s after a start** of the followed library
  (as a shared library's first round), each start, one read. The 6 hours
  count from its last look, by the record's own time, so a start resets
  them. Nothing is read for a library that isn't the open one (the peek
  is step 3).
- **"Look for a new edition now"** in Settings → The offering, so that
  nobody has to wait or restart to get an edition they've been told of.
  While something plays it says why not.
- **A look that Google answered without the file** (its hold, an
  error, an offering made by a newer 37 Player) counts as a look: the
  next is in 6 hours, at the next opening, or by the button. No retries
  in between: each is a read against the key's allowance. What's here
  stands, and Settings says why under "Last looked". **One that got no
  answer at all** isn't a read, and is common (a tablet just woken, a
  phone's app behind its lock screen: seen on the Pixel, 2.12.011): it
  looks again 4 minutes on, then 8, 16… up to the 6 hours.
- **What an edition no longer has leaves the device at once,** its
  recording too: the library is the offering as it now is, and nothing
  in a read-only library is the person's to Undo. Something they want to
  keep is copied to a library of their own beforehand (Copy to another
  library), which the dialog says. What was loaded and paused is let go
  if the edition no longer has it.
- **A replaced recording plays as it was until the new one arrives,**
  then changes over, as in a shared library.
- **Ended, in three ways,** as the plan had them: turned off (kr37's
  words), ran out (with its date), no longer there (the suggested
  sentence). To the first two is added "What is here stays.", since
  "terminated" alone could be read as "this will stop working". Said on
  the rail under what the library is (from another library too), on the
  top bar's button ("Offering ended"), in the dialog and Settings, and
  once as a toast when found. Never a dialog of its own: it interrupts
  nothing.
- **Turned off and ran out are final:** looked at again only when the
  library is next opened, never by the 6 hours. Ran out is known from
  the edition's date without a look; one look when the date passes
  settles whether the giver gave it longer meanwhile. **No longer
  there** is still looked for every 6 hours, since a file can come back
  (taken out of the trash, an account restored): then the library is no
  longer ended and its downloads go on.
- **Recordings that hadn't arrived when it ended** are marked as not
  coming, so nothing asks Google for them again; their rows say the
  offering ended first. The tracks stay listed, since the playlists are
  the giver's.
- **The shell needed no change:** the look is `offeringRead`, which the
  apps make through `p37_offering_read` already.

**What trying step 2 showed** (kr37, 22 Dec, the Mac app, the iPad and
the Pixel; 2.12.012):

- **"Import now"** is the card's first way, not "Use it here": "'now'
  helping to imply that this is a one-time action", beside Follow it.
- **An edition's dialog says first that the link is the same** and
  needn't be sent again, and that followers get the edition by
  themselves.
- **The link with instructions** (the message made when an offering is
  made) is also on each offering's row in Settings, and in a followed
  library's Settings under "To share this library with others, send them
  this link:", so a taker can pass it on. Not once it has ended.
- **Where "from “X”" comes from:** the shared library's own name on
  Drive, not the giver's device's name for it. Left so.
- **Export from Playing** offers the playlist chosen on the rail and its
  folders, in any library, so an offering can be made from there.
- **The rail:** the open header pressed opens the next library; a lock
  on each header, open on the active library, shut on the others where
  a press makes that one active (a followed offering's stays shut).
- **Receive updates only took a follow's manners** (2.12.013). kr37, on
  the locks: "I could see possibly treating a local 'Receive updates
  only' library the same as a follow. It might worth exploring whether
  Receive updates only could be retired. But I guess logged in still has
  advantages - not blocked by google on days with busy changes." Kept: a
  follow is one playlist or folder in editions, read with the key; this
  is the whole library within minutes, signed in, and step 6 is what
  would overlap with it. It now refuses a change where a follow does,
  saying where its switch is, instead of making the change and putting
  it back at the next round (sync.md, "Receive updates only"); its lock
  is shut. The lock says nothing of a PIN: "Including the PIN in it's
  messaging would create ambiguity."

**3. The peek** (kr37's idea): `housekeeping` now and then looks at each
shared or followed library that isn't active, one small read each (the
newest version's number; an offering's edition), changing nothing there,
and marks its header on the rail in the look the top bar's "new in the
shared library" has ("Then they know there's an update, but still need
to switch into the library"). A library whose sign-in has run out is
passed over quietly. Never a dialog.
Built: 2.12.015 (sync.md, "The peek"). Settled in the build: a shared
library hourly, a followed offering on its own six hours (each read
counts against the key's allowance); the version compared with is noted
in the device's list by the library itself while open, and its join code
or sign-in is read from its own storage, never copied; "New" is a button
on the header and a line under it when open, either opening the library;
never while anything plays, as every heavy line.

**4. Offerings from the droplet's libraries:** sync.php keeps each
offering as a record of the files it covers and serves those and nothing
else. kr37 deploys sync.php. (kr37: "It might only ever hold a few
libraries from my friends.")
Built: 2.12.016 (sync.md, "sync.php on the droplet"). Settled in the
build: the offering's own file is the record, as on Drive, kept by
sync.php in the library's folder and written by the giver's device in
one request (made, an edition, turned off), so nothing is opened or
closed file by file and nothing can be left half done; sync.php fills in
the sizes and refuses a file it hasn't got. It keeps the expiry itself:
past it, the link gives only that it ran out, with no device having to
close it. The link names the library and, when it isn't 37player.com's,
the server, so any sync.php can give them; a taker needs no key and no
shell change, in the apps too. Turned off keeps only the name, edition
and dates, so the link can say it ended; the record stays, small.

**5. The picker:** What's on this device's tree (`openSharedChoose`),
showing and changing what an offering holds (kr37: "'What's on this
device' is perfect!").
Built: 2.12.017 (google-drive.md, "The picker"). Settled in the build:
its look and boxes in a dialog, not that page (which holds sync while
open); what's picked goes into one folder by the offering's name, which
every taker already reads, so nothing changed on the taker's side; the
name is suggested from the folder it's all in and can be typed; one thing
picked is an ordinary offering; "What it holds…" on every offering's row
shows its edition's picks, and a change there is published as the next
edition.

**6. A whole library read-only** (offerings come first, kr37). On Drive,
37 Player sets "Anyone with the link: Viewer" on the library's own folder
and takes it off again; the friend enters the link, "and it creates a new
local library and begins downloading." It opens everything in that
folder, takes a few seconds to show, and a link can be passed on. On the
droplet, a join code that reads but can't save. Two-way by a link can't
be done on Drive (the key only reads, and another account's sign-in sees
nothing of a library it didn't make: google-drive.md, "One account per
library"); on the droplet a join code already is that. A device that only
receives still sends its logs and a waveform it made; a link join sends
nothing. With it, 31 Oct's joining fixes.
Built on the droplet: 2.12.018 (sync.md, "Joining" and "sync.php on the
droplet"): a join code that only reads, made in Settings → Shared library
→ More, with the joining fixes (the starter removed first; Receive updates
only asked in the join). Settled in the build: one per library, a new one
stopping the last; joined into a library with nothing of its own; the
device a Receive updates only one, held on. Loosened at kr37's word
(23 Dec, 2.12.021: "I think we've gone overboard on the limitations of a
read-only shared library"): it sends its logs (a meditation room's log is
for whoever looks after the library); Everything or Only what I choose is
asked before anything downloads ("Mirror only what I choose", agreed
31 Oct, built with it for every Receive updates only device); and
sync.php keeps the code, so every device that sends changes shows it with
Copy (one code for any number of rooms; the paper may be lost).
**On Drive, not to be built** (kr37, 23 Dec 2026: "I'm fine with the idea that a whole library shouldn't be shared to people we don't trust. Too much copyright infringement likelihood." A Drive library stays shared with people who are trusted, a device set to Receive updates only by whoever shares it: "the old client-side read-only which is on-your-honor except for the PIN"). What stood in its way: a whole library read with the
key, nobody signed in, meets what step 1 found (Google holds back such
downloads from one address after a few dozen), at once and on every
recording; the key can't see `appProperties`, which is how every Drive
path finds a library's parts; and in the apps the shell reads one file by
its ID, so listing a folder would be a shell change. Ways on: a whole
library as a followed folder offering (works now, an edition at a time),
or the friend signs in with Google and is given Viewer on the folder by
address (no key, Google's own sharing).

**The apps: the shell reads, and opens links** (kr37, 20 Dec: "Yes, I
agree to do this with the app, and not risk Apple's review and the other
reasons").

- One Rust command for the Mac, Windows, Linux, iPad and Android apps
  asks Google with a key of the apps' own (Google's advice is a key for
  each platform): limited to the Drive API, put into the builds from a
  GitHub secret, never in the public page or repository. kr37 makes the
  key and the secret. It writes a recording straight into the library's
  folder and sees the sizes and ranges a page can't. **Built** (2.12.000,
  shell 2.12.0: `p37_offering_read`; google-drive.md, "Taking one";
  desktop-app.md, "Other things the shell does"). The key has no
  application restriction (one key, five kinds of app). Google's
  "automated queries" refusal reaches the apps as it does a browser: it
  is by network, not by key (met on the Pixel while trying this, 20 Dec,
  the Mac's curl refused in the same minute), and the app says so in the
  same words.
- The app owns an address, so "Open in the 37 Player app" on the taker's
  page brings the app forward with the offering: a scheme of its own on
  computers; on the iPhone, iPad and Android apps the link itself opens
  the app, with a file on 37player.com saying so. **Built** (2.12.001,
  shell 2.12.1; google-drive.md, "A link opens the app"). Settled in the
  build: the scheme is `player37` (`player37://offering/g.<ID>`; a
  scheme can't begin with a digit, and it's the apps' identifier); a
  link imports into the library the app has open, which the card names;
  no second window, the card takes its turn in the running app and
  nothing playing is touched; the button uses the scheme on phones too,
  since an iPhone won't hand an https link to an app from a page of the
  same site. The site's two files are in `.well-known/`.
- Not built: the framed page. It worked, but it would make the apps'
  taking depend on the droplet and on one header staying off one page,
  an App Store review may question a hidden page doing the app's work,
  and a whole recording would pass through the page's memory.

## How the recordings travel

A second question, not another kind:

| | Cloud (Drive or the droplet) | Device to device, same Wi-Fi | A file |
|---|---|---|---|
| **Give** | an offering's link | Nearby | a .37p |
| **Follow** | an offering's link | Nearby | no |
| **Share** | today's shared libraries | not to be built (the Wi-Fi share) | no |

The middle column is the design of 21 Nov: only the recordings stay off
the cloud there. The core of sharing (steps 1 and 2) came before it; it
adds a way for recordings to travel, not kinds or screens of its own.
The Wi-Fi share (desktop/PLAN-wifi-share.md, 23 Dec) was put aside on
24 Dec with its connection built: a two-way library with no cloud copy
cost too much (kr37: "different ways of dealing with missing audio").
Nearby, an offering given from one device, is planned in its place:
desktop/PLAN-nearby.md.

## Cases

- A friend, an iPhone, a retreat's playlists (19 Dec): Give. He got a
  .37p; step 1 makes it a link.
- A meditation room's device that shouldn't be trusted with a whole
  library (kr62, 18 Dec): she'd want it one-way, so Follow, from her main
  library, with no second copy. kr37, for the same device: "I'd want it
  to be two way, maybe with a pin", so Share, with a small library (a PIN
  for each library came with #14). Until Follow exists she keeps a small
  library for sharing and copies into it.

## Open

- Many takers at once (a retreat's set going to many Centers).
- **Google's hold on the key's downloads** (step 1, "What trying it
  showed"): how much brings it on and how long it lasts isn't known.
  What could answer it: fewer and slower reads (one file for a track's
  recording, artwork and waveform; a pause between files; a long
  back-off after a refusal); the bytes from somewhere else (the droplet,
  step 4's question come early); the apps' shell reading (not a web
  page, but the same address). Not talked through. kr37, 20 Dec: "It
  might be not such a problem in normal use - devices on the same
  network trying to pull the same files repeatedly. It looks pretty dumb
  from the outside I suppose, like a poorly executed DoS attack." The
  first device that evening took all 90 files untroubled; the refusals
  came only after the second and third. Left as it is, to see in real
  use; the case that stays likely is a Center's several devices each
  taking the same offering.
- The shell's reading and the link opening the app, on the iPad and on
  Windows: not tried.
- **The word "offering"** (22 Dec). kr37 asked for the word from the
  Seven-Limb Prayer as Kadampa's own books translate it, then: "Let's not
  change it now. Make note of what you found. I still may have us change
  the word entirely even in English." Found in Modern Buddhism (Tharpa's
  free editions), the prayer's second line or the list of the seven limbs:
  German **Gabe(n)** ("Und bringe Gaben dar, sowohl vorhandene wie
  vorgestellte", Band 3, the German PDF on emodernbuddhism.com); Spanish
  **ofrenda(s)** ("os presento ofrendas materiales e imaginadas"; the limbs
  "1) Postraciones. 2) Ofrendas."; that edition keeps "ofrecimiento" for
  the act, as in "Ofrecimiento del mandala"; the PDF on budismomoderno.com);
  Greek **προσφορά** ("2. οι προσφορές", Volume 2, the Greek ePub on
  emodernbuddhism.com; also "Προσφορά στον Πνευματικό Οδηγό"). Not found
  in a Kadampa text that could be read (the French site, the Brazilian
  files, kadampa.org and tharpa.com refused): French, Portuguese, Italian,
  Chinese, Vietnamese; Buddhist usage elsewhere says offrande, oferenda,
  offerta, 供养, cúng dường. The page says today (`offeringsTitle` and the
  `offer…` strings): Ofrecimientos, Offres, Ofertas, Angebote, 馈赠,
  Phần tặng, Προσφορές, Offerte; Greek and Italian already match. A change
  rewords every sentence that names one, and in German and Spanish the
  gender changes with it ("dieses Angebot", "diese Gabe").
