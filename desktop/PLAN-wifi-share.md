# The Wi-Fi share: a shared library whose recordings stay on its devices

Agreed with kr37 on 23 Dec 2026 ("Wifi sharing"), to build now, in a
Claude Code session on his Mac with the iPad and the Pixel attached.
**Built so far** (23 Dec): step 0 (shell 2.13.0) and step 1 (page and
sync.php 2.13.000; docs/history/2.13.md, and docs/notes/sync.md, "Meeting
another device"). Step 1's trial across the devices and its audit come
before step 2. It gathers the design of 21 Nov (talked through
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

What's known, and what step 1 has to find out. The November results
(SKBC's Wi-Fi, 21 Nov) are in docs/history/2.12.md with the design.

| Where 37 Player runs | Known | To do or try |
|---|---|---|
| The Mac app | Worked on macOS 12 (the Mac mini), 5–8 MB/s. Apple's TN3179: traffic from a WKWebView needs no local network permission. | Try on the M6. |
| The iPad and iPhone app | Not tried. TN3179 says the same of a WKWebView on iOS, so probably no prompt. | Try. `NSLocalNetworkUsageDescription` added all the same (if a prompt ever comes, it has our words). |
| Safari, Mac and iPad | The MacBook's Safari worked (21 Nov). | The iPad's. |
| The Android app | Built for Android 17 (`targetSdk` 37), which keeps an app off the local network without `ACCESS_LOCAL_NETWORK`; a web view takes the app's state. The Pixel is on Android 17. The manifest has only `INTERNET`. | The permission, and asking for it where a Wi-Fi share is first used (it's in the Nearby devices group, asked while the app runs: confirm). |
| Chrome, Android | Never connected to the Mac mini's app on 21 Nov, with real addresses and with "LAN Checks for WebRTC" off. Cause unknown. Chrome is also putting WebRTC to local addresses behind its own prompt. | Against the MacBook's Safari and app, with `chrome://webrtc-internals` through `chrome://inspect`. Android comes fourth; a Wi-Fi share that says "not in this browser" there is acceptable. |
| Firefox, Android | Worked (21 Nov). | |
| The Windows app (WebView2) | Not tried. | The HP, when it's next on. |
| The Linux app (WebKitGTK) | Not tried; WebKitGTK is often built without WebRTC. | Where `RTCPeerConnection` is missing, the library says this device can't take part. |

- **Names for addresses:** browsers offer `.local` names in place of
  their addresses, and WebKit didn't resolve Firefox's (it connected the
  other way round). If two engines can't find each other, the shell gives
  the device's real address, as the test page's typed box did. To decide
  in step 1, since it's a shell change.
- **A device that can't connect** says so in the library's settings, with
  the reason when there is one (the permission refused, no WebRTC here),
  and still syncs the records.

## The order of building

0. **The shell, on `desktop`** (built, shell 2.13.0, 23 Dec; the one shell version the stores get):
   Android's `ACCESS_LOCAL_NETWORK` and its asking; iOS's
   `NSLocalNetworkUsageDescription`; a command for the disk's free space
   (also wanted by TODO.md, "Switching from partial to full sync"); the
   device's local address, if step 1 shows it's needed. A new command the
   page calls makes this 2.13.000 and shell 2.13.0 (NOTES.md, "Version
   numbers"). desktop/PLAN-stores.md lists them with the rest of the
   shell's store work.
1. **The connection** (built, 2.13.000, 23 Dec; its trial and audit to come). The noticeboard in sync.php; in the page, checking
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

## Open

- **Its name on screen.**
- **The waveform and the picture** of a track whose files haven't come:
  a flat stand-in and no picture until they arrive (decided by "only the
  records on the droplet"; small, so they come first when a connection
  opens).
- **A join code that only reads** on a Wi-Fi share: it may leave notes
  and its list (as it may send its own log) and be served; to confirm.
  (Step 1 lets it use the noticeboard.)
- **How long a device counts as "in"** after its last round, and the few
  minutes a connection idles before closing. (Step 1: 7 minutes, two
  rounds and one more; and 3 minutes. To confirm.)
- **The guardrails' numbers** (Making one), and whether the app warns a
  year-unused library's devices before it goes.
- **A library already shared** (on the droplet or Drive) becoming a Wi-Fi
  share: with "Move this shared library", later.
- **The old test page** (`p2p-test.html`, `.js`, `.php`, on `wifitest`
  only): step 1's panel replaces it; the branch can go once step 1 is
  tried.
