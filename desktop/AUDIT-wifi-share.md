# Audit: the Wi-Fi share's connection (steps 0 and 1, before step 2)

A report for kr37's review, 23 December 2026. **Nothing in the code was
changed.** Two measuring scripts were added under `tests/timing/` (at the
end). The list of fixes is at the end, for kr37 to choose from.

**Since** (kr37, 23 Dec: "Yes, I agree to all of that"): F1 to F11 are
fixed, each as a version of its own, 2.13.005 to 2.13.014 with sync.php
2.13.012 (docs/history/2.13.md); each finding below says what was done.
F12 is to try on devices, and F13, found on the way, is fixed in shell
2.13.1. The text below is the report as written: where it says "today"
or "not fixed", read 23 December.

Read against:

- `main` at 0d47a2f: page 2.13.004, sync.php 2.13.000, with the switch
  ("Let this library's other devices find this one") off by default.
- The whole `peer…` block of `37-player.html` (from "Meeting another
  device (2.13.000)" to "Shared library on Google Drive"), its five
  callers outside the block, and the board in `sync.php` (`op=board`, the
  check-in on `op=state`, `board_…`). The code was read as it is; where
  docs/history/2.13.md says something else, this says so.
- The six reports of the trial of 23 December (the "meeting:" lines), and
  this Mac's own system log of that afternoon.

Why now: the Wi-Fi share is a new kind of crossing (NOTES.md, Stability:
"A new audit is for a new kind of crossing"). Two devices that have never
met wait on each other through a board on the server, then over a
connection the browser owns. Step 2 will send a library's files over it.

## The short version

1. **The connection's own code is careful.** Every wait in it has an end,
   nothing runs when the switch is off, nothing polls, and nothing touches
   a player. The idle measurement found no timer of the block firing in
   any state, and no request added: the check-in is 19 more bytes on a
   request the round already makes.
2. **The 131 MB file is not the Wi-Fi share's, and it is live today.** This
   Mac's WebKit (27.3, Safari's engine) refuses to read a stored file
   whole once it is over about 100 MB ("NotReadableError"), though every
   byte is stored and reads back complete 32 MB at a time. Reproduced on
   the first try with a local library; of 14 files of 104 MB or more
   that were stored, none could be read back whole and all 14 could
   32 MB at a time. Any recording over 100 MB
   can't be received in Safari on this Mac, from the server or (step 2)
   from a device. **F1.**
3. **Meeting depends on the other device's round coming on time, and on a
   phone it often doesn't.** An offer is looked for at three moments just
   after the other device said its next round was due. A round 21 s late
   misses all three. A page in the background runs its timers late; the
   Pixel, locked, had frozen both Chrome and the 37 Player app outright.
   Step 2 has to expect "no answer" as the ordinary case with a phone, and
   two small changes make it much rarer. **F2.**
4. **The board trusts a name.** Anyone holding a join code, the read-only
   one too, can now see which devices are open and when each will next
   sync, check in as any device, take its notes (an offer carries that
   device's local addresses), answer them, and make any device "leave".
   Before step 2 serves files to whoever connects, the board should know
   one device from another. **F3.**
5. **The Mac app's failed first try has a cause.** Its one address went
   out under a name nobody could look up: macOS held the app's first use
   of local names for 3.25 s, and the usable address never appeared in
   that connection. A second try works, and step 2 tries again by itself.
   **F7.**
6. **A page frozen in the middle of a transfer** (measured with two
   connected pages) is handled: the asker gives up after 60 s, both ends
   recover when it wakes, and a receiver frozen for 75 s still got its
   64 MB whole. One gap: the connection stays "open" to a device that
   can't answer, so each further request costs 30 s. **F4.** **A real
   phone is kinder than that:** the Pixel's Chrome, leaving the screen in
   mid-transfer, stopped carrying bytes within 8 s, and both ends closed
   the connection by themselves 24 s after, the request given up. Nothing
   hung, and nothing connects again by itself when it comes back.

## How to read this

As desktop/AUDIT-boundaries.md: each place something waits says **who
waits, for how long, and what happens today** when the other side is
gone, reloads, is slow, answers twice, answers late or never answers.
Each finding says a fix and that fix's risk, and how we know:

- **Seen:** in a report, a log, or a measurement made for this audit.
- **Code:** read in the source, not yet seen happen.
- **Inferred:** reasoned from how the parts work.
- **To measure:** needs a measurement that couldn't be made today (the
  iPad's page can't be driven from the Mac).

Who owns it: **ours** (both ends are 37 Player), **ours to stop
triggering** (inside a browser or the system, but we set it off), or
**theirs** (we can only notice and recover).

Two things share a name. sync.php's **noticeboard** (`peerBoard`,
`board_…`) is where devices leave notes for each other. The page's
**notice board** (`boardWhen`, `boardSay`) is where parts of one page tell
each other something happened. They have nothing to do with each other.
Below, "the board" is always sync.php's.

## The map

| Crossing | Who waits | How it's carried | Its limits |
|---|---|---|---|
| A device and the board: checking in | nobody | on the round's first request (`sharedGetState` adds `dev` and `due=180`); the answer's two headers are read by `peerHeard` | the round's own (30 s, 60 s) |
| A device and the board: leaving and taking notes | the page that asked | `peerBoard`: one POST through `sharedFetch` | 30 s to answer, 60 s of silence |
| An offer waiting for its answer | the offering device | a note, then 3 to 10 one-shot timeouts ("looks"), each one `peerBoard` | the last look: 25 s after the other's round was due |
| An answer waiting to be found | the answering device | a note, left 4 s before a look | from its look: 10 s + 30 s |
| The channel opening | both | the browser's ICE and DTLS | 30 s (`PEER_OPEN_MS`) |
| A request on the channel | the asker | one message, pieces back | 30 s to begin, 60 s of silence, one timeout |
| Serving on the channel | the server | pieces, held while the buffer is over 4 MB | 60 s without the buffer draining, then the connection closes |
| An idle connection | nobody | one timeout | 3 minutes |
| A closing page | nobody | one `keepalive` request, never read | none (it outlives the page) |

## Part 1: handoffs and waiting

### 1.1 A device and the board

**Checking in** rides on the round. `sharedGetState` adds `dev=<name>` and
`due=180` to the round's first request when a round is running and
`peerMeets(cfg)`; sync.php notes the device in `board/in.json` and
answers with `X-Devices-In` (who else was heard in the last 7 minutes) and
`X-Notes` (how many notes wait). Nobody waits on it. If the header isn't
there (an older sync.php, a proxy that strips it) `peerHeard` returns and
nothing else happens. **Code; seen** in the idle measurement.

- **The server gone or slow:** the round fails or is slow as it would
  without the switch. Sound.
- **Answering twice or late:** a round's answer after the library was
  left or switched is dropped (`cfg !== sharedConfig()`). Sound.
- **The board can't be written (a full disk):** `board_check_in` ignores
  a failed write and still answers with the others it read, so syncing
  goes on. Its comment says "nobody is in", which is true only when the
  lock can't be opened. Harmless; the comment is off. **Code.**
- **`due` is said at the round's start, and the next round is set 180 s
  after the round ends.** After a round that takes T seconds, the next
  comes T seconds later than it said. Also a round is put off, with nothing said to the board,
  while a dialog or Review is open, when syncing is halted, when a newer
  version runs in another window, and on a copy not yet named
  (`runSharedSync`). The device stays "in" for 7 minutes with `due` in the
  past. See 1.2. **Code. F2, F5.**
- **More than about 40 devices in:** the header would pass 1,500 bytes, so
  sync.php sends "+" and the list is `null`. `peerOffer` asks the board
  itself, so connecting works, but the panel shows "nobody" until Look
  now is pressed. **Code.** Minor. **F11.**

**`peerBoard`** (checks in, leaves or takes notes) is one POST through
`sharedFetch`, so it has the server's limits and fails as a request to a
server does. `peerTakeNotes` lets one run at a time (`peerTaking`) and
always clears it. A note is taken by one taker only (sync.php renames it
first). Notes and their leftovers go after 10 minutes. **Code; sound.**

### 1.2 An offer waiting for its answer (the looks)

**Who waits:** the device that offered. **How long:** it asks the board
for its answer at fixed moments, each a timeout set once when the offer is
left: 5, 15 and 25 s after the other device's next round is due, and, for
an offer made at the panel, also at 8, 18, 30, 45, 60, 90 and 120 s where
those come at least 5 s before the first. After the last, the attempt
closes with "no answer". The other device finds the offer at its round
and answers 4 s before the next look still to come; with no look left it
logs "came too late to answer" and does nothing.

This is the one place where the design waits and checks, across two
devices. It can't be an event: nothing can push to a page but a request
it made. It is bounded (10 asks at most, then it ends), so it meets "nothing
waits forever"; what it doesn't meet is **being on time**.

| The other device | What happens today | How we know |
|---|---|---|
| Open and in front, its round on time | Answers 4 s before the first look; connected about 6 s after its round | Seen (the trial; tests/meet.js) |
| Its round comes early (a change, Sync now) | Answers before the first look still to come; its own limit runs from that look. Sound | Code |
| Its round is 21 s late or more | Every look has passed. "Came too late to answer." The try is lost, and the next try is lost the same way if the lateness is steady | Seen: the Pixel's app took an offer 320 s late |
| A page in the background, timers slowed | Chrome on a computer slows a hidden page's timers to once a second, and after 5 minutes hidden to once a minute, so its 180 s timer fires up to 60 s late: more often than not past the last look. This Mac's WebKit, in a window behind the lock screen, took 29 s over 9 s of timers | Inferred for Chrome; seen for WebKit (today's measurement) |
| A phone's page or app left, or the phone locked | Android freezes it: no timers at all. On the Pixel today, locked and charging, every Chrome process and the 37 Player app were frozen (`isFrozen=true`): Chrome last used 40 minutes before, the app two hours. It stays "in" on the board for up to 7 minutes after its last round | Seen (adb, today) |
| A dialog or Review open, syncing halted, a copy not yet named | Rounds are put off and the board isn't told. It is "in" with `due` 0, so an offer is looked for only at 5, 15 and 25 s, by hand too (the early looks need the first of those to be at least 13 s off) | Code |
| It reloaded | Its new page's round takes the offer like any other. An answer to an offer the old page made is "left". Sound | Code |
| It answers twice | Can't: a note is taken once, and `peerAnswered` takes only the offer it is waiting on | Code |
| It answers late (after the last look) | The answer sits on the board up to 10 minutes and is "left" when next taken. The answering device holds its attempt up to `lookIn + 40 s`, then closes | Code |
| The timeout that makes the answer fires late (a hidden page) | `peerAnswerNow` doesn't look at the time again: it answers for a look that has passed. Covered once (the limit allows for the look after); past that it is the row above | Code. **F9** |
| Both offer at once | The earlier name's offer stands; the other device closes its own and whoever waited for it waits for the other's instead (`heir`). Sound | Code; tests/meet.js |
| The switch is off there | "This device has that switched off: left." The offerer waits out its looks | Code |

**F2** is this table's third to sixth rows. Step 2's sender "waits and
tries again" (the plan); the fix makes the second try differ from the
first.

### 1.3 After the answer, as the channel opens

**Who waits:** both. **How long:** the offerer 30 s from taking the
answer; the answerer from its answer to the look, plus 10 s, plus 30 s.
Then each closes with what its ICE said and the sorts of addresses each
side offered (never the addresses).

- **The two can't reach each other** (different networks, a guest Wi-Fi
  that keeps devices apart, a VPN): ICE stays "new" or goes "failed";
  closed at the limit or sooner. Sound. **Seen** (the trial).
- **Chrome on Android without "Nearby devices":** stays at "ICE new"; the
  reason and the panel say what to allow (2.13.004). Sound. **Seen.**
- **An address that can't be looked up:** see "The Mac app's failed first
  try" below. The page can't tell a usable address from a dead one: both
  count as "1 host udp name". **Seen. F7.**
- **No STUN doesn't strictly mean "the same network".** Android offers
  its real addresses, an IPv4 and an IPv6 one (the trial's lines); two
  devices whose IPv6 addresses are public can connect across networks if
  nothing between them blocks it. And `same` (the board's "same network") is not used by
  `peerConnect` at all in step 1; it comes from the public address, so a
  carrier's shared address can say "same" wrongly and a VPN "other"
  wrongly. Step 2 should treat it as a hint for what to say, never as the
  gate. **Inferred.**
- **The other device reloads here:** its connection is gone; this side
  closes at its limit. Its new page offers afresh, and "asked to connect
  afresh" replaces whatever this side still held. Sound. **Code.**

### 1.4 A request on the channel

**Who waits:** the asker (`peerAsk`), on one timeout: 30 s for the answer
to begin, then 60 s of silence, set again only when it runs out and
something came meanwhile. Given up, it sends "stop", so the server leaves
off at its next piece, and fails like a failed fetch (`netGivenUp`).
Pieces that still arrive for it are dropped.

**Measured today** (tests/timing/meet-frozen.js: two pages in Chrome,
connected, one frozen as a phone freezes a page in the background):

| | What happened |
|---|---|
| Both awake, 20 MB | 2.9 s, as sent |
| **The server frozen** 150 ms after a 64 MB request | The asker gave up after 60.2 s: "nothing more from Phone in 60 s". Its connection stayed **open** |
| Asked again while still frozen | Given up after 30.0 s: "no answer from Phone in 30 s". Still open |
| The server woke | Both ends open; the next request answered in 1 ms. Nothing left over |
| **The receiver frozen** 150 ms after asking for 64 MB, for 75 s | The server sent it all and stayed open. On waking the receiver's request ended well: 64 MB, as sent. Its limit didn't fire wrongly |

- **The other side gone:** the browser reports the connection "failed"
  (seconds to tens of seconds) and `peerClose` ends every request at once.
  Before that it says "gone quiet", and the link still takes requests.
  The Pixel's app took 114 s to call a quiet connection lost; the Mac
  10 s. **Seen** (the trial).
- **A request given up leaves the connection open.** A serve that can't
  drain closes it (`peerMessage`'s catch); a request that gets no answer
  doesn't. With a frozen page whose connection the system keeps alive,
  every further request costs its full 30 s. In step 2 that is 30 s a
  file until the idle timer or ICE ends it. **Seen. F4.**
- **Answers twice / out of turn:** a piece carries its request's number
  and its place; one out of turn ends the request ("came out of turn") and
  stops the server. A short answer is caught by the byte count in "end".
  Sound. **Code.**
- **Answers late:** to a request already ended: dropped. Sound. **Code.**
- **Slow:** the 60 s is of silence, not of the whole answer, so a slow
  transfer isn't given up. But the 30 s runs from **sending**, and a
  device answers one request at a time per connection: a second request
  queued behind a piece that takes more than 30 s to send (16 MB at
  0.5 MB/s is 32 s) is given up before its turn. Step 1 asks one thing
  at a time, so it can't happen yet. **Code. Step 2.**
- **The panel's test, second half** ("pull": this device asks the other
  to ask it for 20 MB). Nothing comes back on that request while the
  bytes flow the other way, so under 0.33 MB/s (20 MB in 60 s) it is given
  up though the transfer is fine. The trial's slowest was 1 MB/s. And two
  people pressing Connect and test at each other at the same moment wait
  on each other: 30 s, then the connection closes. Panel only. **Code.
  F10.**

### 1.5 While serving

**Who waits:** the server, in `peerDrained`, when the channel's buffer is
over 4 MB, for it to fall to 1 MB: 60 s, then "took nothing for 60 s" and
the connection closes. It also stops at "stop", at a closed connection,
and refuses outright while playing where During playback says "Only when
not playing" (`convertShouldWait`). One request at a time per connection.
**Code; sound.** Step 1 serves only made-up bytes, 64 MB at most a
request.

### 1.6 The other cases asked about

- **A page hidden or a screen locked, its timers slowed.** Meeting: 1.2.
  A connection already open: the page's timers here are all limits, and a
  limit firing late only waits longer. The measurement in 1.4 is the
  extreme (no timers at all). What ends the connection is the system
  cutting the network: Firefox on the Pixel lost its connections 7 to
  20 s after leaving the screen (**seen**, the trial), and the Pixel's
  Chrome, leaving in the middle of a transfer, 24 s after (**seen**,
  measured: "A page hidden in the middle of a transfer", below). The
  iPad is **to measure**.
- **An app the system ends.** No `pagehide`, so no leave: "in" for up to
  7 minutes, during which an offer waits out its looks (25 s past `due`)
  and says "no answer". The other end of an open connection sees "gone
  quiet", then lost. Sound, and slow to say so. **Code; seen.**
- **Two devices offering at once:** 1.2. Sound.
- **Two devices under one name** ("the same device" at joining, or the
  same name typed). One record in `in.json`; neither sees the other; a
  note for the name goes to whichever takes first; each one's offer to a
  third device replaces the other's (one note per sender, receiver and
  kind); one leaving takes both off until the other's next round. In
  step 2 the two would never exchange anything and would take each
  other's connections. **Code. F6.**
- **A wrong clock.** Every time between devices is "seconds ago" or
  "seconds until" by sync.php's clock; the page uses its own clock only
  for differences. Sound. **Code.**
- **An older sync.php.** `dev` and `due` are ignored and no header comes
  back, so `peerHeard` does nothing. `peerBoard` gets "Unknown request"
  and says the server has no noticeboard; the panel says which version it
  needs. `peerLeave` and the closing page's request are held back by
  `sharedServerHas`. Sound. **Code.**
- **The board full.** 200 devices (each forgotten a day after its last
  check-in): a new one isn't noted and is told nothing; it syncs as ever
  and can't be found. 200 notes: a new one gets 507, and the offer fails
  with "the noticeboard said 507". Honest devices can't reach either; see
  "The board and the join codes". **Code.**
- **The switch travelling with a copied library.** `cfg.meet` is in the
  library's settings, so a copy has it on. An unnamed copy runs no
  rounds, but its panel's Look now and Connect and test call `peerBoard`
  under the original device's name: it checks in as that device and
  takes its notes. Once named as a new device the switch stays on, which
  the person never chose on that device. **Code. F8.**
- **The request a closing page sends** (`peerLeaveOnClose`). Straight to
  `fetch` with `keepalive`, never read, so no limit is needed. With the
  library's server on another origin it needs a preflight first.
  **Seen** in Chromium (tests/meet.js) and, today, in this Mac's WebKit: a
  page navigating away got both the preflight and the POST out (200).
  Firefox, the apps at Quit, and a tab closed on the iPad are **to
  measure**; where it fails the 7 minutes stand, as before 2.13.004. A
  leave that arrives after a reloaded page's first round would take the
  device off the board until its next round; it is sent first and the new
  page's first round is seconds later, so rare. **Inferred. F11.**

## Part 2: timers and background work

### 2.1 Everything it adds that runs

**All day:** nothing of its own. No interval, no loop, no clock. With the
switch on, the round's first request carries `dev` and `due`, and
`peerHeard` reads two headers.

**At the start:** nothing. No work at load; `peerPanelStart` runs when
Settings draws the panel (Android's permission state, and once the disk's
free space, each one call to the shell).

**While something goes on** (each a timeout set once, kept in
`link.timers` and cleared when the connection closes):

| What | Timeout | What ends it |
|---|---|---|
| Finding this device's own addresses (`peerGathered`) | 5 s | gathering complete, or the 5 s |
| The looks (`peerOffer`) | 3 to 10, at fixed seconds | the answer taken, the last look, or the connection closed |
| Making the answer just before a look (`peerOffered`) | one | it fires, or the connection closed |
| The channel opening | 30 s, or `lookIn` + 40 s | the channel opens (all cleared), or it fires |
| A request (`peerReqWatch`) | 30 s, then 60 s; set again only when it runs out and something came | the answer's end, a refusal, the connection closed |
| The buffer draining (`peerDrained`) | 60 s a wait | "bufferedamountlow", the channel closed, or it fires |
| An idle connection (`peerIdle`) | 3 minutes | a request either way, or it fires and closes |
| Closing after "bye" (`peerClose`) | 1 s | it fires |

**Set off by events:** `pagehide` (always listening; with the switch off
it closes nothing and `peerLeaveOnClose` returns at its first line); the
connection's own events (state changes, the channel's open, close,
message, bufferedamountlow); the panel's switch and buttons.

**On the server, a round of a switched-on device:** a lock, `in.json` read
and written whole, and the board's folder listed once for `X-Notes`. With
the switch off, none of it (`isset($_GET['dev'])`).

**Against the standing decisions.** "Periodic work has one home": there
is no periodic work, so nothing belongs in `housekeeping`. "Nothing waits
and checks": inside the page nothing does; waits are promises
(`link.opened`, a request) and limits are one timeout. The looks are a
wait-and-check between devices, by necessity, and bounded (1.2). The
block doesn't use the page's notice board; nothing in it waits on another
part of the page. Sound.

### 2.2 The page left idle

tests/timing/meet.sh: the measuring copy in Chrome on this Mac, a library
of 2,800 tracks joined to a local sync.php, left alone 400 s in each
state. "Another device in" is a stand-in checking in each minute.

| | The main thread | Timers fired | Requests | Of the block |
|---|---|---|---|---|
| 1. The switch off | 0.07 s a minute (one 79 ms task of the round's) | 14 a minute | the round's: `op=state`, no `dev` | no timer fired |
| 2. On, nobody else in | 0.01 s a minute | 13 a minute | the same two rounds; `op=state` with `dev` and `due`, 19 bytes longer | no timer fired |
| 3. On, another device in | 0.01 s a minute | 13 a minute | the same; the answer's `X-Devices-In` is 36 bytes | no timer fired |
| 4. Connected to another page and idle (200 tracks) | 0.01 s a minute | 13 a minute | the same; nothing for the connection | no timer fired |

(Each state had two rounds in its 400 s; state 1's window also held the
log's upload and a list request, which aren't the block's. The 5-second
interval in every row is line 49444's, there before this. In state 4 a
1,000-byte request each 150 s kept the connection from closing idle, and
its limits never fired; what keeps a connection alive is the browser's
own, off the page's thread, and cost the page nothing that shows.)

**With the switch off it adds nothing at all: seen.** No request carried
`dev`, no timer set in the block fired, and the only code of the block
that runs is `peerMeets` returning false. **With it on, it adds no
request and no timer:** two parameters on the round's first request and
a header read.

## The eight stability questions

1. **Playing is never interrupted.** Nothing in the block touches a
   player, and serving is refused while playing where During playback
   says so. Not covered: asking (the test asks whatever plays), and an
   offer is answered at a round whatever plays. Making a connection and
   passing 20 MB each way **while the iPad plays** is **to measure**
   before step 2 turns this on for everyone: it is the first question,
   and WebKit shares its audio session with WebRTC. **F12.**
2. **A press is answered at once.** The switch and Look now are. Connect
   and test disables its buttons for the whole test (up to about 2.5
   minutes of looks, then two transfers) with no way to stop it, and it
   goes on if the panel is left. If Android's own permission question
   never answers, `peerBusy` stays set and every test button stays
   disabled until a reload (**inferred**; the shell's side wasn't read).
   **F10.**
3. **Nothing waits forever.** Every wait in the map has an end, and each
   was read for gone, reloaded, slow, twice, late and never (Part 1).
   The gaps are F2 (a wait that ends in the same failure each time) and
   F4.
4. **Nothing waits and checks.** Met (2.1).
5. **Quiet when idle.** Met, measured (2.2).
6. **Nothing slow holds what others need.** A connection holds no lock:
   not the round's, not a save's. The board's lock on the server is held
   for one small file's read and write. Sound. Step 2's serving is where
   this question bites (below).
7. **If it does freeze, something notices and logs it.** Every step says
   a "meeting:" line with what each side offered and what ICE said, and
   Send feedback carries them: the trial's failures could all be read
   from the reports. One thing the log can't show: whether an address
   offered as a name can be looked up (F7).
8. **Simple.** The block's header says the design and each function is
   short. Two things a next session would trip on: the two "boards"
   (above), and that a request given up leaves its connection open while
   a serve that can't drain closes it (F4): the header should say which
   failures close a connection.

## The board and the join codes

**What the board keeps about a device:** its name; when it was last
heard; whether its address was IPv4 or IPv6; a 16-character hash of its
network (the whole IPv4 address, or an IPv6 address's first 64 bits,
hashed with the library's own hash, so it can be compared but isn't an
address); and when its next round is due. Kept for a day after its last
check-in, in `board/in.json`. Never the address itself. A note (an offer
or an answer) is kept up to 10 minutes or until taken, and holds what the
device wrote: its connection description, which names its local
addresses. Most browsers put a made-up name there; Android puts the real
ones, IPv4 and IPv6 (seen in the trial's lines, which give the sorts).

**What a person holding a join code can do now that they couldn't.** The
board takes the code and a name, and nothing ties a name to a device. A
read-only code can use all of it: the read-only gate lets `op=board`
through, and the check-in is a GET. **Code.**

| They can | By |
|---|---|
| See which devices have the switch on and are open now, how many seconds ago each synced, when each will next, and whether each is on **their own** network | one `op=board` with any name |
| Check in as any device, and so appear as it | `dev=<its name>` |
| Take the notes left for any device: its offers (with the offerer's local addresses) and its answers. A taken note is gone, so the real device's connection fails | `take` under its name |
| Answer an offer, and so be connected to as that device; or offer to any switched-on device, which answers at its round | `put` |
| Make any device "leave" until its next round (3 minutes), again and again | `leave` under its name |
| Fill the board: 200 names block new devices for a day; 200 notes of 64 KB block every offer, kept going by refreshing them | `put`, new names |
| Leave any text for any name: 10 minutes, 64 KB | `put` |
| Have a connected device send them up to 64 MB of made-up bytes a request, as often as they like, unless it's playing | "test" on the channel |

What they could already do with the code: read the whole library and its
files, and (with a full code) change it. So the board gives away nothing
of the library. What is new is **presence** (who is open now, and whether
at the same place as the asker), **a device's local addresses**, and
**standing between two devices**. In step 1 that is a nuisance. In step
2 a connection will be asked for files and will store what it receives,
so "which device is this" starts to matter: a device that answers as
another could hand over wrong bytes for a file, and only the end checks
(the size; nothing checks the content) stand in the way. **F3.**

A person without a code can do none of it: every request needs the code.

## From the trial, still to settle

### The 131 MB file that didn't store in the Mac's Safari (F1)

**Seen in the report** (2026-12-23-225828-55ae6a): three tries, one
"couldn't store …: NotReadableError: The I/O read operation failed" and
two "put together from pieces, it came out as -1 bytes instead of …". A
53 MB file arrived. The device wasn't full.

**Reproduced today, first try.** A local sync.php holding one 138 MB
MP3; the page as it is (2.13.004) in a plain window on this Mac's WebKit
(macOS 27.3; Safari itself wouldn't open a plain-HTTP address with the
screen locked, so the engine was run directly): "put together from
pieces, it came out as -1 bytes instead of 138002852", 24 s after
joining.

**The cause, measured** (tests/timing/wkbig/, the same steps as
`sharedFetchFileOnce`, each read's error kept; three runs a size from
100 MB up; a file whose pieces couldn't be read whole wasn't stored, as
in the page):

| The file | Its pieces read whole, before storing | Stored and read back whole | Read back 32 MB at a time |
|---|---|---|---|
| 48, 96, 100 MB | read | read | complete |
| 104 MB | read 2 of 3 | **refused, 2 of 2** | complete |
| 108 to 131.6 MB | read 12 of 24 | **refused, 12 of 12** | complete |

- The refusal is immediate (about 10 ms, no bytes): `NotReadableError`,
  from `blob.stream()` and from `blob.arrayBuffer()` alike.
- It is the size of **one read**, not of the file: the first 100 MB of a
  131 MB stored file reads; its first 120 MB doesn't.
- The stored bytes are all there: read in 8 MB or 32 MB slices they come
  back complete every time.
- Before storing, the read is sometimes served another way (many small
  reads from the file) and works; that is why one try in the trial failed
  at storing and two at the check after.

So in this WebKit, `blobReadableBytes` (the check after storing) and
`webkitOwnBytes` (the copy before storing) each read the whole file in one
stream, and over about 100 MB that read is refused. **Ours to stop
triggering.** kr37's iPad received a 637 MB file on 11 December, so
either iPadOS differs or this came with 27.3: **to measure** on the iPad
(open the probe there; it can't be driven from the Mac).

It is not the Wi-Fi share's: a recording over 100 MB can't be received in
this Safari today from the server. Step 2 stores the same way, so it
would fail the same way, after the whole file had crossed.

The desktop app isn't touched where its library is in a folder (the file
is written to disk a piece at a time, `sharedReceiveOnDisk`).

### The Mac app's failed first try (F7)

**Seen in the reports:** the app's offer had "1 host udp name; not all
found within 5 s"; Safari on the same Mac answered with two; both ends
stayed at "ICE new" until their limits. Eight minutes later the app
connected to another device.

**Seen in this Mac's system log** of that minute (macOS keeps it;
`/usr/bin/log show`):

- 16:13:48.94: the app's WebKit opens its connection to the system's
  name service, to register a `.local` name for each of its addresses.
- 16:13:48.95 and 49.05: WebKit logs "registerMDNSName inet_addr error"
  and "MDNS registration of a host candidate failed" twice. These are the
  two IPv6 addresses: WebKit registers names for IPv4 only. The
  candidates go out all the same, under names that were never
  registered.
- 16:13:48.95 to 52.19: the system's network helper wakes and writes the
  app's first local-network record (the one the plan noticed, made that
  minute). The name service starts the app's two IPv4 registrations only
  at 52.19, **3.25 s after they were asked for**, and WebKit logs one
  answer for the two.
- 16:13:54: the 5 s limit. The offer leaves with one address: an IPv6
  one, under a name nobody can look up.
- 16:14:29.9: Safari asks for that name. The lookup runs its full 60 s
  with no answer. Safari has no address for the app: "ICE new".
- 16:14:33.5: the app looks up Safari's two names. The IPv4 one answers
  at once (this Mac's own address); the IPv6 one never. The app still
  stays at "ICE new", so it had no IPv4 address of its own to pair with
  it: the one registered late never reached the connection.
- 16:15:46: at the app's next try WebKit registers a **new** name for the
  same IPv4 address, which it wouldn't need had the first been handed
  over. From then on its offers carry it, and it connects.

So: **the first use of local names by an app, on macOS, is held up for
seconds while the system sets the app up, and that one connection never
gets its IPv4 address.** The page sees a candidate and can't tell it is
dead. It happens once for an install (the record now exists), not once a
launch. `NSLocalNetworkUsageDescription` wouldn't have changed it: nothing
was refused, and no question was put. **Theirs**; ours to recover from.

Two things worth knowing beyond the first try. In every WebKit (Safari,
the Mac app, the iPad), the IPv6 host address is always offered under a
dead name, so "2 host udp name" there means one usable address. And an
offer made before the device's names are ready has none: the log line
can't show it.

### A page hidden in the middle of a transfer

Settled for a computer's browser and for Android's Chrome. 1.4's table
is a page frozen with its connection kept alive, which a computer's
browser can do to a tab: both ends recover, and F4 is the gap. A phone
is different, and simpler.

**Measured on the Pixel** (Android 17, Chrome 159; the Mac's Chrome at
the other end, over the Wi-Fi; tests/timing/meet-phone.js; kr37 unlocked
it for this, 23 Dec). Four times, counted from the moment the phone's
Chrome left the screen:

| Left the screen | Bytes went on for | "Gone quiet" at both ends | Both ends closed, "the connection was lost" | The request |
|---|---|---|---|---|
| Home, while serving 64 MB (2 MB/s) | 6 to 8 s | 13 s | 24 s | the Mac's, given up 24 s after |
| Home, while receiving 32 MB (1.5 MB/s) | 6 to 8 s | 13 to 15 s | 21 to 24 s | the phone's own, given up 24 s after |
| Home, connected and idle | | 13 s | 21 to 24 s | none |
| The power button (screen off, locked), while serving 64 MB | 6 to 8 s | 15 s | 24 s | the Mac's, given up 24 s after |

- **Nothing hangs and nothing waits out a limit.** The browser's own
  "failed" ends it 10 s after "gone quiet", well inside the request's
  60 s; `peerClose` ends the request as given up at both ends, and the
  serving end logs "answering …: the channel closed". Sound.
- **The page goes on running for about a minute, with no network to the
  other device.** Hidden, it answered the Mac's questions over USB until
  60 s after and not from 65 s. So the phone's page sees its own
  connection close and can note it; what it can't do is carry on.
- **Coming back to the screen (70 s after) connects nothing again.**
  Both ends are closed and say so. In step 1 a connection is made by
  hand, so that is right; step 2 makes another at the phone's next
  round, and the pieces already stored are kept.
- **`pagehide` doesn't fire for Home or the power button,** so no leave
  is sent: the phone stays "in" on the board for up to 7 minutes while
  its page is stopped. That is F5, with a cheap fix for phones there.
- Not measured: coming back inside the 13 to 24 s, when "it may come back
  by itself" could be true; the iPad; the apps (the trial saw the Pixel's
  app take 114 s to call a quiet connection lost).

What a file part-way needs from this is below.

### The speeds

Settled (packets lost on the way). **Could a few connections at once be
added later without changing what travels? Yes**, with two things kept
in mind now:

- Several channels on one connection wouldn't help: they share one
  congestion control. It takes several connections between the same two
  devices, and the block has exactly one a device (`peerLinks` is keyed
  by name; the board keeps one note a sender, receiver and kind). The
  extra ones needn't touch the board: they can be offered and answered
  over the first one's channel.
- What travels stays the same if step 2's request names its piece by the
  file and a byte range, never "the next piece", and the receiver stores
  each piece by its number as `sharedReceive` does. Then pieces can come
  in any order from any connection, or from another device or the
  server.

## Step 2 in view

**A file part-way picking up from another device.** It leans on
`sharedReceive`'s pieces: 16 MB each, asked for by range, each stored
before the next, a cut-off download carrying on from the pieces it has.
That holds for any source, as long as:

- **The same name means the same bytes on every device.** A file is
  `<id>.<rev>`, and the server's copy is the one every device received
  or sent. A device that serves must serve exactly those bytes, not a
  copy it has re-tagged or converted since under the same name. **To
  check in step 2's design**; the receiver has only the size to go by,
  and one wrong piece among right ones would pass.
- **A piece is 16 MB or nothing.** Over the trial's 1 MB/s that is 16 s a
  piece, so a connection that lasts under 16 s adds nothing. Fine for
  now; a smaller piece from a device (4 MB) would cost little.
- **F1 is fixed first**, or every file over 100 MB fails at the end in
  Safari after crossing whole.
- **Serving reads by slices, one file at a time**, as sending to the
  server does. Never a whole read (F1), and in Chromium not while other
  stored recordings are being read (2.9.044's page-ending crash was
  slices of stored files among other reads).

**Serving from the disk** (the desktop app). The file is on disk and
`DiskBlob` reads a range through the shell. That holds if each read is a
piece's worth (not 64 KB a call, and never the whole file), off the
shell's main thread, as AUDIT-boundaries asks of every read. One request
at a time a connection is not one at a time a device: five devices
asking is five reads and five 4 MB buffers at once, which is fine, but
the choice of how many to serve at once should be made, not fallen into.
A device that is always playing (a temple's player) serves nothing where
During playback says so: right, and step 2's panel should say it.

**The round's ten-minute watch.** A round is given up after 10 minutes
without progress, and progress is counted by `fetchWithLimits` for
requests to the server. Pieces from a device aren't requests to the
server. So fetching from devices should be a pass of its own beside the
round, as receiving from the server already is (`sharedDownloadPending`
isn't awaited by the round), and should count its own progress. **Nothing
in a round should wait for a connection**: by design one takes up to the
other device's next round, three minutes.

**And what 1.2 means for it.** The device that wants a file offers; the
one that has it must take the offer at a round that comes on time. A
computer left open will. A phone in a pocket won't, and can't be woken:
"open it there" is the only answer, as the plan says. Between the two
are pages in the background and rounds put off, where F2's fixes turn a
lost try into a connection one round later.

**And a phone that leaves the screen while it serves or receives** costs
the other device 24 s, once, and then that device knows (measured, "A
page hidden in the middle of a transfer"). Step 2 should take "the
connection was lost" as the ordinary end of a phone's turn: go to the
next source or the server at once, keep the pieces, and not offer to
that phone again until it has checked in afresh.

## The findings, in order

Each with a fix and that fix's risk. Nothing here has been done.

**F1. WebKit refuses a whole read of a stored file over about 100 MB.**
Seen; measured. Live today for Safari on this Mac; blocks step 2 for big
files.
*Fix:* in WebKit, `blobReadableBytes` and `webkitOwnBytes` read in 32 MB
slices instead of one stream; then look at every other whole read of a
stored recording (converting, export, a backup, the hash for duplicates)
the same way. tests/timing/wkbig/ becomes its test.
*Risk:* moderate. Both sit under every store in WebKit, and WebKit has
stored **slices** wrongly before; the copy stays bytes of its own (a
slice is only read, never stored), which is the rule that has held. Needs
the engine tests, and a 130 MB and a 600 MB file on the iPad before it
goes to main.
**Done, 2.13.005** (`blobReadThrough`), more narrowly than this: the one
stream stays, and only a read WebKit refuses carries on in slices from
the byte it had reached, so a file under 100 MB is read exactly as
before. The other whole reads are put off (kr37, 23 Dec; TODO.md).

**F2. Meeting fails, the same way each time, when the other device's
round is late.** Seen (320 s late in the trial; frozen on the Pixel
today); code for the rest.
*Fix, three small parts:* (a) say a truer `due`: 180 s plus the last
round's length; (b) a device that
finds an offer too late **offers back** to the device that wanted it,
which is open and on time, so the connection comes one round later
instead of never; (c) look twice more, at 40 and 60 s after `due`, for
an offer made at the panel.
*Risk:* (a) and (c) low. (b) is new behaviour in the block: more
connections nobody may still want (they close idle after 3 minutes) and
more cases of both offering at once, which is handled and tested.
**Done, 2.13.010** (`peerDueSaid`, `peerRoundEnded`, `PEER_LOOKS_LATE`,
`peerOffered`). Two things beyond the wording above: a round that took
over 10 s checks in again as it ends, with the true time (the last
round's length is a poor guess of this one's), and an offer made in
return is never itself answered with another.

**F3. The board trusts a name: any code holder, read-only too, can see
presence, be any device, take its notes and stand between two devices.**
Code.
*Fix:* before step 2. The board keeps, with each name, a token the device
made at its first check-in (its `installId` would do), and takes
check-ins, `take`, `leave` and notes from that name only with it; and
kr37 decides whether a read-only code may use the board at all (a device
that only reads would still want to receive from others).
*Risk:* moderate. A device whose storage is reset has lost its token and
its name is held for a day: it needs a rule (the name frees after 7
minutes unheard, say). sync.php and the page change together, so an
older page on a newer server must still be let in.
**Done, 2.13.012** (sync.php 2.13.012: `board_key`, `board_check_in`;
the page: `peerKey`, `peerNameHeld`). The key is the install's own, made
for this and kept in localStorage, not `installId`, which a copied
library and a backup carry. A read-only code may use the board (kr37, 23
Dec), under its own key. The name frees 7 minutes after its device was
last heard. What the key doesn't do: notes are still addressed by name,
so the first device in under a name is that device to the others; a
check of what travels is step 2's.

**F4. A request given up leaves the connection open to a device that
can't answer.** Seen (measured).
*Fix:* a request given up for want of any answer closes the connection,
as a serve that can't drain does; step 2 then goes to another source at
once.
*Risk:* low. A device alive but stalled for 30 s loses its connection
and makes another at its next round. (This is a computer's case, a tab
frozen with its connection kept: a phone's connection is dropped for it
within 24 s, measured.)
**Done, 2.13.006** (`peerReqWatch`).

**F5. A device that isn't running rounds is "in" for 7 minutes and can't
say so.** Code. A dialog or Review left open, syncing halted, a page in
the background.
*Fix:* the offerer, finding the other device's `due` already past, says
so in the panel and the log ("its sync is overdue: it may be busy or in
the background; open it there"), and step 2 takes such a device as not
there instead of waiting out three looks. And for a phone: its page
leaves the board when it goes hidden (the same one request a closing
page sends), since it has about a minute to run and then none; its next
round, when it is seen again, checks it in. Measured on the Pixel: the
page runs 60 s hidden, and `pagehide` doesn't fire.
*Risk:* low. A person flicking between apps leaves and comes back on
the board; only a phone or tablet should do it, since a computer's
hidden page goes on syncing.
**Done, 2.13.011** (`peerOverdue`, `peerHidden`, `peerPhoneAway`). An
offer made at the panel to an overdue device is looked for at 8 to 120
s, while the person opens it there. Step 2's part (taking such a device
as not there) is in the plan.

**F6. Two devices under one name share one place on the board.** Code.
*Fix:* F3's token makes them two; the list shows both. Without F3: the
board refuses a second device under a name it heard from another
address within the last minutes.
*Risk:* with F3, none of its own.
**Done, 2.13.012**, the second way, by the key: the second device under
a name that is in is refused and told (the panel and the log), since
notes go by name and two under one couldn't be told apart.

**F7. An offer can leave with no usable address, and the page can't
tell.** Seen (the system log).
*Fix:* a connection made at the panel that ends with both ends at "ICE
new" tries once more by itself, once, and says so. Step 2 tries again
at the next round anyway.
*Risk:* low.
**Done, 2.13.009** (`peerTest`; this end's "ICE new" is what it can
see; not in Chrome on Android, where the cause is the permission).

**F8. A copied library takes the switch with it, and an unnamed copy can
use the original's name on the board.** Code.
*Fix:* `peerMeets` is false while `sharedDeviceUnconfirmed()`; naming the
copy as a new device clears `meet`.
*Risk:* very low.
**Done, 2.13.008** (`peerCopyUnnamed`; the noticeboard's requests refuse
there too, and the panel shows why in place of its switch).

**F9. An answer made late isn't checked against the time again.** Code.
*Fix:* `peerAnswerNow` looks at the clock when it runs and takes the
next look still to come, or leaves the offer.
*Risk:* very low.
**Done, 2.13.007** (`peerAnswerSoon`, `peerLooksLeft`).

**F10. The panel's test:** its second half can be given up while it is
going well under 0.33 MB/s; two tests at each other wait 30 s and close;
no Stop; its buttons can stay disabled if Android's question never
answers. Code.
*Fix:* count the other direction's pieces as "heard" for a "pull"; a
Stop button; a limit on the wait for Android. Or leave it: step 2
replaces most of the panel.
*Risk:* low.
**Done, 2.13.013,** the two that mislead (kr37, 23 Dec): the pieces a
"pull" is sending count as heard (`peerReqWatch`), and the wait for
Android's question ends after a minute (`peerAllowed`, `peerWithin`). No
Stop button, and two tests at each other are left: step 2 replaces most
of the panel.

**F11. Small things on the board.** The panel says "nobody" when too
many devices are in for a header; `board_check_in`'s comment doesn't
match a failed write; a leave can arrive after a reload's check-in; the
two "boards" share a name.
*Fix:* each a line or two.
*Risk:* none.
**Done:** the list too long for a header is asked for by the panel
(2.13.014, `peerFill`); `board_check_in` answers nobody when it can't
write, and a leave from the page before a reload is ignored (sync.php
2.13.012); the two boards keep their names, which the protocol and a
dozen functions carry, and each one's comment now says it isn't the
other.

**F13. The Mac app's page is suspended when its window can't be seen.**
Found while F1 was being fixed (23 Dec); seen in the Mac's own log.
WebKit puts a page whose window is covered, minimised or behind a
sleeping display into "Background", and four minutes later suspends it:
nothing in it runs. This Mac's 37 Player app was suspended at 7:31 PM
until the display next came on at 8:32, ran four minutes, and was
suspended again; the same at 8:57, and from 9:48 on. So a Mac "left
open" with the app behind other windows makes no rounds and serves
nothing, as a phone in a pocket (1.2's table), and its ordinary syncing
stops too. Playing keeps it awake (the spike's test 8). The trial didn't
meet it because each app was in front when it was tried.
*Fix:* in the shell (`desktop`), not the page: Tauri's
`backgroundThrottling: "disabled"` for the window, which is WebKit's
`inactiveSchedulingPolicy = none` (macOS 14 and iOS 17 on). The audit's
own test window needed the same line to stop stalling.
*Risk:* low in itself, but it is a new shell build, and a page that
never sleeps uses a little power all day; AUDIT-timing's idle numbers
(0.01 s of work a minute) say how little.
**Done, shell 2.13.1** (kr37, 23 Dec: "Yes, let's fix in the shell"), for
the Mac only and set in the shell's code, so the iPad and iPhone stay as
they are. Measured with two copies started hidden: without it, suspended
7 s after starting; with it, never, and its page ran on
(docs/history/shell.md on `desktop`).

**F12. To measure before the switch is on for everyone.** Playing on the
iPad while a connection is made and 20 MB passes each way (question 1).
The 100 MB read on the iPad (F1). A page leaving the screen in the
middle of a transfer on the iPad, and in the phone apps (done for the
Pixel's Chrome, 23 Dec). The closing page's request in Firefox and from
the apps at Quit.

## Checked and found sound

- With the switch off nothing of the block runs: no request, no timer
  (measured).
- With it on and idle: no request and no timer of its own (measured).
- No interval and no loop anywhere in the block; every timeout is set
  once and cleared when its connection closes.
- Every request to the board goes through `sharedFetch`, with the
  server's limits; one takes notes at a time.
- A note goes to one taker; notes and their leftovers expire in 10
  minutes; a device is forgotten after a day.
- Both offering at once; a reload on either side at any point; an answer
  to an offer no longer open; an offer come twice.
- A request: out of turn, short, late, refused, to a closed connection.
- A server frozen in mid-answer and a receiver frozen in mid-answer, both
  recovered whole (measured).
- A wrong clock on either device.
- An older sync.php, and a proxy that drops the headers.
- A full disk on the server: syncing goes on without the board.
- Leaving the library, switching libraries (the page reloads) and
  switching the switch off each close the connections and leave the
  board.
- The closing page's request in Chromium and in this Mac's WebKit
  (measured).
- Nothing in the block touches a player; serving is refused while
  playing where During playback says so.
- Nothing of the library's is on the board, and the log never holds an
  address.

## The measurements

- `tests/timing/meet.sh` (with `meet.js`): the idle table of 2.2. About
  an hour. `FROZEN=1` adds `meet-frozen.js`, 1.4's table: two connected
  pages, one frozen in mid-transfer each way round.
- `tests/timing/wkbig/run.sh`: F1's table, on a Mac. It builds a plain
  window on the system's WebKit (Swift), serves the page and a made-up
  132 MB file from this machine, and prints which reads were refused.
  Since 2.13.005 it also says what the page itself made of each file:
  stored, checked, and the same bytes as were sent.
- The Mac app's first try: `/usr/bin/log show` over the minute, for the
  name service's and WebKit's lines about `.local` names. The system
  keeps them only some days.
- The Pixel: `adb shell dumpsys activity processes com.android.chrome`,
  for `isFrozen`. And `PHONE=1 ./meet.sh` (`meet-phone.js`): the phone's
  Chrome, driven over USB, leaving the screen in mid-transfer; it ends
  with the phone locked.
