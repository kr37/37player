# Nearby: an offering given from one device, over the same Wi-Fi

A plan for kr37 to read, 24 Dec 2026. **Step 1 is built** (2.13.016, on
`dev`: "Step 1, as built" below); nothing has a screen yet. It takes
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

## Open, for kr37

- **The link is the key,** as with every offering ("Anyone who has the
  link can copy these recordings"), or the giver approves each taker?
  Suggested: the link is the key, the row showing who is taking. kr37,
  24 Dec, asked whether this is about wide copying: "for a classically
  shared cloud library, an offering is set up to be widely disseminated,
  perhaps greatly infringing copyright laws. I see that as somewhat
  useful if our international leaders wanted to share a playlist to
  Centers [...] Other than that, maybe it's not so terribly good to be
  widely disseminating. I could take some pop star's songs and share
  them, and someone puts the link on Twitter." Answered: a Nearby link
  passed on gives nothing to anyone off the giver's network or while
  the giver's 37 Player is closed; approving would only matter on a
  network shared with strangers. His choice awaited.
