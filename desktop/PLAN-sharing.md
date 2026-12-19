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

## Open

- A link join needs: `driveCall` with the key in place of a token; the
  share's files named in the share itself (`appProperties` aren't visible
  to the key); nothing sent by the taker (a device that only receives
  still sends its logs and a waveform it made); the key works only from
  37player.com and test.37player.com, so the desktop, iOS and Android apps
  need their own arrangement; Google may limit a much-downloaded file.
- With or without the recordings: playlists alone, matched to tracks the
  taker already has (most Centers hold the same prayers), raised 19 Dec,
  not discussed.
- Expiry, and many takers at once (a retreat's set going to many Centers).
- kr37's note for a first connection (14 Dec): buy copyrighted recordings
  yourself.
- Whether the key is told a folder's parent (the test page could ask).
- The order of building, against #14 and the 31 Oct order (the joining
  fixes, Mirror, housekeeping's Drive tidy, sharing on Drive, then the
  droplet).
