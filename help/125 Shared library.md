Shared library

A shared library keeps the same tracks and playlists on several devices: the rooms of a Center, or your own computer, phone and tablet. A change made on any of them, such as a new playlist, a renamed track or a tweak on the iPad, reaches the others by itself within a few minutes.

### Joining

Start from **Install**'s steps (the button in the top bar, or the welcome's Install), from Settings → **Shared library** (**Join or create a shared library…**), or from Settings → **Library** → **All libraries** → **New library**. All three ask the same two things. First, where the shared library is kept: **I have a join code** (on pujaplayer.com or another server) or **Google Drive**. Then only what that needs. For a join code, that's the code from whoever runs your shared library and a name for this device (for example "Temple iPad"); then choose **Next**. Every step before anything happens says **Next**; the last one, which says how much will travel, says **Do it now**. A new library on a server is made by whoever runs the server, so from PujaPlayer you can only join one there.

To bring only some of the shared library to this device, choose **Only what I choose** at the step after the code. Nothing moves before then: that step says how much would travel either way, with the numbers for this device and the shared library, and you choose there. Partial sync can also be turned on or off later. See 'Partial sync' below.

- **A device with nothing in it yet** simply receives the shared library.
- **A device that already has a library** asks first. Each choice says what it removes, sends and downloads. **Use the shared library here** replaces what's on this device with the shared one, so anything only on this device is removed. **Combine them** (the suggested choice, since it loses nothing) adds this device's tracks and playlists to the shared library, which is how the first device fills an empty shared library. A recording this device imported separately (so PujaPlayer knows it by a different ID) is matched to the shared copy by its name, album, artist and length, so combining doesn't create duplicates. Folders and playlists work the same way: a folder or playlist with the same name in the same place becomes one with the shared one, such as the **Archive** folder every new library starts with. If a playlist's tracks differ, this device's version is kept beside the shared one as "Name (device name)", marked ⚠.

Before anything moves, PujaPlayer says how much joining will download or send (for example "about 2.1 GB"). On mobile data or a slow connection, you can cancel and join later.

The tracks' details and playlists arrive straight away, on every device. The audio follows in the background, shown in the bar along the bottom. A track that hasn't arrived yet is fetched the moment it's played. While anything is playing, sending and receiving pause between files so the sound stays clean, and pick up again when it stops. While the first device is still sending its audio, the others show how many files are still on their way, and pick them up as they arrive. A large library takes a while the first time; after that, only what changed travels.

### On Google Drive

A shared library can also live in a folder of your Google Drive. Choose **Google Drive** where PujaPlayer asks where the shared library is kept, then **Use Google Drive…**, and sign in with Google. PujaPlayer then shows the PujaPlayer libraries in that Google Drive: choose one to join, or **Make a new library on Google Drive**. It appears in your Drive as a folder called "37 Player – " and the library's name.

- **Every device that shares it signs in with the same Google account,** a Center's account, say. Sharing one Drive library between several people's own Google accounts isn't possible yet.
- **PujaPlayer sees only what it made** in that Google Drive, nothing else.
- **Everything else works the same:** what's on each device, reviewing changes, receiving updates only, and leaving.
- **If Google asks you to sign in again** (the sign-in was removed in your Google account, say, or the device went unused for months), the button at the top says **Sign in to Google**. It takes you to Settings → Shared library and **Sign in to Google again**.
- **Leave the folder alone in Drive:** don't move or rename what's inside it. Moving the folder itself, or renaming it, is fine.
- **How full it is:** Settings → Shared library shows how much of the Google Drive is used. If the Drive fills up, PujaPlayer says so ("The Google Drive of … is full") and tries again every half hour, or at **Sync now**.
- **Free up space…**, beside it, deletes for good what the library no longer uses: its earlier versions, and audio and pictures that were replaced or belonged to deleted tracks. Choose how far back **History** should still reach: 1, 7 or 30 days, or **Current version only**, for starting fresh (a library just made and experimented with, or a Drive that's full); it says how much that frees before anything is deleted. The library as it is now is never touched, and a file another device is still sending is never one it deletes.
- **Your Google Drive is already full?** Every Google account comes with 15 GB free, shared by its Gmail, Photos and Drive, so email and photos may leave little room for audio. A new Google account made just for PujaPlayer has its 15 GB to itself: make one, and sign in with it on every device that shares the library. (Google One adds more space to an account, for a monthly fee.)
- **Changed your mind?** If you make a new library on Google Drive and back out before anything is saved in it, its empty folders go to your Drive's trash.

### Day to day

There's nothing to do. (The less used switches and the server's version are under **More** in Settings → Shared library.) PujaPlayer checks a few seconds after every change, every few minutes while it's open, and whenever it comes back on screen. **Sync now** in Settings does it at once. Settings also shows when this device last checked, and whether it's **up to date**, still **updating** (downloading or sending audio), or **waiting** for files from other devices that haven't sent them yet.

- **Working offline** is fine: everything plays from this device as always, and changes are sent the next time it's online.
- **Each device keeps its own settings**: display, PIN, backups and volume aren't shared.
- **The shared library is this device's backup.** Once everything on a device has reached the shared library, the **Back up library** button at the top reads **In sync**, and PujaPlayer stops reminding you to back up. Until then (just after a change, or while audio is being sent), it says **Syncing…**. Tapping **In sync** still lets you save a backup on this device: it opens with **Up to date**, then the usual backup choices.
- **If sending doesn't finish.** Changes and audio made on a device are only on that device until they've been sent. If something has been waiting for more than three days (the device offline, say, or the server refusing it), the button at the top turns red and reads **Sync isn't finishing**, and once a day PujaPlayer says so when 'Edit Playlists' or 'Library' opens, with Shared library settings and backing up as the ways out.
- **Who keeps backups.** A shared library still needs one device that backs it up: it protects against losing a device, but not against a mistake, because a mistake is shared too. A computer with Chrome or Edge and a backup folder (see 'Backing up') does it by itself, and every device shows when it last did, for example "Backed up by Office laptop, today" (on the button's tooltip, and in Settings → Backups and Shared library).

### History: going back

Every version of the shared library from the last 30 days is kept (on Google Drive, all of them). **History…**, here in Settings → Shared library (or Settings → Undo history), can roll the whole library back to any of them, or bring back one playlist or track as it was. See 'History and Undo'.

### If a device loses its library

If a device's browser data is cleared, or you want to undo a mess on one device, don't restore an old backup into it: join the shared library again, and choose **Use the shared library here**. That brings back everything as it is now, with everyone's latest changes.

Restoring a backup on a device that's in a shared library offers **Get the current shared library** for this reason. Restoring an older backup there instead first leaves the shared library, because otherwise everything deleted since the backup was made would come back for everyone. A backup made on a device in a shared library says so when it's restored, and suggests joining that shared library instead.

### When two devices change the same thing

PujaPlayer compares each device's changes with the last version they both had, so most changes simply combine. A rename on one device and new artwork on another both survive, and so do two different playlists edited at the same time.

- **The same playlist's tracks changed on two devices before they synced:** both versions are kept. The shared one keeps its name; the other appears beside it as "Name (device name)", marked ⚠. Look at both, keep the one you want, and delete the other.
- **The same detail of a track changed on both** (the same track renamed differently, say): the version that reached the shared library first wins.
- **Deleted on one device but edited on another:** the edited one is kept. A track still used in a playlist is never deleted.

### Two copies of one recording

A track's recording can differ between this device and the shared library: when a device joins with tracks it already has, when it rejoins after leaving, or when something went wrong in between (a copy that was never sent, say). With no common history to go by, PujaPlayer looks at both copies, without downloading either, and decides like this:

1. **The same recording on both:** nothing moves. This device simply takes the shared library's record of it.
2. **The shared library's copy never reached the server:** this device's copy is kept, and sent.
3. **The server's copy is damaged:** this device's copy is kept, and sent.
4. **Both are good, and different:** the newer one wins. Each copy carries the time it was made, from the clock of the device that made it. If the shared library's is newer, this device's older copy is kept for a day in Undo's store on this device.
5. **This device's copy is missing or damaged:** the shared library's is used.

Each decision is written in the background log, naming the track. And if the shared library is ever waiting for this very device to send a copy it no longer has, this device uses its own copy of that track instead, and sends that.

### Tracks that haven't arrived yet

A track whose audio isn't on this device yet shows its name in **bold**, with the reason under it:

- **"On its way from the shared library"** means the shared library has the audio, and it's downloading. On Playing, **Get them now** above the list fetches a playlist's missing tracks straight away, even while something plays.
- **"Waiting for Office laptop to send it"** means the device that added the track hasn't sent its audio yet, perhaps because it was closed too soon. It arrives once that device is open and online again.
- **"It was to send this copy, but no longer has it"** means this device itself was the one to send it, and that copy is gone. Use **Find or replace…** with a good copy, or delete the track.

Big recordings are sent in pieces of 16 MB (from version 1.4.187, with a server that's been updated too). If the connection drops part-way, sending carries on from where it stopped instead of starting again, and Safari, iPads and the Mac app can send files of a gigabyte or more.

Playing also says above the list how many of the playlist's tracks can't play yet, so check before a session starts.

Pressing play on a track that's on its way fetches it at once. If it arrives within a few seconds, it plays. If not, a message says it's still coming. Press play again once it's here. It never starts by itself later, so it can't interrupt whatever you've moved on to.

While PujaPlayer is sending audio, the bar along the bottom says so. Keep it open until that finishes. Closing the window asks first. Closing a laptop's lid can't be caught, so wait for the bar to finish before you close it.

### Phones and tablets

A phone or tablet stops PujaPlayer soon after its screen locks, which pauses a big first sync. On a phone or tablet, Settings → Shared library has a **Keep syncing with the screen off** switch, which stays as you set it. While it's on, whenever there's something to send or receive and nothing is playing, PujaPlayer keeps going by quietly playing silence, with the progress on the lock screen, until everything has arrived. Playing always comes first: syncing waits while a session plays and carries on by itself the moment it stops, even with the screen locked. The lock screen's pause button stops it until you next open PujaPlayer or play something. It's best done plugged in.

Sharing uses mobile data like any other connection, because a shared library only works when every device keeps it complete. The one big transfer is when a device joins, and the join screen says how much that will be before it starts.

### Reviewing changes before they sync

To decide for yourself what comes and goes, turn on **Review changes before syncing** in Settings → Shared library. Nothing then changes on this device or in the shared library until you say so. PujaPlayer still checks, and when this device and the shared library differ, a button at the top says so, such as **3 shared changes**. Tap it (or **Review changes…** in Settings, which appears while this is on) to see the list.

Each row is one difference: a folder or playlist, a track, or the order of things inside a folder. The left side says what this device has, and the right side says what the shared library has. The arrow between them says which version wins:

- **→ Send:** this device's version goes to the shared library.
- **← Take:** the shared library's version comes here.
- **✕ Skip:** leave both as they are for now. The row comes up again next time.

Tap an arrow to change it. Each row starts with a suggestion: send what changed here, take what changed in the shared library. A row changed in **both** places is shown in red with **?**, and you choose. **Synchronize** does what the arrows say, and it waits until every **?** is decided.

New tracks are listed under the playlist that uses them. If you take or send a playlist, its new tracks have to come along, so their arrows are locked, with a note saying which playlist needs them. Skip the playlist and they unlock.

If anything changes while the list is open (someone else syncs, say), Synchronize first shows the updated list, keeping your choices where nothing changed. Check it, then press Synchronize again.

### What's on this device

**What's on this device…** in Settings → Shared library shows the whole shared library, with everything that's on this device selected and the size of each folder and playlist. The total at the top says how much of the shared library this device holds.

- **Select** a playlist or folder to bring it here; **clear** it to take it off this device. The shared library keeps it, and so do the other devices. A track used by two playlists stays while either is selected.
- **Nothing changes until Apply.** The bar at the bottom says what Apply will do, for example "Brings 12 tracks (840 MB to download) · Takes 3 tracks off this device".
- **Albums**, below the playlists, list every album in the shared library. Select one to bring its tracks here, for example to make playlists from them, without bringing any playlist. Open an album (▸) to select single tracks, with each one's size. A track that comes with a selected playlist shows as selected, marked "comes with a playlist". An album shows as selected when all its tracks will be here, and partly selected when only some will.
- **Folders** open and close by their arrow or their name; the box beside them selects everything inside.
- **Cancel** leaves everything as it was.

### Everything, or only what you choose

Under **On this device** in Settings → Shared library:

- **Everything in the shared library** (the usual choice): everything comes here and stays in step. A Center's playback computers and iPads, or your own phone and laptop, work this way, with nothing to think about. Clearing something in What's on this device asks first, then switches the device to the other choice.
- **Only what I choose:** this device holds what's selected in What's on this device. What it holds stays in step both ways, including new tracks added to its playlists elsewhere. Good for a small iPad, a laptop for one retreat, or helping with a few of a Center's playlists from home.
  - **New playlists from other devices** wait for you, marked **New** in What's on this device; the button at the top says how many, for example **2 new in the shared library**, and opens it. Looking is enough to clear the count: they stay marked **New** while you look, and you don't have to bring them. Turn on **New playlists from other devices come here by themselves** to have them arrive on their own (what you've cleared stays off).
  - **Deleting asks which you mean.** Deleting a folder, playlist or track offers **Remove from this device** (the shared library keeps it, and What's on this device can bring it back) or **Delete everywhere** (it's deleted from the shared library and every device). Anything that disappears from this device some other way, such as through Library cleanup, counts as removed from this device. Only **Delete everywhere** deletes from the shared library.
  - **Tracks used by playlists that aren't on this device:** after **Delete everywhere**, PujaPlayer looks in the shared library. If other playlists there use those tracks, it lists them and asks: **Delete everywhere, from those playlists too** (as a device holding everything would), or **Keep them for those playlists** (they leave this device only). If the shared library can't be reached at that moment, they're kept for those playlists, and the background log says so.
  - **Playlists the tidy-up removes** along with tracks deleted everywhere (an emptied playlist, say) are deleted everywhere too.
  - **Choosing Everything again** brings the whole shared library here. PujaPlayer says how much that is first.

When joining, choose **Only what I choose** at the step that says how much will travel. Everything already on the device joins the shared library, and What's on this device opens so you can select what else to bring. If what's here is all you want for now (rejoining with the same playlists, say), choose **OK** to keep it as it is.

### Receive updates only

For a player nobody edits on, such as a meditation room's laptop, turn on **Receive updates only** (Settings → Shared library → More). That device takes every change from the shared library and sends nothing, and nothing in the library can be changed on it: Edit Playlists, Library and Import say so instead of opening, and so do Library cleanup and File conversion in Settings. Where the device holds more than one library, the lock on this one's header in Playing stays shut. To change something, do it on a device that sends its changes, or turn the switch off again.

### Giving playlists to other people: offerings

A shared library keeps your own devices alike. To give one playlist, or a folder of them, to someone else, make an **offering**: a link they take it from. There are two kinds, by where the recordings come from:

- **From the shared library.** For a library that is shared, on a device that sends changes. The recordings are already in the shared library, so nothing is sent from your device, and the link works for anyone, anywhere, until you turn it off.
- **From this device, over local Wi-Fi.** For any library, shared or not. Nothing is uploaded. Whoever opens the link gets the recordings straight from your device, while both devices are on the same local Wi-Fi (the same home or building network) with PujaPlayer open. It uses none of your internet allowance, and suits large copies between devices in one place.

How they work:

- **Making one:** open the playlist in Edit Playlists, then Import / Export → Export. Choose the playlist or its folder (or **Playlists from different folders…**), then **A link (an offering)**. In a shared library, **Its recordings come from** asks which kind. **Make the link** shows the link to copy and send, and **Copy a message to send** gives it with the steps for opening it. Anyone who has the link can copy those recordings, so offer only what is yours to offer.
- **What it holds** is the playlist as it was at that moment: an **edition**. Later changes in your library don't reach it until you publish the next edition. An **Expiry** can be set; with none, the link works until the offering is turned off.
- **Your offerings** are listed in Settings → Shared library → **Offerings**, each with **Copy link**, **Publish edition** (the next one, under the same link) and **Turn off**. Turning one off stops its link for everyone; what people have already copied stays with them.
- **Taking one:** the link opens PujaPlayer and shows what is offered. There are two ways to take it:
  - **Import now** copies it into the library that is open, under a folder called Received: the playlists at once, their recordings following in the background, and a track you press is fetched first. After that it is yours, and nothing stays linked.
  - **Follow it** makes it a library of its own on your device, beside your others. Nothing in it can be changed there, and each new edition the giver publishes arrives by itself. To change a playlist of it, copy it into a library of your own: ☰ → Import / Export → Copy to another library.
- **Where the link opens:** in a web browser, PujaPlayer there. If your own library is in the PujaPlayer app, use **Open in the PujaPlayer app**, or **Copy the link** and paste it in the app: ☰ → Import / Export → **Open an offering**. On an iPhone or iPad, PujaPlayer on the Home Screen keeps its own library apart from Safari's, and a link can't open it: copy the link and paste it there.
- **Over local Wi-Fi, what to expect:**
  - Keep PujaPlayer open on both devices, with the library that gives it open on yours, until everything has arrived. On a phone or tablet, keep PujaPlayer in front with the screen on.
  - The first connection can take up to five minutes, and is quicker while your device still shows the offering's link.
  - If it stops (a device closed, or taken away), it carries on from where it was when the two are next on the same local Wi-Fi with PujaPlayer open.
  - Your offering's row says which device is taking it and how many recordings are still to go.
  - Roughly, as measured: between two computers a gigabyte takes a minute or two; to an iPad about five; to or from a phone, ten to twenty.
  - A phone or tablet that is playing gives nothing meanwhile (the taker is told, and it carries on when playing stops).
  - The first time, the PujaPlayer app on a phone or tablet asks to use the local network: allow it. In Chrome on Android, allow "Nearby devices" for Chrome in Android's settings.
  - A guest network that keeps its devices apart won't work. Nor does the PujaPlayer app on Linux: open the link in Firefox or Chrome there instead.
  - Someone following it gets each new edition when the two devices next meet in this way.
- A copy can also be given as a file, with no link at all: Export → Native makes a .37p to send any way you like.

### Leaving

**Leave shared library** stops syncing this device. Its library stays as it is now, as an ordinary library of its own, except for tracks whose recordings never arrived on this device (it left while they were still coming, or they weren't chosen for it): those are removed, since they couldn't be played. PujaPlayer says how many before you leave, then asks about the playlists that used them: ones left with no tracks can be removed or kept empty, and ones left with some missing can have those tracks taken out, or be removed.

### If something goes wrong

- **Background log:** Settings → About → **Background log** lists what PujaPlayer did behind the scenes on this device, for all its libraries: each file sent or received, what syncing saved, imports, conversions, backups and any errors, with a line every 10 minutes while PujaPlayer is open (on every device, with a shared library or not). It's kept on this device even if PujaPlayer closes or crashes, so a gap in those lines shows when it stopped. **Copy all** puts the whole log on the clipboard, and **Share…** sends it as a text file (on a computer without sharing, **Save as a file** saves it): both start with this device's version, browser and storage, so whoever helps you can tell where it came from. That's easier and safer than selecting lines by hand, which can leave an older copy on the clipboard.
- **Each device's logs are kept in the shared library too,** sent at most every half hour (and not in the first two minutes after opening), so a problem on one device (the iPad, say) can be looked into from another. Only the lines about this library go there, with those that concern no library: a device's other libraries (a personal one, say) stay out of it. **Send feedback…** (in Help, and in Settings → About) lists them.
- **Send feedback…** sends a message to the author of PujaPlayer, with this device's logs and, from a shared library, the other devices' recent ones, each with a box to leave it out. An email address is optional, for a reply.
- **Going round in circles:** if this device saves to the shared library 30 times in 2 minutes, syncing stops by itself and says so. **Sync now** starts it again.
- **Opening without syncing:** add `?nosync` to the end of PujaPlayer's address (for example `https://pujaplayer.com/pujaplayer.html?nosync`). Sharing stays off for that session, and Settings lets you leave the shared library.
