# Ways of sharing, assessed together (TODO.md #15)

Talked through with kr37 on 19 Dec 2026 ("Library Sharing 1"). Nothing here
is built, and nothing is being built yet (kr37: "I don't so much want to
rush and do a bad job of things"). It gathers the sharing ideas in the
notes into one picture: the 31 Oct plan (docs/history/1.x.md, "Planned
(talked through 31 Oct 2026…"; docs/notes/sync.md, "Agreed, not built"),
the API key test of 5 Dec (docs/history/2.9.md), the Wi-Fi share and
Nearby (the `wifitest` branch's NOTES.md, 21 Nov), import codes
(desktop/TODO-2026-11-11.md), kr37's list of 14 Dec
(desktop/TODO-2026-12-14.md, #15), and several libraries on Playing
(desktop/PLAN-playing-libraries.md, #14). The talk itself is in
docs/history/2.11.md, 19 Dec, "Sharing a library by its Drive link".

## Three kinds

kr37, 19 Dec: "That seems to be a wonderful distillation."

| | The giver's side | The taker's side |
|---|---|---|
| **Give a copy** | an export of a subset | an import; no tie afterwards |
| **Follow** | part of a library (or all of one) | a LEFT JOIN that sends nothing |
| **Share** | the whole library, a LEFT JOIN | a LEFT JOIN |

- **Give a copy:** once. kr37: "this should be more like import and export
  of a subset". What arrives is the taker's own, to change as they like.
- **Follow:** read-only, and it brings the giver's later changes. The taker
  can't alter what the giver has.
- **Share:** two-way, as shared libraries are today (Everything, or Only
  what I choose). kr37: "if you can edit, then you're giving your whole
  library to the share as LEFT JOIN. Otherwise it seems really complicated
  to track changes - what would be part of a partial share and what would
  fall outside." So no two-way share of part of a library: for that, a
  small library made for sharing, filled from the main one.

How the recordings travel is a second question, not a fourth kind:

| | Cloud (Drive or the droplet) | Device to device, same Wi-Fi | A file |
|---|---|---|---|
| **Give a copy** | a link | Nearby | a .37p, carried by anything |
| **Follow** | a link | not designed (same building only) | no |
| **Share** | today's shared libraries | the Wi-Fi share | no |

In the middle column only the recordings stay off the cloud: the library's
records, and the noticeboard devices meet through, are still on the droplet
or Drive.

## kr37's four, and a reading of them (later on 19 Dec)

kr37: with a link, Give "seems not very different from Follow, except
that Follow is a semi-live (hibernating?) link", and "the link/token for
Follow could be pasted into something that accepts a Give token, and the
user could simply import from the Follow, and not have the tie. For
personal libraries, this is more useful. For a drone iPad at IKRC, the
read-only follow might be more desired." His list of what's useful:

1. Give
2. Follow, static and read-only, "hibernating"
3. Follow, live and read-only ("enforceable read-only share")
4. Two-way share

Proposed reading, not yet confirmed by kr37: a giver makes one of two
things, and each can be taken two ways. So the kind is chosen on the
taker's side, which is his first question again ("Import into the active
library, or treat as a separate read-only library?").

| The giver makes | Taken as | It is |
|---|---|---|
| **A published share:** part of a library, as it was when published, under a link | imported, no tie | 1, Give |
| | followed: a read-only library that changes when the giver publishes again | 2 |
| **A shared library:** the whole of it, live | joined to read only (a code or link that can't save) | 3 |
| | joined to read and write | 4, today's |

Beside these, Give has its file: a .37p of many MB or GB, carried by
anything, needing no shared library at all (31 Oct's "Full copy"). 3 is
mostly there already as Receive updates only; what's new in it is only
that the giver can enforce it (on the droplet, a join code that reads but
can't save: 31 Oct, "would be small if ever wanted"; on Drive, the
folder's Viewer link).

kr37, on the table: "OK, I love your table." How he sees a person using
it (19 Dec):

1. **Particular things, to someone:** "without dealing with a large .37p
   file theirself", they make a share ("I think a different name from
   share would be helpful"); 37 Player gives a link, "which they can
   WhatsApp to their friend. Friend then gets the option to import or
   follow as read-only." The recordings are already in the shared library,
   so nothing is sent again; a library that isn't shared anywhere has
   nothing to link to, and gives a .37p.
2. **Their whole library, to someone, by trust:**
   - **Not trusted: read-only.** 37 Player gives a link or code, the
     friend enters it, "and it creates a new local library and begins
     downloading." On Drive kr37 expected the giver would be "walked
     through setting up the access"; 37 Player can probably do it itself,
     setting "Anyone with the link: Viewer" on the library's own folder
     and taking it off again (it may change the permissions of files it
     made, `drive.file`: 31 Oct; to confirm on a real account). Turning it
     off cuts off everyone with the link, and a link can be passed on.
   - **Trusted: two-way.** kr37 wondered about a read-write link, so
     nobody shares a sign-in ("security through obscurity!", the same
     steps as read-only). On Drive it can't be done: the API key only
     reads, and a friend signed in as themselves sees nothing of a library
     another account made (google-drive.md, "One account per library",
     the test of 29–30 Oct). So on Drive two-way stays as now, the same
     Google account on every device. On the droplet a join code already
     is that: read-only and two-way would differ only in the code given.

**The published share is called an offering** (kr37, 19 Dec: "Yes
offering is good. We use that word for things other than pujas."). The
31 Oct plan's Offerings folder and Shares screen are its folder and its
screen; "shared library" keeps its meaning. Below, "share" in the
sections written earlier the same day means an offering.

## Follow: a share republished under one link

The 31 Oct gesture stays: select, Share by link, a link to text or email.
What changed on 19 Dec:

- **A share is one node of the tree to begin with:** a playlist, or a
  folder with everything under it, chosen with Export's list
  (`exportChoices`). No share viewer or editor is needed: Edit Playlists is
  the editor, and the share is "this folder as it was when published".
  kr37: "starting with the one-node version is great, since that's already
  working well."
- **Later, a share picker** for playlists that sit in different folders
  (moving or duplicating them for a share is the two-copies trouble again):
  What's on this device's tree (`openSharedChoose`), showing and changing
  what a share holds. kr37: "'What's on this device' is perfect!"
- **Static, republished by hand, the link kept.** The share is a small
  file beside the library (31 Oct's `.37share`: the folder and playlists
  as they were, the tracks' details, the recordings and artwork it uses),
  unchanged until the giver publishes again or turns it off. Publishing
  the same node again updates the same share, so a taker's link keeps
  working and brings the new version: Follow, with the giver choosing the
  moment. For ritual playlists that's wanted: a half-finished edit never
  reaches a room (kr37: "That's nice"). This replaces 31 Oct's "a newer
  version means sharing again"; it's still not a living link, and no
  device does anything after a sync.
- **Cleanups keep what a current share lists** (31 Oct, unchanged): the
  share goes on playing after its playlists are deleted from the library.
  The Shares screen shows them and turns them off.
- **Read-only is enforced where the records are,** not by the taker's
  choice (kr37: a receiver choosing to only follow "is not the same as
  giving the sender/offerer of the files the ability to enforce
  read-only"): on Drive by Google (files shared "Anyone with the link:
  Viewer", read with the API key); on the droplet by sync.php serving a
  share's files and nothing else. A Wi-Fi share's records are on the
  droplet too.
- **Two copies are the thing to avoid** (kr37: "Having two copies is
  definitely a hassle. These ritual playlists are finicky, and the teacher
  may later want a change, and you have to make sure you're updating the
  right one"). So Follow comes straight from the main library, and a small
  library for sharing is for when the other end must send changes back.

## Where it lands for the taker

With #14 a followed share is a library of its own beside the taker's: they
play from it on Playing, and copy what they want into their own library to
adjust (step 2's dragging, and the button for a whole playlist or folder).
That copy is one-time and asks nothing of the owner, who doesn't see it;
the copy stays as the taker changed it while the followed library goes on
bringing the owner's later versions, so the two can be compared.
So Borrow needs no screen of its own, and kr37's question for an installed
37 Player ("Import into the active library, or treat as a separate
read-only library?") is Give a copy or Follow. In a browser with no
library, a link opens with the playlists showing, and a pressed track is
fetched first (`sharedEnsureAudioWithin`).

A whole Drive library joined by its folder's link (the history entry's
"Proposed") is the same Follow with all of a library on the giver's side;
it opens everything in the folder, so it suits a library made for the
purpose.

## Cases

- A friend, an iPhone, a retreat's playlists (19 Dec): Give a copy. Today,
  a .37p.
- A meditation room's device that shouldn't be trusted with a whole
  library (kr62, 18 Dec): she would want it one-way, so Follow, from her
  main library, with no second copy. kr37, for the same device: "I'd want
  it to be two way, maybe with a pin", so Share, with a small library (the
  PIN is one per library in #14's plan). Until either exists, she keeps a
  small library for sharing and copies into it.

## Decided on the way (kr37, 19 Dec)

- **No sharing "without the recordings".** The idea was playlists alone,
  matched to tracks the taker already has, since most Centers hold the
  same prayers. kr37: "I love the idea, but anticipate that, while for
  some people using unadulterated tracks, that could work, for the more
  intricate playlists, important tracks have been chopped up in various
  ways, and only a careful comparison of the audio to the written prayers
  can be sure." A match by name and length could put an uncut original
  where a cut track belongs. Instead a share always carries its
  recordings, and the taker's device skips only what it already holds
  exactly: the same track ID (31 Oct), or the very same file (same size,
  same first and last 64 KB, as `sharedAdoptSameFiles` compares when
  joining). A cut track is another file, so it always comes. The worst
  case is downloading something needlessly, never a wrong track.
- **A note to buy the originals.** kr37: "I'd like import dialogs from
  shared libraries to advise the importer that they should purchase the
  originals, because it is bad karma to take what isn't offered. It's a
  Buddhist app, after all." (His words of 14 Dec are in
  desktop/TODO-2026-12-14.md, #15.) Where it shows isn't settled: "I'm
  not sure whether it should be on the copy between libraries or the
  initial linking of the library - that will need some thought."
  Suggested: once, where something first comes from another person's
  offering (a link opened or joined; a .37p made as a share, which would
  have to say so), and not on copies between a person's own libraries,
  which kr62's case does often.

- **Offerings from Drive libraries and from the droplet's.** Asked
  whether his server should hand out recordings by a link (server
  libraries were removed for hosting recordings publicly), kr37, 19 Dec:
  "I'm OK with individuals sharing, just not that it comes from 37 Player
  specifically", and then, to be clear: "allow offerings from the droplet
  as well. It might only ever hold a few libraries from my friends." So
  both, as 31 Oct planned: on Drive, files shared one by one and read with
  the API key; on the droplet, sync.php serving an offering's files and
  nothing else. What isn't wanted is 37 Player itself offering libraries.
  A join code that reads but can't save stays possible too.
- **A followed library updates like any other: when it's the active one**
  (kr37: "I'm OK with it being just like any other library - only if they
  switch into it. Maybe later we can work out a nice method for libraries
  to update."). **And a peek** (his idea, the same message): "if we
  occasionally checked all the libraries that are shared - peeking into
  their shared library to see if there's been a version change, and then
  putting an asterisk [on] their header bar on the Playing rail? Then they
  know there's an update, but still need to switch into the library." It
  fits the plan: one small read for each shared or followed library that
  isn't active (the newest version's number; an offering's own file), a
  line of `housekeeping`, changing nothing in that library; a library
  whose sign-in has run out is passed over quietly (as 31 Oct's Drive
  tidy would). The mark on #14's header should use what the top bar's
  "new in the shared library" already looks like. Never a dialog.
- **A link is a 37player.com address** (kr37: "https://37player.com/link.php?link=...
  Or else https://37player.com/37-player.html?link=..."). Suggested, not
  settled: what names the offering goes after a `#` (as `#p37auth=` does),
  so it's never sent to the droplet or kept in its logs; and a short
  address of its own for links (say `37player.com/offering#…`, served as
  the app's page) rather than the app's, so the iOS and Android apps can
  later be the ones to open it (the 31 Oct trap: a link tapped in
  WhatsApp opens a browser tab, not where the library is). In a tab with
  no library it plays there, and offers the link to copy into 37 Player.

## The smaller decisions (kr37, 19 Dec, evening)

- **Words.** kr37: "I think mirror and follow both work. Mirror implies
  identical; follow implies keeping with." Suggested, not confirmed: both
  are kept, by who decides. A person *follows* what someone else offers
  (they can't change it; the giver's rule); a device of one's own shared
  library set to Receive updates only is a *mirror* (31 Oct's name; the
  device's own choice, and it can be changed back).
- **"Received", not "Borrowed"** (kr37: "What's the context for when we'd
  say borrowed? Maybe 'received' is better?"). The context: where an
  imported offering's playlists land in the taker's own library (31 Oct's
  Borrowed folder). Suggested: a Received folder, each import in a folder
  with the offering's name.
- **What a followed library says.** kr37's wording: "This library is a
  read-only offering from elsewhere." When it ends, the follower keeps
  its files: "Access to this library has been terminated by the offerer.
  No more updates will arrive." Suggested for the second: words that
  don't say who ended it, since the device can't tell an offering turned
  off from one that ran out or whose library is gone ("This offering has
  ended. What's here stays; no more updates will come."). kr37 then
  asked: "Can we distinguish between a network connectivity problem and
  an offering being ended by the offerer?" Yes: no answer at all (or a
  server's own failure, or Google's "slow down") is the network, and
  says nothing and changes nothing; "ended" is only Google or the droplet
  answering that the offering isn't there (404 for the offering's own
  file). And the kinds of ending can be told apart if the giver's side
  leaves word: an offering carries its expiry date, so one that ran out
  is known without asking; Turn off can leave the offering's small file
  in place saying it was ended and when, with its recordings closed, so
  kr37's "ended by the offerer" would be true when shown; only a library
  or an account that's gone answers with nothing to read.
- **Expiry is the offerer's choice when making it,** a time or none
  (kr37: "at creation time, the offerer can set an expiration or none").
  Which is filled in to begin with isn't settled; suggested none, since a
  follower would lose it.
- **Editions.** kr37: "Publish a 4th edition"? So publishing again makes
  the next edition, numbered: the number is what the peek compares, what
  a follower's header can say ("edition 4 is ready"), and how an offered
  folder says it has changed since its last edition. Suggested: "edition
  4" in the app's words, since "4th" doesn't translate evenly.
- **An offering kept as a full .37p or .zip on Drive: dropped.** kr37:
  "not necessary, though it might be handy on certain dialogs to simply
  mention it as a possibility, as people don't know all the capabilities
  of 37 Player." So the offering dialog says a copy can be given as a
  file with Export, and Export says a link can be offered.
- **Offerings before the whole library read-only** (kr37).
- **The note about buying the originals** shows "when importing an
  offering, or following another library" (kr37). Its words are still to
  write.

## Still to settle before building

- **The taker's first moment** (agreed 20 Dec: kr37, of the page with
  its three ways in, "Yes, that's great"). A link tapped in WhatsApp opens a browser tab, and the tab
  can't know whether the person has 37 Player somewhere else. kr37: "I
  assume we don't know the difference between 'No 37 player here at all'
  and 'His library is somewhere else'. Furthermore, there's quite
  possibly a startup library of one track there, even if he has
  installed a .dmg/exe"; "we have to somehow get to his real instance of
  37 Player", and Zoom gets people into its installed app or the browser
  as they choose. Proposed, as Zoom does it: the page doesn't guess, it
  offers. A card with the offering (name, from whom, playlists, tracks,
  size, the note about buying the originals) and:
  - **Open in the 37 Player app:** an address the app owns (a scheme of
    its own on computers; on the iPhone, iPad and Android apps the link
    itself can open the app, with a file on 37player.com saying so). A
    page can't see whether the app is installed, so the button is always
    there and the others stay beside it. It needs a shell build, the
    same one that brings the apps' reading with the key.
  - **Use it in this browser:** with what's in this browser said plainly
    ("this browser's library: 'X', 1 track"), so a person can see whether
    it's their real one. Imports and plays from there (tracks fetched as
    they're pressed), not a second player that streams.
  - **Copy the link,** with where to paste it in 37 Player elsewhere
    (Import / Export → Open an offering): the only way into an iPhone's
    Home Screen app, which no link can open.
  Step 1 has the second and third; the first comes with the shell build.
  With 37 Player already open in another tab of that browser, the link's
  tab stands aside (#13.5) and must pass the offering on. The link's
  address: `37player.com/offering#…` proposed (one rewrite line in
  Apache; the phone apps can claim it), or the app's own address with
  `#offering=…` (no server change). After `#`, so no server sees which
  offering; a messenger's preview then shows 37 Player's own title.
- **The giver's side** (proposed 20 Dec, not yet confirmed): an offering
  is made from Export, a third choice beside Native and Portable ("A
  link (an offering)") after its list of what to export; a line of
  progress while the files are opened, then the link with Copy; before a
  person's first offering, one sentence that anyone with the link can
  copy these recordings. The list is Settings → Shared library →
  Offerings, seen on every device of the library: name, what it covers,
  edition and date, size, expiry; Copy link, Turn off (asks once), and
  from step 2 Publish the next edition and the mark on a folder that has
  changed. Tracks still being sent can't be offered yet (31 Oct).
- **A followed library refuses edits plainly** (Receive updates only lets
  a change be made and puts it back).
- **The words of the note about buying the originals** (drafts, 20 Dec,
  for kr37 to choose or rewrite; shown when an offering is imported or
  followed): (a) "Please buy your own copy of any recording here that is
  for sale. Its makers offered it for sale, not for free." (b) "A friend
  is offering you these playlists. Where a recording is for sale, please
  buy your own copy: taking what isn't offered brings no good." And for
  the giver, before a first offering: "Anyone who has the link can copy
  these recordings. Offer only what is yours to offer."
- Still his to confirm: the giver's side as proposed, and the link's
  address (`37player.com/offering#…`).

## To try first (three small things)

All three are in `drive-share-test.html` on the `driveshare` branch
(88dc2a7, 19 Dec), for kr37 to put on test.37player.com and run; tried
here only against a stand-in for Google. Results go in docs/history when
they're in.

1. **Is the key told a folder's parent?** "Read it" now asks, and says
   whether a link to one library leads up to the folder holding the
   others (with link sharing still on for that folder, as it was).
2. **Can 37 Player turn "Anyone with the link" on and off for what it
   made?** The page signs in through the site's token.php (the app's
   sign-in, `drive.file`), makes a folder of empty files in that Drive,
   shares and unshares them one call each and in batches of 100, then the
   folder with one call, checking each time what the key alone can read
   and how soon; counts Google's "slow down" answers; puts the folder in
   Drive's trash. 100 files to begin with, then 300.
3. **The key from the apps.** The page copies one line for the app's
   console (right-click, Inspect Element: the builds have it; the iPad
   app through Safari's Develop menu). A refusal names the referer Google
   saw, which is what the key would need added in Google Cloud. Windows
   and Android are `https://tauri.localhost`, an ordinary address to add;
   the Mac, Linux and iPad are `tauri://localhost`, and whether Google
   takes a pattern for that isn't known.

**What the runs showed** (kr37, 19 Dec, his own Drive, Safari on the
Mac, twice with 100 files; in full in docs/history/2.11.md, 19 Dec,
"Sharing by link: three things tried on a real account"):

- 37 Player's sign-in **can** turn "Anyone with the link" on and off for
  a file it made, one call of about a second; the key then reads the
  file's details and its contents at once. The file beside it stays
  closed; the key isn't told its parent. Off again, closed at once.
- **One call each, six at a time: about 140 ms a file**, so some hundreds
  of tracks in under a minute, with no "slow down" from Google.
  **Batches are no use** (1.2 s a file).
- **A folder** opens with one call but takes 3–4 s to show, and up to 5 s
  to close.
- **The key from the Mac app's page** (`tauri://localhost`) is refused,
  with nothing to add to the key for it: in the Mac, Linux and iPad apps
  the shell makes these reads, or the apps get a key of their own.
  Windows and Android (`https://tauri.localhost`) should only need their
  address added; not tried.
- **A link to one library doesn't lead up:** asked for the parent of a
  library whose folder only inherits its sharing, the key is told none.

For #14's build to leave room for: in desktop/PLAN-playing-libraries.md,
"What sharing will ask of this".

## The order of building (kr37, 20 Dec: "That order seems good.")

Each step is used and tried before the next, and each is a release of its
own. It begins when #14 is finished.

1. **An offering made and imported, on Drive** (Give, by link). The giver
   picks one playlist or folder (Export's list), 37 Player writes the
   offering's file (edition 1), opens it and each file it lists (one call
   each, six at a time), and gives the link; an Offerings screen lists
   them with Copy link and Turn off; Free up space keeps what an offering
   lists. The taker's link opens 37 Player's page, which says what it is,
   shows the note about buying the originals, and imports it into
   Received (tracks already here, by ID or the very same file, aren't
   fetched). In a browser first. This alone replaces sending a .37p.
2. **Editions and Follow.** Publish the next edition under the same link,
   and an offered folder showing that it has changed; the taker's choice
   of Import or Follow, a followed offering being a library of its own on
   #14's rail that can't be edited, comes up to date when switched into,
   and says when its offering has ended; expiry chosen when offering.
3. **The peek:** `housekeeping` looks at each shared or followed library
   that isn't active, and its header on Playing is marked.
4. **Offerings from the droplet's libraries:** sync.php serving an
   offering's files and nothing else (kr37 deploys it).
5. **The share picker** (What's on this device's tree), for playlists in
   different folders.
6. **A whole library read-only,** with 31 Oct's joining fixes.

**The apps** (the key is refused from `tauri://localhost`): making an
offering works there from step 1, since that's the signed-in side.
Taking one needs the key, and comes with a shell command and a key of
the apps' own (decided 20 Dec, below). What was tried first, and isn't
being built: a third way that would have needed no new build, a
small page on 37player.com shown in a hidden frame inside the app's page,
which does the reading (its requests come from 37player.com, so the key
is accepted) and hands the bytes to the app's page. The recordings still
go from the giver's Drive to the device; the site serves only that page.
**It works** (kr37, 20 Dec, the Mac app, page 2.11.028): the test page
put in a frame from the app's console read the library with the key and
nobody signed in ("Read without signing in: folder …", 197 ms). The first
try showed an empty frame, "Refused to display … in a frame because it
set 'X-Frame-Options' to 'sameorigin'": the droplet sends that with every
page (a protection worth keeping), so kr37 took it off that one test page
in the site's Apache file (`<Files "drive-share-test.html">`, `Header
always unset` and `Header unset X-Frame-Options`) for the test. So the
apps can take an offering with no new build and no second key:

- a small page of its own on 37player.com (no screen to it), served
  without X-Frame-Options and with `Content-Security-Policy:
  frame-ancestors` naming only the apps' addresses (`tauri://localhost`,
  `https://tauri.localhost`), so nothing else can frame it;
- it answers only messages from those addresses, asks only Google's
  Drive, and hands back the bytes (`postMessage`, the buffer handed
  over, not copied);
- kr37 deploys it and the Apache lines; the page must cope when it can't
  be reached, as with token.php.

Not tried: the iPad and Windows apps (the same engine and the same idea),
and handing a whole recording across.

**Which is better, the frame or the shell?** kr37, 20 Dec: "Is this small
hidden page a hokey workaround that's in some ways unreliable, and an app
feature would be better? … I don't have any aversion to app builds."
The answer given: the shell is the better home. **Decided** (kr37, 20
Dec): "Yes, I agree to do this with the app, and not risk Apple's review
and the other reasons." So the apps read with the key from the shell,
with a key of their own; the framed page isn't built.

- The frame is a known pattern and it worked, but in the apps it makes
  taking or following an offering depend on 37player.com being up and on
  one server header staying off one page (hand-kept Apache files; nothing
  says so when it breaks); a hidden page from the web doing part of the
  app's work is the kind of thing an App Store review may question; and a
  whole recording passes through the page's memory.
- The shell asks Google itself: no droplet in the way, a recording
  written straight to the library's folder with its real size and range
  headers (Safari hides `Content-Range` from a page), one Rust command
  for the Mac, Windows, Linux, iPad and Android. It costs a build, a
  second way of reading beside the browser's `fetch` (both tested), and
  a key for the apps: Google's own advice is a key for each platform, so
  a second key, limited to the Drive API, put into the builds from a
  GitHub secret and not into the public page or repository.
- Step 1 doesn't wait for either: it's built and tried in the browser,
  and the apps' taking comes with the shell command.

Before step 1, from "Still to settle": the taker's first moment and the
link's address, the Offerings screen, the words of the note.

## Open, later

- A link join needs: `driveCall` with the key in place of a token; the
  share's files named in the share itself (`appProperties` aren't visible
  to the key); nothing sent by the taker (a device that only receives
  still sends its logs and a waveform it made); the key works only from
  37player.com and test.37player.com, so the desktop, iOS and Android apps
  need their own arrangement; Google may limit a much-downloaded file.
- Where the note about buying the originals is shown (below).
- Expiry, and many takers at once (a retreat's set going to many Centers).
- kr37's note for a first connection (14 Dec): buy copyrighted recordings
  yourself.
