# Nearby: an offering given from one device, over the same Wi-Fi

A plan for kr37 to read, 24 Dec 2026. **All four steps are built**
(2.13.016 to 2.13.034, on `dev`: "Step 1, as built" to "Step 4, as
built" below): Give, Follow, and the tidying. It takes
the place of the Wi-Fi share's steps 2 to 4 (desktop/PLAN-wifi-share.md),
which are put aside. "Nearby" is the working word, from PLAN-sharing.md's
table ("How the recordings travel"); the app's own words are open.

## Why this and not the Wi-Fi share

kr37, 24 Dec, after the audit of steps 0 and 1 and a night of asking what
the whole would cost ("If it can work well and isn't adding thousands of
lines of code, then OK, but if this one feature is making 37 Player giant
and too complicated, then I need to rethink"):

- "OK, option 1 and 2 are out." Option 1 was the Wi-Fi share as planned:
  a two-way shared library whose recordings have no cloud copy. Option 2
  was handing the transfer to a torrent client, bundled or not.
- Of option 1: "I have the feeling that #1 really adds a lot of
  complexity - different ways of dealing with missing audio, etc." That
  is where its 2,500 to 3,500 further lines would have gone. With a
  cloud a recording that isn't on a device has one answer (fetch it);
  without one it has four (here, on a device that is present, on one
  that is away, nowhere any more), and Play, joining, leaving, a full
  device, Roll back, Bring back, Review changes, converting, offerings
  and backups each need to tell them apart.
- Of a torrent client: a web page (and so the iPad's and iPhone's page)
  can't speak BitTorrent, only WebRTC, which the built connection uses;
  a client bundled in the apps would leave out the website and risk
  Apple's store; and a torrent is a fixed set of files, where a library
  changes daily, so the hard part would still be ours.
- Of free storage by other means: Centers with Google for Nonprofits
  have 100 TB of Drive ("At least some do already have this"), and Drive
  libraries work. Hosting other people's libraries is not the way:
  "I don't think my personal involvement for anybody's libraries is the
  way to go as a broad plan. Just keeping the droplet for some cases at
  this point."
- "So, Option 3": Wi-Fi for giving and following only. "Is there just
  the one giving device … even if [it is] giving the same thing to two
  other machines? At this point, that sounds less complicated. Users
  would just know that they have to keep their machine on to complete
  the transfer."

## What it is

**An offering whose recordings come from the giver's device.** Nothing
else is new: the taker imports it (Give) or follows it (Follow) as it
does an offering on Drive or the droplet today, with the same Received
folder, the same followed library on the rail, the same editions.

- **One giver.** The device that made the offering holds every recording
  it lists, and every taker takes everything from it, each on a
  connection of its own. Takers never serve each other, and one that has
  finished doesn't pass it on. So no recording is ever "missing": the
  giver has it, or the offering wouldn't list it.
- **Both open, same Wi-Fi.** The giver's 37 Player open with that library,
  the taker's open, both on one network, until it finishes. Cut off, it
  carries on from the recording it had reached the next time they meet:
  what an offering's recordings still to come already do
  (`offeringDownloadPending`).
- **From any library,** shared or not. Today an offering needs a shared
  library, since its recordings must be in the cloud already
  (`offeringCantWhy`). This one doesn't: it serves people with no cloud
  at all, and big copies inside one building (kr37's aim of 21 Nov: part
  of a 100 GB library onto a phone before a trip).
- **Static, by editions,** as every offering: the giver chooses the
  moment, and a follower takes the next edition when the two next meet.
  A follower keeps the edition it has, whole, until the next has wholly
  arrived (`followApply` already works so).

## How it fits what exists

- **The page's offerings come through two doors already,** by the
  token's first letter: `g.` Google (`offeringRead`, `offeringFetch`
  with the key) and `d.` the droplet (`offeringReadDroplet`). A third,
  for a giving device: the offering's own file read over the
  connection, and `offeringFetch`'s requests for a recording, its
  artwork and its waveform answered over it. Import (`offeringImport`)
  and Follow (`followLook`, `followApply`) sit above that door and
  shouldn't change.
- **The connection is built and audited** (steps 0 and 1; 2.13.000 to
  2.13.014; shell 2.13.0 and 2.13.1): finding each other on sync.php's
  noticeboard, connecting (WebRTC, no servers), asking and answering
  with limits (`peerAsk`, `peerServe`), each engine's permissions. What
  it doesn't do yet is carry a real file into storage: that is this
  plan's main new code, in its simplest form (one source, in order).
- **A room on the droplet, not a library.** Today the noticeboard
  belongs to a shared library on the droplet. An offering from a library
  that isn't there needs a board of its own: a room named by the
  offering's link, holding who is in for a few minutes and the notes two
  devices pass to connect. No recording, no list of tracks, nothing kept
  once they've gone. sync.php's board functions take a folder already,
  so this is one small op and its limits.
- **Checking what arrived:** its size and its first and last 64 KB
  against the offering's file, as offerings compare files today
  (`offeringSameFile`). A direct connection to the one giver needs no
  fingerprint for each piece: that was for pieces from several devices.

## What a person does

- **Giving:** Export → "A link (an offering)", with a choice that says
  the recordings will come from this device over Wi-Fi. The link (or a
  QR code of it) goes to the taker by any means. The offering's row says
  when it is being taken, by whom and how far.
- **Taking:** opening the link shows the offering as now. If the giver
  isn't there: "<the giver's device> isn't on this Wi-Fi with 37 Player
  open just now", and it waits. Then Import or Follow, a progress line,
  and what to do if it stops (both stay open; it carries on).
- **Speed, to say honestly:** the trials of 21 Nov and 23 Dec measured 1
  to 8 MB a second. 10 GB is 20 minutes to 3 hours; 100 GB is a night.

## Order of building

Each step tried on the Mac app, the iPad and the Pixel before the next.

1. **The room** in sync.php, and a recording carried over the connection
   into storage (a test page's worth, no screens).
2. **Give:** making one from any library, the taker's Import, one giver
   with two takers at once, cut off and carried on.
3. **Follow:** the next edition taken when the two meet.
4. **Tidying:** step 1's tie to shared libraries taken out (the switch
   under Shared library → More, the check-in on every sync round, the
   panel), Help, privacy.html, the words in each language.

**Size, a guess before any design in code:** 800 to 1,100 lines in the
page, under 100 in sync.php, and the tests beside them; some 150 to 250
of step 1's lines go in the tidying. Against 2,500 to 3,500 for the Wi-Fi
share's remaining steps.

## Step 1, as built (2.13.016)

No screen: the room and the carrying are there for step 2 to use, and
tests/nearby.js drives them. docs/notes/sync.md, "Meeting another
device", says how it works; here, what was chosen in building it. kr37,
24 Dec, of the first five as they were put to him (the giver's key, a
room only while its giver is in and its limits, the giver's looks and a
brisk pace while the offering's dialog is open or a taker is part-way,
nothing served while the giver plays, names in a room): "I like
everything in 'For you before step 2'. I suppose if 37 Player app goes
viral, then 300 rooms would need to increase."

- **The room belongs to its giver's key.** The giver sends a key only it
  has, and sync.php works the room's name out from it (a hash); the link
  carries the name. So someone holding the link can be in the room but
  can't pass for the giver, and takers always connect to the device that
  made the room. Step 2 keeps that key with the offering.
- **A room is there only while its giver is in.** Its first request
  makes it; it goes when the giver leaves (the page closed, a phone's
  page hidden) or hasn't been heard for seven minutes. Asked for
  meanwhile it answers "nobody here" and keeps nothing, so a link passed
  around costs the droplet nothing while the giver is away.
- **The limits** (the "limit on rooms and their size" of Decided): 300
  rooms (`ROOM_MAX` in sync.php, to raise if the app is taken up widely:
  kr37, above), 20 made from one network, 40 devices in a room, 40 notes
  waiting, a note 16 KB. A room keeps what a library's noticeboard
  keeps: names, when heard, a hash of the network, never an address.
- **Names in a room.** A library's devices have names the person gave;
  strangers in a room may share one ("iPad"), and a device that was
  never in a shared library has none. In a room each is its name, or "A
  device", and four characters of its own ("iPad ·k3f9").
- **When the giver looks.** At housekeeping's turn, every five minutes,
  like everything periodic; a taker's offer is timed to the giver's next
  look, as between a library's devices. So a first connection can take
  five minutes. A giver can be told to look briskly for a while (a pace
  of its own on the room): step 2 sets it while the offering's dialog is
  open or a taker is part-way (agreed, above).
- **The third door** is a file ID of its own form, `n|<token>|kind|name`,
  beside Google's and the droplet's under `offeringKeyFetch`, so
  receiving is the code every recording already comes through: pieces
  of 16 MB, kept across a cut and a reload, the desktop app onto one
  file. The giver sends no more than 16 MB for one request and only the
  files the room lists.
- **Checked on arrival:** size, and the first and last 64 KB asked of
  the giver once more. A file changed on the giver's device between
  pieces is dropped whole and comes afresh.
- **While the giver plays** with During playback at "Only when not
  playing" (a phone's and tablet's setting from the start) it serves
  nothing, as it sends nothing to a shared library; the taker's pass
  ends and tries again at its next turn.
- **Tried** (docs/history/2.13.md, 2.13.016): the Mac's Chrome with the
  Mac's WebKit, with the Pixel's Chrome and with the iPad's Safari, each
  way, the last two over Wi-Fi: 7 MB and 86 MB whole and the same bytes.
  From the Mac to the iPad 5 MB a second; from the iPad or the Pixel, or
  to the Pixel, 1.2 to 2.5, so 10 GB is half an hour to two and a half
  hours. The Pixel as giver showed Chrome there failing a read of a
  stored file four times in five; repaired, it gave four times of four.
  Not yet in any app.
- **Left for step 2:** the offering's own file read through this door
  (`offeringRead` has no `n.` yet), waveforms, one room for each
  offering or one for the device, and the pace above.

## Step 2, as built (2.13.017 to 2.13.019)

Give, with its screens. docs/notes/sync.md, "Meeting another device",
says how it works, and tests/nearby2.js goes through all of it; here,
what was chosen in building it, for kr37 before step 3.

- **Where it is chosen.** Export → "A link (an offering)" now asks "Its
  recordings come from": "The shared library" (as before; closed, with
  the reason, where the library isn't shared or the device only
  receives) or "This device, over local Wi-Fi (Nearby)". So the third
  choice can be chosen in any library. "Playlists from different
  folders…" works for either.
- **One room for a library on a device,** not one for each offering.
  The link names the room and the offering (`n.<room>-<the offering's
  ID>`), so one check-in serves every offering the library gives, and
  the droplet's 300 rooms go as far as 300 giving devices.
- **Nothing in sync.php changed.** A room is what step 1 made it.
- **Making one takes the internet, once:** the room's name comes from
  the droplet's first answer, and the link carries it. After that the
  droplet is only where the two devices find each other.
- **The offering's own file stays on the giver's device** (with the
  library, in its own records) and is read over the connection. So the
  card can't say what the offering holds until the two have connected:
  it says "Looking for the device that gives it…", then "<the device>
  is there. Connecting: this can take up to five minutes, and is quicker
  while that device shows the offering's link", then the usual card.
- **How long connecting takes.** A giver looks every 15 seconds while
  the link's dialog is open and for ten minutes after it closes, after
  a device was seen in its room, and after anything was given (kept
  through a reload); otherwise at housekeeping's five minutes. So a
  link opened while the giver has sat idle can wait five minutes, as
  the plan agreed; one opened soon after it was made was offered Import
  11 to 13 seconds later in the trial.
- **The giver isn't there:** "<the device> isn't on this local Wi-Fi with
  37 Player open just now. This carries on by itself once that device
  is on the same local Wi-Fi with 37 Player open." On the card, which
  asks again every ten seconds while it is open; after Import, a toast
  once, and each track still to come says "Not on this device yet: it
  comes from <the device>, when that is on the same local Wi-Fi with
  37 Player open". A connection that drops part-way says "The
  connection to <the device> stopped part-way" (2.13.018) and is tried
  once more half a minute later; after that the recordings wait for
  housekeeping's turn (one small request to the room each five minutes
  while any wait).
- **Who is taking.** Each request for a recording says which offering
  it is for and how many recordings that device still waits for, and a
  device that has them all says so. The giver's row: "<the device> is
  taking it. Recordings still to go: 3.", "… stopped part-way. …" or
  "… has all of it (2:14 PM)."; the status bar: "Giving “<name>” to <the
  device>. Recordings still to go: 3", or with several, "Giving
  offerings from this device. Devices taking: …"; a toast when a
  device has it all. Kept only while the page is open, not stored.
- **Where its row is:** Settings → Shared library → Offerings, under the
  shared library's own, on the giving device only (no other device
  knows of it). In a library that isn't shared that part of Settings
  shows only these. Publish edition N, Copy link, Link with
  instructions, Turn off. "What it holds…" isn't on these rows yet.
- **Editions and Turn off** as every offering: the same link, the
  edition's number one more; turned off, only that it ended is kept
  (for 30 days, so an old link says so, while the giver is there).
  Expiry as chosen in Export.
- **A recording deleted or replaced since publishing:** the delete
  dialog says so first ("Given from this device over local Wi-Fi:
  <names>. Whoever takes it is told these recordings are no longer
  there. Publish its next edition afterwards"); the taker gets the rest
  and a toast ("recordings the device that gives it no longer has, so
  they won't come: 1"); the giver's row says it has changed, with
  Publish as its main button. A replaced recording counts the same:
  what the edition listed is no longer there.
- **A device that only receives** a shared library can give from
  itself: nothing is sent to the shared library by it.
- **The giver's own link** opened on the giving device says so. **A
  giver that is playing** with During playback at "Only when not
  playing": the card says "<the device> is playing, and gives nothing
  while it plays".
- **Follow isn't offered** on a Nearby offering's card: step 3.
- **No QR code:** the page has nothing that draws one; the link is
  copied, or sent with its instructions, which add "Its recordings
  come straight from my device: open the link while we are on the
  same local Wi-Fi."
- **The link's address.** From the website, the site it was made on;
  from the apps, 37player.com. That page can read a Nearby link only
  from 2.13.017, so a link made in an app works for others once this
  is on `main` and 37player.com.
- **Tried** (docs/history/2.13.md, 2.13.018;
  tests/timing/nearby/trial2.js): the Mac's Chrome, the Pixel's Chrome
  and the iPad's Safari on one Wi-Fi, each giving 89 MB in two
  recordings to the other two at once, every connection of the giver's
  cut once part-way. Nine takings of nine arrived whole, the same
  bytes; each cut taker carried on by itself; the giver's row and
  status bar followed. 1.3 MB a second between the iPad and the Pixel,
  2 to 6 or more with the Mac. In browsers only, not the apps.
- **Names.** A device that was never in a shared library had no name,
  so its taker read "A device ·c063 is there". kr37, 24 Dec: "Yes, ask
  for a name for a first Nearby offering." Asked once, before a
  nameless device's first (2.13.019); it becomes the device's name of
  Settings. A taker that has none is still "A device ·4a4c" on the
  giver's row.
- **Which server the room is on** (kr37, 24 Dec, for whoever runs their
  own or forks: "a text box for a link to something other than
  sync.php"): Settings → All settings → Server address, empty for
  37player.com's (2.13.019). A library's room stays on the server it
  was made on while it gives anything, so its links keep working; the
  link carries the server, so a taker needs no setting.
- **Size:** about 870 lines in the page (with 29 sentences in nine
  languages, 260 of them), none in sync.php; tests/nearby2.js, 275.

## Step 3, as built (2.13.022)

Follow. docs/notes/google-drive.md, "Keeping up", says how a followed
library keeps up, and tests/nearby3.js goes through this; here, what was
chosen in building it, for kr37 before step 4.

- **Follow sat above the door, as planned.** `followLook` and
  `followApply` didn't change: an edition from a device comes in as one
  from Google or the droplet does, whole, and what was here plays until
  the new recordings land. What was built is the one thing following
  never met before: the place an offering is read from being away most
  of the time.
- **The card has "Follow it"** for an offering given from a device,
  with a line of its own: "Each new edition comes from <the device>
  when the two devices are next on the same local Wi-Fi with 37 Player
  open." The followed library remembers whose device gives it.
- **The device away is the ordinary state, not a failure.** Wherever a
  followed library said "The offering couldn't be reached (error)", one
  given from a device says the card's words: "<the device> isn't on
  this local Wi-Fi with 37 Player open just now. This carries on by
  itself once that device is on the same local Wi-Fi with 37 Player
  open." On the rail, in Settings → The offering, and as the answer to
  "Look for a new edition now". Once in the log while it lasts.
- **When a follower asks.** There is no way to be told that the giver
  has come near: the follower has to ask the room. It asks (one small
  request to the droplet when the giver isn't there):
  - 3 seconds after the followed library is opened, as any followed
    library looks;
  - when this device comes back on line, or 37 Player back in front (a
    phone taken out at the Center, a laptop opened there), if the last
    try found the device away; at most once in five minutes;
  - at housekeeping's turns: 4 minutes after a try that found the device
    away, then 8, 16… up to every 6 hours, as a look that got no answer
    always did;
  - "Look for a new edition now", and Try again.
  A library followed while its giver was away, with nothing of it here
  yet, is filled the same ways (before, a first fill was tried again
  only at a start or by a press).
- **From another library** the six-hourly peek reads a followed Nearby
  offering as any other and marks "New" on its header; coming back on
  line or in front makes that peek due at housekeeping's next turn
  where the last one found the device away.
- **How long the meeting has to last.** The giver looks at its room
  every 5 minutes when nobody is about (step 2), so a follower that
  finds it there can wait up to 5 minutes for its answer; from then the
  giver looks every 15 seconds. Then the edition's file, then its new
  recordings at step 2's speeds. A follower that leaves part-way keeps
  the edition it had, and the recordings carry on at the next meeting
  (step 2's waits).
- **Never while playing,** on either side: a follower reads nothing
  while it plays (the look is owed, and made at housekeeping's first
  turn after), and a giver that plays gives nothing where During
  playback says so (the follower then says "<the device> is playing").
- **Turned off:** the giver keeps "turned off" for thirty days and its
  followers' looks say kr37's words for it ("Access to this library has
  been terminated by the offerer…"); after that, or with the giving
  library gone, a follower only ever finds the device away.
- **Settings → The offering** says how such a library keeps up, and
  that its link serves anyone on that device's local Wi-Fi; "Link with
  instructions" is left out there, its words being the giver's own.
- **Nothing in sync.php changed.**
- **Left for step 4 (Tidying):** Help and privacy.html say nothing of
  Nearby yet; step 1's switch, check-in and panel are still there.
- **Tried across the Mac, the Pixel and the iPad** (24 Dec;
  tests/timing/nearby/trial3.js, the Mac's Chrome, the Pixel's Chrome
  on USB, the iPad's Safari from the Mac's address), each giving in
  turn to the others, 82 MB the second recording. Nothing failed and
  every recording had the giver's bytes. "Follow it" was offered 16 to
  18 s after the link was opened and edition 1 (7 MB) whole 34 to 44 s
  after. The giver away: said by name on all three, the next look 4
  minutes on. The giver back with edition 2: found 16 to 24 s after the
  two met (the Pixel really sent behind its home screen and brought
  back: its own coming back in front made the look), then whole after
  5 s between Chromes on the Mac, 19 s on the iPad from the Mac, 28 s
  on the iPad from the Pixel, about a minute on the Mac from either,
  and 78 s and 121 s on the Pixel from the Mac and the iPad (step 2's
  speeds). Turned off said in kr37's words on all three. Not tried: the
  apps, and a real wait of minutes or hours between meetings.
- **The Linux app can't take part** (kr37's T470 on Debian, the same
  night): its web view has no WebRTC (docs/notes/platforms.md,
  "WebKitGTK: the Linux app"). Its card said the offering couldn't be
  read just now, with Try again; from 2.13.025 it says this device
  can't make that kind of connection, and that the link works in a
  browser such as Firefox or Chrome.
- **The iPad app couldn't take from the Mac app** (kr37, the same
  night; report 2026-12-25-045753-677ef7), **and does from shell
  2.13.2.** It found the giver and had its answer twelve times in ten
  minutes, and each time gathered no address of its own ("ICE new; this
  device's no addresses"). The Mac app offers `.local` names; on 23 Dec
  the same iPad app had connected with the Pixel's app, which offers
  real addresses. The cause: an iPad's or iPhone's app gets no names
  until the person allows it the local network, and iPadOS never asked
  (37 Player wasn't in Settings → Privacy & Security → Local Network).
  Shell 2.13.2 asks, before the first connection, as Android's does
  (docs/notes/platforms.md, "A direct connection between two devices").
  kr37 allowed it, and the iPad app connected to the Mac app in 8 to 17
  s and followed the offering, 9 tracks. The trial above used the
  iPad's Safari, which always could. **Left:** the iPhone app not
  tried; refused ("Don't Allow"), the card still says only that no
  connection could be made, where it could say where to allow it (for
  step 4's words; Android's refusal has the same gap on the card).
- **In the apps, by kr37 that night:** the Surface's app (Windows)
  followed a 9-track offering given from the Mac app and had all of
  it; the Mac's Chrome read the same link from the Mac app in 12 s.
  So the Mac app gives as it should, and the iPad app's trouble is its
  own.
- **Size:** about 75 lines in the page (with 4 sentences in nine
  languages, 36 of them); tests/nearby3.js, 214.

## Step 4, as built (2.13.034)

kr37, 25 Dec: "Yes, good. Let's do step 4.", to the tidying with one
part left in: the check-in by which a shared library's devices find
each other (see "Open, for kr37", answered).

- **Gone from the screens:** Settings → Shared library → More's "Try a
  connection to another device": its switch ("Let this library's other
  devices find this one"), Look now, the list of devices, Connect and
  test with its 20 MB each way, and their words in nine languages (15
  phrases). The note under its title had gone untrue: "A trial of
  something being built: a shared library whose recordings pass
  straight between its devices".
- **A library that had the switch on has it off** as it next loads
  (`loadState`), so no device goes on checking in at its library's
  noticeboard with no switch to stop it. The switch was in a release
  (#83, 24 Dec), so it could be on anywhere.
- **Left in, and reached by nothing on the screens:** the setting
  itself (`cfg.meet`), the check-in on a sync round's first request,
  and the connection between a library's devices, with its made-up
  bytes. tests/meet.js sets the setting by its hook, and so goes on
  trying the offers, answers, looks, limits and refusals that Nearby's
  rooms use too: that is what keeping it buys today. A room is no
  longer asked for made-up bytes (a taker could ask its giver for 64 MB
  of them before). Some 150 lines are so kept. **For kr37 to know:**
  the check-in exists only for a library on a server (sync.php's
  noticeboard). A library on Google Drive has none, so the shortcut
  for a Drive library (his own is one) would meet in a room, as Nearby
  does, and wouldn't use this. Taking the rest out later is a deletion
  in the page and a rewrite of meet.js onto rooms; sync.php's side can
  stay either way.
- **Refused the local network:** where Android, iPadOS or iOS has
  refused it, an offering's card and its giver's "ready" dialog say
  where to allow it (`peerDeniedSaid`; "Nearby devices" on Android,
  Settings → Privacy & Security → Local Network on an iPad or iPhone).
  Before, the card said only that no connection could be made. The
  log's lines about the question say "the system", not "Android".
- **Help:** "Giving playlists to other people: offerings" is rewritten
  (help/125): the two kinds and what each is for, Import now and
  Follow it, editions and expiry, opening a link in a browser or the
  app, and what local Wi-Fi needs (both open, a phone in front, up to
  five minutes to connect, carrying on, speeds as measured, the
  system's question, guest networks, the Linux app). It had said an
  offering needs a Drive library and that the apps can't open one.
- **privacy.html** has "Offerings given from your device, over local
  Wi-Fi": what the meeting place keeps (a device's name and four
  characters, when heard, a hash of its network; a note each to
  connect, with the device's address or name on the local network,
  gone when read or after ten minutes; all of it for seven minutes at
  most), what it never gets (the list, any recording), who can copy,
  and the apps' permission. **kr37 deploys it** with the site.
- **Nothing in sync.php changed:** its noticeboard still answers a page
  that checks in (an older page with the switch on), and nothing needs
  deploying for this step but the page and privacy.html.
- **Size:** the page 220 lines shorter (294 out, 71 in), tests/meet.js
  31 shorter.

## Decided (kr37, 24 Dec)

- **The droplet is the meeting place for anyone's devices:** "Yes, as a
  meeting place is totally fine." A room stores nothing of theirs; it
  gets a limit on rooms and their size.
- **Finding each other on the local network, without the droplet**
  (kr37: "it could even be possible for devices to just find each other
  on a local network (maybe not all guest networks)?"): later, and in
  the apps only. A web page can't look around a network; the shell could
  announce itself and listen (Bonjour/mDNS, with iOS's and Android's
  permissions for it). Its gain is working with no internet at all. A
  guest network that keeps devices apart defeats both ways: the two
  can't connect however they met.
- **Several takers at once if it comes easily, not otherwise** (kr37:
  "While it seems preferable that multiple followers could receive
  simultaneously, not strongly so. I'd consider telling the giver that
  it only works one receiver at a time, if that were helpful"). The
  connection keeps a line to each device and answers each in turn
  (`peerLinks`, `peerServe`), so several is the natural form and a
  one-at-a-time rule would be code of its own. Built open to several;
  his rule is in reserve if step 2's trial shows a giver struggling.

- **Give first, Follow after it has been tried** (kr37, 24 Dec: "Yes").
- **A recording the giver has since deleted or replaced** (kr37, 24 Dec:
  "Agreed. It might be good to tell the giver when they delete
  something that track is in an offering."): nothing is held back
  specially. The giver serves a recording while the device still has
  it; a taker is told which ones are no longer there and gets the rest;
  the giver's row says to publish the next edition. In a library used
  in place a file can be removed outside 37 Player, which nothing here
  could prevent. For step 2: deleting a track that a Nearby offering
  lists says so first.
- **Only while the giving library is the open one** on the giver's
  device (kr37, 24 Dec: "Fair enough. Let's try this out for a while
  before adding complexity."). Another library open, takers see that
  the giver isn't there just now, and carry on when it is back.
- **A phone as the giver** is allowed (kr37, 24 Dec: "Yes"), the dialog
  on a phone saying to keep 37 Player in front with the screen on while
  it is being taken. The Pixel gave 86 MB at 2 MB a second so.
- **The words** (kr37, 24 Dec: "I think Wi-Fi isn't quite clear enough,
  as some people may think of Wi-Fi as just how they connect to the
  internet. How about 'local wifi'?"): "local Wi-Fi" wherever the page
  said "over Wi-Fi", written as the page writes Wi-Fi; "Nearby" and
  "from this device" stand.

- **The link is the key,** as with every offering: no approval of each
  taker (kr37, 24 Dec: "At this point, I'd rather avoid the extra
  approval step."). He had asked whether the question was about wide
  copying, as a cloud offering's link allows ("someone puts the link on
  Twitter"); a Nearby link passed on gives nothing to anyone off the
  giver's network or while the giver's 37 Player is closed. Approval
  stays possible later, for a network shared with strangers.
- **The giver sees who is taking,** in two places (kr37, 24 Dec: "The
  giver's row seems quite handy. How about something similar in the
  status bar as well?"): the offering's row in Settings → Shared
  library → Offerings (which device, how far; Turn off beside it), and
  the status bar while a device is taking, as it carries every other
  job.

## Open, for kr37

The six of 24 Dec were answered ("Decided", above). One since, before
step 4, and answered (its end):

- **Should a shared library's offerer choose where the recordings come
  from at all?** kr37, 24 Dec, after trying step 3: "When there is a
  shared library, it doesn't make so much sense to me that we make the
  offerer choose which mode of sharing. Maybe it's more work for us
  (too much complexity?) and maybe I just need to play with this all
  more before I'll really be clear in my mind, but right now it seems
  like it'd be simpler, when there's a shared library, for wifi sharing
  to just be a way of reducing bandwidth usage with the ISP." Not
  decided. What it would mean: in a shared library an offering is
  always the shared library's (as before Nearby), and Export asks
  nothing; "This device, over local Wi-Fi" is offered only where there
  is no shared library to give from, so nobody ever chooses. The local
  Wi-Fi then becomes a shortcut under both: a device that needs a
  recording asks a device on the same Wi-Fi that has it, and fetches it
  from the cloud as now when none answers. This is not option 1 (out,
  above): every recording keeps its cloud copy, so one that isn't here
  still has one answer. It would use what step 4 was to take out (the
  check-in on a shared library's sync rounds, by which its devices find
  each other), so **that part of step 4 waits for his answer**; Help,
  privacy.html and the words don't.
  **kr37, 25 Dec**, having listed what users are offered (a .zip or
  .37p file; a shared library; an offering that needs a shared library;
  an offering over local Wi-Fi that needs none): "I guess I'm ok with
  just that, actually." Read here as: Export's choice stays, and the
  shortcut isn't built now; he was asked to confirm with step 4's
  go-ahead. His own case for the shortcut (a 50 GB library to his own
  devices with the home allowance used up) has a way round already:
  follow a local Wi-Fi offering, then Copy to another library into the
  Drive library joined with "Only what I choose"; tracks keep their
  IDs, so the recordings fill in and nothing is fetched again
  (docs/notes/libraries.md, "Copy to another library"). Read in the
  code, not run as a chain. **Answered, 25 Dec:** asked what keeping
  the two apart saves, and told (the choice saves nothing by itself;
  the shortcut means every device a giver, knowing who has what, two
  sources for each recording, always looking, and the system's
  question for everyone), he agreed to keep both as they are, with
  the check-in left in: "Yes, good. Let's do step 4." ("Step 4, as
  built").
