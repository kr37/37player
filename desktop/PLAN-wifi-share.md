# The Wi-Fi share: a shared library whose recordings stay on its devices

**Put aside on 24 Dec 2026** (kr37: "OK, option 1 and 2 are out", this
plan being option 1; desktop/PLAN-nearby.md has his words and what takes
its place: an offering given from one device). Steps 0 and 1 below are
built and stay as the connection Nearby uses; steps 2 to 4 are not to be
built. The rest of this file is as it stood that morning.

Agreed with kr37 on 23 Dec 2026 ("Wifi sharing"), to build now, in a
Claude Code session on his Mac with the iPad and the Pixel attached.
**Built so far** (23 Dec): step 0 (shell 2.13.0) and step 1 (page and
sync.php 2.13.000; docs/history/2.13.md, and docs/notes/sync.md, "Meeting
another device"). Step 1 was tried across the devices and audited
(desktop/AUDIT-wifi-share.md), and the audit's fixes are made (2.13.005
to 2.13.014, sync.php 2.13.012; 24 Dec). Step 2 is next: "Step 2, after
the audit" below has what the audit and the talk of 23 Dec added to it. It gathers the design of 21 Nov (talked through
in "Wi-Fi library sync for 37player"; until now only in the `wifitest`
branch's NOTES.md, and since today word for word in docs/history/2.12.md,
23 Dec, "The Wi-Fi share: the plan to build it"), where it sits among the
kinds of sharing (desktop/PLAN-sharing.md, "How the recordings travel",
19 Dec), and what has changed since: the iPad and Android apps, and
`sharedFetch` as the one door every request to a shared library goes
through.

## What it is

A shared library like any other (two-way, Everything or Only what I
choose, Receive updates only, History, Review changes), with one
difference: **the droplet holds only the library's records. Its files
never go there.**

- **On the droplet** (sync.php), as now: the library document and its
  versions, who saved each and what it changed, each device's logs. New:
  a noticeboard, through which devices find each other, and each device's
  list of the files it holds.
- **Only on the devices:** recordings, artwork and waveforms. They pass
  straight from one device to another over the local network (WebRTC, a
  data channel), from any device that holds the file, whenever both have
  the library open on the same Wi-Fi.
- **No master device.** A playlist change made anywhere reaches every
  device through the droplet, with no two devices on at once. Only a new
  file needs a meeting: a device that holds it and a device that wants it,
  both open.

kr37's two aims (21 Nov): a setup like IKRC's needing no cloud library;
and part of a large library (100 GB) put on a phone now and then, before
a trip. The second is Nearby (a one-off copy between two devices, "Later"
below), on the same connection.

### The case kr37 asked about (23 Dec)

"If kr62 on her personal MacBook imports some tracks, and the always-on
iPad picks them up, and then later, her MacBook is off, but [a meditation
room's] MacBook is opened, will [it] get the tracks from the iPad?" **Yes.** A file
comes from any device that holds it, whoever imported it (as today any
device holding the very recording sends it, whatever `audioFrom` says:
docs/notes/sync.md, "Sending"). What it needs: the iPad holds those tracks
(Everything, or playlists it chose that use them), has the library open
and its screen on, is on the same network, and isn't in the middle of a
session ("While something plays", below).

## Decided

- **Records on the droplet, files device to device, no master** (21 Nov;
  kr37, 23 Dec: "sharing using the droplet just to hold the DB but not
  the actual files").
- **Same network only:** no STUN or TURN server. A phone on mobile data
  never pulls gigabytes, and nothing of a recording passes through the
  droplet. A network that keeps devices apart (guest Wi-Fi) can't be used;
  a phone's hotspot is the way round. (21 Nov.)
- **A round every 3 minutes, as every shared library** (kr37, 23 Dec: "I'd
  really consider 3 minutes, keeping it the same as other shared
  libraries. If someone is knowledgeable and desperate, they can Sync now.
  I don't think we need have instant sync for a Wifi shared library.").
  So no new clock: what devices say to the noticeboard rides on the round
  they already make.
- **People make their own** (kr37, 23 Dec: "I'd prefer for others to be
  able to make their own Wi-Fi share without me"), and **any library that
  isn't shared can become one** (the same day), as a library becomes a
  Drive library today.
- **The shell changes go in now,** so the first App Store and Play
  versions have them (kr37, 23 Dec: "Yes, please proceed to make things
  ready for App/Play store submissions"). Step 0.
- **Deleted recordings** (21 Nov): with no shared copy, a recording
  deleted everywhere would be nowhere once Undo's copy goes. A device that
  can read its free disk space keeps deleted recordings 30 days, the
  oldest going first when space runs low; a browser, which can't, keeps
  Undo's copy only, and the library says so plainly.
- **Built in Claude Code with the devices attached** (kr37, 23 Dec): the
  shell changes need builds put on the iPad and the Pixel, and a
  connection that fails has to be looked at on both ends at once.

## How devices meet

A web page can't look for devices on its network, so they meet through
the droplet, under the library's join code.

- **Checking in:** each round's first request (`op=state&have=N`, made
  anyway) carries the device's name and when its next round is due.
  sync.php notes when it last heard from each device and from which
  network (a hash of its address, not the address), and its answer says,
  in headers, who else has checked in during the last few minutes (and
  whether from the same network, so a phone on mobile data doesn't try),
  and whether a note is waiting for this device. (Built, 2.13.000; only a
  device whose switch is on says its name.)
- **Each device's list:** the names (`<id>.<rev>`) of the files it holds,
  sent when it has changed, at most once a round. From these a device
  knows who to ask, a track's note can name the devices that hold its
  recording, and "only on this device" can be counted. A list, not
  `audioFrom`: `audioFrom` names one device, and the answer wanted is
  every device.
- **Notes:** small messages left for another device (WebRTC's offer and
  answer; 64 KB at most, gone after ten minutes).
- **Who starts:** a device that wants a file a present device holds, and
  also a device that has just saved a version naming files only it holds
  (it knows the others will want them: without this, kr62 importing and
  closing the Mac five minutes later could leave before the iPad had
  asked). It makes the connection's offer, waits for its addresses to be
  gathered, and leaves it all as one note.
- **The answer:** the other device finds the note at its next round (up to
  3 minutes; at once with Sync now there), answers, and begins trying to
  connect. Its attempt lasts well under a minute, so the first device has
  to pick the answer up promptly, and it can't be told. As built
  (2.13.000): the first device knows when the other's next round is due
  (each says so as it checks in) and writes into its offer when it will
  look for the answer: 5, 15 and 25 s after that round is due, each a
  timeout set once; then it lets the attempt go until its own next round.
  The other device, finding the offer, answers 4 s before the next of
  those looks, and not at all once they've passed, so it never begins an
  attempt nobody will complete. No loop, and nothing held open on the
  droplet.
- **Once connected,** the two stay connected while either still wants
  something the other holds, and for a few minutes after; either may ask
  the other for files. Nothing connects when nothing is wanted.

**How long, then:** a new recording starts moving within about 3 minutes
of both devices being open, usually sooner; Sync now on the device being
waited for starts it at once. A track pressed on a device that hasn't its
recording waits the same way, unless the two are already connected. Before
a session, Playing's "N can't play yet" says so, as now.

## How a file travels

- **One door.** `sharedFetch` already sends a Drive library's requests to
  `driveFetch` and an offering's to `offeringFetch`. For a Wi-Fi share,
  the requests for files (`op=file`, `op=peaks`, and what `op=list` and
  `sharedServerHead` answer) go to a connected device instead, and come
  back as the `Response` sync.php would give: the same 16 MB pieces by
  Range, a 206 with its Content-Range. So `sharedReceive`, the desktop
  app's writing straight onto one file (`sharedReceiveOnDisk`), carrying
  on after a break, typing a file by its content, a pressed track first,
  and the holds by name all stay as they are. Everything else (`state`,
  `history`, `changes`, `log`, `readcode`) goes to sync.php as now.
- **On the channel:** one ordered, reliable data channel per pair of
  devices; a small request and its answer (a header, then the bytes in
  64 KB messages, the size the November test used in every engine, held
  back while the channel's buffer is full). A device answers from where
  the file lies: the desktop app reads the piece from the disk (never the
  whole file through the page), a browser slices the stored blob.
- **Sending becomes serving.** A Wi-Fi share has no `sharedUploadFiles`
  pass: a device sends its list, and answers when asked. sync.php refuses
  a file put to such a library, so a page that doesn't know the kind can
  never fill the droplet.
- **Every wait has an end** (question 3): a connection that isn't made
  within its time, a request with nothing arriving for 60 s
  (`NET_QUIET_MS`'s rule), a channel that closes mid-piece. Each fails as
  a network failure does today, the piece is asked for again from that
  device or another, and the background log says why. One place makes and
  limits these requests, as `fetchWithLimits` does for the network.
- **While something plays** on a device, the "During playback" switch
  decides whether it serves, as it decides sending today (kr37, 23 Dec:
  "I'd have the usual Allow when playing switch still apply to these
  shares"). Where it's at "Only when not playing" (where phones and
  tablets start), a puja on the iPad is never disturbed by another room's
  Mac catching up, and the waiting device's note says the iPad is playing.
- **A screen that's off serves nothing.** A page asleep can't check in or
  answer. "Keep syncing with the screen off" (`sharedAwakeCheck`) counts
  serving under way as something to send, so a transfer isn't cut off by
  the screen; but a device nobody has woken isn't "in". IKRC's iPad keeps
  its screen on.

## What a person sees

- **A track not here yet:** "On its way from the Mac" while it comes;
  "Waiting for the Mac or the iPad to be open on this Wi-Fi" when devices
  hold it but none is in reach; today's "it was to send this copy, but no
  longer has it" when no list has it (`sharedTrackMissing`,
  `sharedMissingNote`).
- **Settings → Shared library:** that this library's recordings are kept
  on its devices and not on 37player.com; its devices, each with when it
  was last open and how much of the library it holds; "N recordings are
  only on this device", with what to do (open another device on this
  Wi-Fi).
- **"In sync"** (`sharedCoversLibrary`) means every recording here is
  also held by at least one other device. Until then the button says how
  many are only here, and the backup advice a joined device normally
  never gets still applies: a Wi-Fi share on one device protects nothing.
- **Closing or switching library** with recordings only here asks first,
  as "Still sending audio" does today (`leavingOnPurpose`): "N recordings
  are only on this Mac. The other devices can't get them until it's open
  again."
- **Leaving** with recordings only here: said in the leaving dialog; the
  tracks are withdrawn as unsent tracks are today
  (`sharedWithdrawUnsent`).

## Making one

- **From the app:** where a library is shared today (Settings → Shared
  library, New library, the Install guide), a third place it can be kept
  beside "I have a join code" and Google Drive: on this library's own
  devices. It asks for the library's name and this device's name, makes
  the library on 37player.com, and shows its join code with Copy. The
  other devices join with "I have a join code"; the server's first answer
  says what kind it is (as it says a code only reads), so there's nothing
  more to ask. Its name on screen is to settle (kr37 has called it a
  "Wi-Fi share"); nine languages.
- **sync.php, with no join code:** one request that makes a Wi-Fi share
  and nothing else. Guardrails (21 Nov, to settle as it's built): such a
  library never takes a file; a version capped (say 5 MB); its history
  shorter (30 days, at least 30 versions; about 70 IKRC-sized libraries
  to a GB by November's estimate, to measure on a real `state/` folder);
  a few made per address a day and a ceiling for all; one unused for a
  year removed, with a warning in the app first; a switch in
  `sync-config.php` that turns making off; the code generated (sync.php's
  16 letters). `php sync.php create` gets the same kind for whoever runs
  a server.
- **What this changes elsewhere, when it ships:** NOTES.md's standing
  decision "The droplet hosts Centers' libraries only" (individuals'
  recordings still never go there; their Wi-Fi shares' records now can);
  privacy.html (what 37player.com keeps for such a library: its
  playlists and track details, device names and logs, when each device
  was last open and from what address, no recordings); Help's "Shared
  library"; TODO.md's "Droplet shares behind a switch in All settings".

## The devices and their permissions

What was known, and what step 1's trial found (23 Dec, kr37's Wi-Fi,
eleven instances in one library on the test site, "Connect and test" in
each). The November results (SKBC's Wi-Fi, 21 Nov) are in
docs/history/2.12.md with the design; the trial's, in docs/history/2.13.md
("The Wi-Fi share: step 1's trial").

| Where 37 Player runs | Known before | Step 1's trial (23 Dec) |
|---|---|---|
| The Mac app | Worked on macOS 12 (the Mac mini), 5–8 MB/s. Apple's TN3179: traffic from a WKWebView needs no local network permission. | The M6 (macOS 27.3, shell 2.12.2) connected with the Pixel's app, the Surface's Edge and its own Safari (24.7 MB/s to Safari, 6.1 from it, on one machine). It offers names. Its first try, with Safari, failed: one of its two names came within 5 s and it never began checking; 94 minutes later the same pair connected in 19 s. kr37 saw no question from macOS. The cause isn't shown: for the audit. |
| The iPad and iPhone app | Not tried. TN3179 says the same of a WKWebView on iOS, so probably no prompt. `NSLocalNetworkUsageDescription` is in shell 2.13.0 all the same. | The iPad's (shell 2.13.0) connected with the Pixel's app. It sent only 0.5 MB/s (20 MB in 37.6 s) and received 3.6: for the audit. The iPhone not tried. |
| Safari, Mac and iPad | The MacBook's Safari worked (21 Nov). | The two connected with each other in 5 s of the offer's coming (3.7 and 2.5 MB/s); the iPad's with the Surface's app; the Mac's with the Mac app and the Pixel's Firefox. Names on both sides each time. |
| The Android app | Built for Android 17 (`targetSdk` 37), which keeps an app off the local network without `ACCESS_LOCAL_NETWORK`; a web view takes the app's state. | Shell 2.13.0 has the permission; the page asks for it (`peerAllowed`), and kr37 allowed it. The Pixel (Android 17) offers its real addresses, IPv4 and IPv6, and doesn't use the other's names: it connects when the other reaches it (its path says prflx). Connected with the Mac app (11.6 MB/s from the Pixel, 2.5 to it) and the iPad app. |
| Chrome, Android | Never connected to the Mac mini's app on 21 Nov, with real addresses and with "LAN Checks for WebRTC" off. Cause unknown. Chrome is also putting WebRTC to local addresses behind its own prompt. | **Connects once Android's "Nearby devices" is allowed for Chrome** (Settings → Apps → Chrome → Permissions; Android 17's local network permission is in that group). Without it, five tries with the iPad's Safari failed alike: Chrome (159) gave its real addresses, took Safari's answer and never began checking, and Safari's checks to those addresses failed in 15 s. Chrome asked nothing, then or after, and the site's permissions in Chrome list nothing for the local network. With it allowed (kr37, 23 Dec) the same pair connected in 9 s (5.1 MB/s to the iPad, 0.9 from it). So the cause of 21 Nov's failures is probably the same. |
| Firefox, Android | Worked (21 Nov). | Connected with the Mac's Safari three times (4.1 and 5.5 MB/s). It offers names, over udp and tcp. Each connection was lost a minute or so after its test, probably when Firefox left the screen. |
| The Windows app (WebView2) | Not tried. | The Surface's (shell 2.12.2) connected with the iPad's Safari (3.6 and 2.1 MB/s), and the Surface's Edge with the Mac app (3.2 and 2.7). Names on both sides. The HP not tried. |
| The Linux app (WebKitGTK) | No WebRTC on Debian (kr37's T470, 25 Dec: docs/notes/platforms.md, "WebKitGTK: the Linux app"). | Not tried. Where `RTCPeerConnection` is missing, the library says this device can't take part. |
| Chrome and Firefox on a computer | Firefox's names weren't resolved by WebKit on 21 Nov (it connected the other way round). | The Mac's Chrome 159 and Firefox 162 connected both ways in 8 s through the local test server (one machine, 20 MB each way). Not tried on the test site, where Chrome's own prompt would apply. |

- **Names for addresses: the shell doesn't supply the device's address**
  (decided from the trial, 23 Dec). Apple's engines, Windows' and Firefox
  offer `.local` names and resolved each other's; Android's web view and
  Chrome offer real addresses, so a device that offers names reaches
  them, and that is enough to connect. No pair failed for want of an
  address: the two failures were the Mac app's first try, which worked
  at the second, and Android's Chrome, which Android kept off the
  local network until kr37 allowed it. Step 0's "the device's local
  address" is not built. It would be wanted only for two devices that
  both offer names and can't resolve each other's; none turned up, and
  the Linux app is the one to watch.
- **A device that can't connect** says so in the library's settings, with
  the reason when there is one (the permission refused, no WebRTC here),
  and still syncs the records.
- **For step 1's audit, from the trial:**
  - A page off screen or in the background doesn't answer until its sync
    next runs, and a phone's may not run: the Pixel's app answered
    Chrome's offer 320 s late, and Chrome behind another app never took
    an answer. Step 2's sender waits and tries again; the panel should
    say "open it there".
  - A connection ends when a phone's browser leaves the screen
    (Firefox, and the Pixel's app when its Wi-Fi went off), so a file
    part-way must pick up where it stopped.
  - The speeds, looked into the same evening (docs/history/2.13.md,
    "The Wi-Fi share: why a connection is slow"): it isn't our sending.
    About 1 packet in 100 is lost between the Mac and the Pixel over
    this Wi-Fi, either way, and the connection's own congestion control
    then holds one connection to about 1 MB/s to the Pixel and 2 from
    it, whatever the piece size or the buffer marks. Plain TCP over the
    same Wi-Fi carried 12 MB/s both ways, and Chrome to Chrome on one
    machine 28 to 44. Several connections at once carry more: 1, 2, 4
    and 8 gave 1.0, 1.7, 2.7 and 3.9 MB/s to the Pixel. **For step 2 to
    decide:** one connection (an hour-long MP3 in about a minute, a
    first fill of a big library in hours), or a few at once for a big
    transfer; pieces are asked for one by one, so more connections can
    come later without changing what travels.
  - The Mac app's first try (above): whether a first use needs a second
    go, or macOS's local network record matters (the app has no
    `NSLocalNetworkUsageDescription` on macOS; the record made for it at
    that minute says multicast isn't allowed, and it connected later all
    the same).
  - Android's Chrome: it asks for nothing, so a person there has to be
    told to allow "Nearby devices" for Chrome in Android's settings.
    Done in 2.13.004: a connection that doesn't open there says so, in
    its reason and in the panel (`peerChromeOnAndroid`). Step 2's
    library should say it too.
  - A device counted as "in" for 7 minutes after it closed, so a try
    with it waited for an answer that couldn't come. Done in 2.13.004: a
    closing page leaves the noticeboard (`peerLeaveOnClose`); an app the
    system ends, or a phone's page left in the background, still counts
    for the 7 minutes.
  - Two devices may carry one name; a library copied to another device
    takes the switch with it.
  - A 131 MB file didn't arrive in the Mac's Safari from the test
    site's library ("NotReadableError", then "-1 bytes instead of
    137825106"): not the Wi-Fi share's, but step 2 stores the same way.

## The order of building

0. **The shell, on `desktop`** (built, shell 2.13.0, 23 Dec; the one shell version the stores get):
   Android's `ACCESS_LOCAL_NETWORK` and its asking; iOS's
   `NSLocalNetworkUsageDescription`; a command for the disk's free space
   (also wanted by TODO.md, "Switching from partial to full sync"); the
   device's local address was to come if step 1 showed it's needed, and it didn't. A new command the
   page calls makes this 2.13.000 and shell 2.13.0 (NOTES.md, "Version
   numbers"). desktop/PLAN-stores.md lists them with the rest of the
   shell's store work.
1. **The connection** (built, 2.13.000 to 2.13.004, 23 Dec; tried the same day, the table above; audited, and the audit's fixes made, 2.13.005 to 2.13.014). The noticeboard in sync.php; in the page, checking
   in, notes, connecting, and a request for a piece of a file with its
   limits; a small panel in Settings ("Try a connection to another
   device": who's in, connect, a 20 MB test each way, the path taken), so
   any device can be tried with no console. Then a round on the MacBook's
   app and Safari, the iPad's app and Safari, the Pixel's app, Chrome and
   Firefox, and the table above filled in. **Then its audit** (below),
   before anything is built on it.
2. **A Wi-Fi share.** The kind in sync.php (`create`, files refused); each
   device's list; `sharedFetch`'s file requests going to a device;
   serving; the tracks' notes. Made on the test site by kr37 with
   `php sync.php create` until step 4.
3. **Living without a cloud copy.** "In sync" and "only on this device";
   closing and leaving; deleted recordings kept 30 days where the disk's
   free space is known; what Roll back and Bring back say when a recording
   is nowhere.
4. **Making one from the app,** with its guardrails; privacy.html,
   NOTES.md, Help.
5. **Later, not planned here:** Nearby (a one-off copy between two
   devices, chosen on the receiving one with What's on this device's
   tree); any shared library taking a file from a device nearby that
   already has it, before the cloud (desktop/PLAN-protections.md, "Later":
   the Mac's recovery); "Move this shared library" between 37player.com, a
   Wi-Fi share and Drive; a Wi-Fi share whose records are on Drive.

Each step is its own versions, history entries and tests, and can be
paused after any of them.

## Stability

NOTES.md's eight questions, for this work as a whole; each version's
history entry says which it touched.

1. **Playing is never interrupted:** whether a device serves while
   anything plays is the existing switch's to say, and receiving waits as
   now. A
   connection being made or lost touches no player.
2. **A press is answered at once:** making a library and the test panel
   close their dialog first, then work, with the status bar saying what.
3. **Nothing waits forever:** this is the new crossing (another device).
   Every connection attempt, request and piece has its limit, and copes
   with no answer, a late answer, two answers, and an answer after a
   reload.
4. **Nothing waits and checks:** checking in rides on the round; the one
   place something asks again is the answer to an offer, three times at
   most, by timeouts set once. Serving is set off by a request arriving.
   If devices tidy anything on a clock, it's a line of `housekeeping`.
5. **Quiet when idle:** no connection with nothing wanted; a device's
   list is sent only when it has changed, and made from what the round
   already knows, not by a pass over the library.
6. **Nothing slow holds what others need:** a piece is read off the main
   thread's path the way sending reads today (a `DiskBlob`, a piece at a
   time); serving takes its turn behind this device's own receiving.
7. **If it freezes, something notices:** the round's ten-minute watch
   (`sharedRoundBegin`) counts a piece arriving from a device as progress,
   and names the device and the step when it gives up.
8. **Simple:** one module for the connection, one door (`sharedFetch`),
   the same pieces. Nothing in receiving knows where a piece came from.

**The audit** (NOTES.md: "A new audit is for a new kind of crossing (the
Wi-Fi share)"): after step 1, in the manner of desktop/AUDIT-boundaries.md
and for this crossing only: what each side does when the other vanishes
at each point, a page hidden or a screen locked mid-piece (25 s of
silence, then back by itself, on 21 Nov), two devices offering to each
other at once, a device under two names, a clock that's wrong.
**Done, 23 Dec: desktop/AUDIT-wifi-share.md.** It settles the trial's
list above (the Mac app's first try, the 131 MB file, a page frozen in
the middle of a transfer), says what step 2 leans on, and ends with
its findings in order. F1 to F11 are fixed (2.13.005 to 2.13.014); F12
is to try on devices; F13 (the Mac app suspended when its window can't
be seen) is fixed in shell 2.13.1.

## Tests

- Two pages in one Chromium connect to each other (the November test page
  ran so), with sync.php served as the other sync tests have it
  (tests/README.md): meeting, a file in pieces, a break mid-piece carried
  on from another device, serving held while playing, the lists, "only on
  this device", a library that refuses files.
- The engine's merge isn't touched. Run the sync tests the change reaches
  (share, e2e, pieces, piecesdisk, presscoming, receivepace, netlimits,
  earlyend, leave) and ask before a full run.
- On real devices: step 1's panel, its results sent with Send feedback.

## Step 2, after the audit

What the audit (desktop/AUDIT-wifi-share.md) and the talk about its
findings (kr37, 23 Dec) settled for step 2, beyond "How a file travels".

- **sync.php advises who holds what.** kr37: "I think I was expecting
  that sync.php had clear understanding of the library on each device,
  and would be advising where to get files, and that requests would
  always be to gather files from somewhere else." So each device's list
  (the recordings it holds, by ID and revision) goes up with its round,
  and a device wanting a file is told which devices that are in hold it.
  A request goes only to a device said to hold the file; nothing is
  asked around.
- **A fingerprint for each piece.** kr37: "It seems that anyone on that
  wifi library could send the wrong audio." The device that adds a
  recording writes a fingerprint of each of its pieces into the
  library's records, which only a device with the full code can change;
  the receiving device checks every piece it is given against it, and a
  piece that doesn't match is dropped and asked of another device. Then
  it doesn't matter who served it: a device that only reads, a damaged
  copy, or someone under a device's name. This is what closes the gap
  the noticeboard's keys leave (2.13.012: the first device in under a
  name is that device to the others), down to who appears to be there.
  To settle first: the hash (the page has no SHA-256 of its own, and
  `crypto.subtle` wants a secure context), and where the fingerprints
  live so the library's list doesn't grow by them.
- **Pieces of one file from several devices.** kr37: "So, we're getting
  pretty close here to basic Bit Torrent functionality." With pieces
  asked for by Range and checked one by one, two devices can each serve
  different pieces of one file, and a piece lost with one connection is
  asked of another. Built in that order: one device at a time first, the
  rest following from the first two points.
- **"The connection was lost" is how a phone's turn ends.** Measured on
  the Pixel: a page that leaves the screen stops carrying bytes within
  8 s, and both ends call the connection lost 24 s after. Not a fault,
  and not said as one: the receiver keeps the pieces it has and goes on
  with another device, or with that one when it is back.
- **What the fixes already give step 2:** a device past its due time is
  taken as not there (`peerOverdue`, 2.13.011) and isn't waited for; a
  request given up closes its connection, so the next goes elsewhere
  (2.13.006); a device that found an offer too late offers in return
  (2.13.010); a phone working in the background does the asking, and
  isn't on the noticeboard meanwhile (2.13.011).
- **"A computer left open will serve":** the Mac app does from shell
  2.13.1, which asks WebKit not to suspend its page while the window
  can't be seen (the audit's F13). Still against it: Safari on a Mac
  suspends a hidden page after four minutes, as does the app on a Mac
  before macOS 14; and Chrome slows a hidden tab's timers, so its rounds
  come late (covered by 2.13.010, not cured).
- **Serving from a browser's storage:** "a browser slices the stored
  blob" (above) holds for WebKit, where a slice is only read. Chromium
  must not slice a stored recording (`recordingBytes`; platforms.md): it
  serves by reading the stream to the place wanted, or from a copy it
  already holds in pieces. To measure before it is built.
- **The three idle minutes** before a connection closes are looked at
  again once files travel.

## Open

- **Its name on screen.**
- **The waveform and the picture** of a track whose files haven't come:
  a flat stand-in and no picture until they arrive (decided by "only the
  records on the droplet"; small, so they come first when a connection
  opens).
- **A join code that only reads** on a Wi-Fi share may use the
  noticeboard (its notes, and in step 2 its list of the files it holds),
  be served, and pass on the files it holds to other devices, as it
  already sends its own log (kr37, 23 Dec: "We don't want read-only
  followers changing playlists and audio, but it's not that they can't
  post at all"; "To me 'read-only' means the receivers can't change
  what's on the offerer's laptop"). Step 1 built the noticeboard's part.
- **How long a device counts as "in"** after its last round, and the few
  minutes a connection idles before closing: 7 minutes (two rounds and
  one more) and 3 minutes, as step 1 built them (kr37, 23 Dec: "Yes,
  that's great"). With them: a page says it is leaving when it closes, as the switch
  going off does, so a closed device isn't listed for 7 minutes more
  (2.13.004); and the 3 minutes are looked at again once step 2
  carries files.
- **The guardrails' numbers** (Making one), and whether the app warns a
  year-unused library's devices before it goes.
- **A library already shared** (on the droplet or Drive) becoming a Wi-Fi
  share: with "Move this shared library", later.
- **The old test page** (`p2p-test.html`, `.js`, `.php`, on `wifitest`
  only): step 1's panel replaces it; the branch can go once step 1 is
  tried.
