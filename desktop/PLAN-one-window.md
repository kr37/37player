# One window of 37 Player at a time (TODO.md #13.5)

kr37, 19 Dec 2026: "I've been thinking for a while that we should probably
change from allowing and working with multiple windows to preventing them.
It seems we have to have a fair number of mitigations to deal with possible
changes, when very few people will ever think to have multiple windows
open, and I'd really prefer everyone be using an app with a stable DB
instead of browser windows." (Earlier, musing, 12 Dec: several windows are
probably rare, and not during critical sessions; docs/history/2.9.md,
2.9.055.)

Decided. Before #14, which it makes simpler
(desktop/PLAN-playing-libraries.md). **The guard is built** (2.11.015: how
it works is in docs/notes/libraries.md, "One window at a time"; the
standing decision is in NOTES.md; help 060 says it). **The mitigations
went in 2.11.018** (kr37, 19 Dec 2026: "Go ahead with a full cleanup";
docs/history/2.11.md, 2.11.018), all but the version announcement, back in
2.11.019 for windows from before the guard (TODO.md has it going later).
Done: this plan is kept as the record.

## The guard (built in 2.11.015)

- The desktop app already runs one copy of itself (the shell's
  single-instance plugin), so this is for browsers and Home Screen apps.
- A browser can't stop a second tab from opening, but that tab can refuse
  to open the library: it says 37 Player is already open in another tab or
  window, with "Use it here instead", which asks the first window to close
  its library and say where it went. If something plays there, the first
  doesn't close (stability question 1): the new tab says so and offers
  nothing that would stop it.
- A precedent: an older window stood down for a newer version
  (BroadcastChannel `37player-version`; NOTES.md, "Old windows").
- Web Locks and BroadcastChannel need Safari 15.4; 37 Player supports 13.1,
  so older Safari needs a localStorage check (the `storage` event, or a
  heartbeat).
- A window from before the guard doesn't know of it; the version
  announcement covers that until such pages are gone (taken out in
  2.11.018, back in 2.11.019: kr37, 19 Dec 2026, "I just wonder if I was
  too strong in saying that nobody would be using two windows").

## What could go afterwards (gone in 2.11.018)

- Live updates of the library between windows (`37player-sync`) and their
  hold while a dialog is open (`applyPendingSync`); the lost conversion in
  conv4 (TODO.md, Fixes) goes with it.
- Two windows on two libraries (sessionStorage `37player.library`).
- The logs shared across windows (twolog's WebKit failures, TODO.md,
  Fixes).
- Most of "playing in any window" (`playingAnywhere`, `anyWindowPlaying`).
- Keep the cheap guards: a save checks that the library's revision hasn't
  changed (`idbWriteLibraryIfCurrent`), and writes keep their lock.
- Each removal says why, and its tests (libs, twolog, conv4 and the rest)
  change or retire with kr37's OK.
