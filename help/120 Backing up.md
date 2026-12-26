Backing up

PujaPlayer keeps your whole library inside the browser, and several everyday things can erase it there — clearing the browser's data above all (see 'Reliability'). The only real protection is a copy outside the browser, as ordinary files: a backup.

### Automatic backups (Chrome, Edge, and similar browsers on a computer)

In Chrome or Edge on a computer (Windows, Mac, Linux, or Chromebook), PujaPlayer can keep a backup folder up to date by itself, a few seconds after every change. Most other browsers built on the same engine can too; in Brave, first turn on "File System Access API" at brave://flags.

- **Setting it up:** Settings → **Backups** → Choose backup folder. Create a new, empty folder and choose it — not your existing music folder. You can change it later in Settings. If Chrome asks whether PujaPlayer may keep access to the folder, choose **Allow on every visit**; otherwise it will ask again each time you open PujaPlayer (the button at the top will say **Resume backups** — click it to continue).
- **A synced folder** (Dropbox, Google Drive, Syncthing, or similar) also gives you a copy off this computer.
- **The button at the top** shows how things stand, on every tab: **✓ Backed up** when all is well, **Backing up…** while it catches up.
- **Only when you say so:** under Settings → Backups → **When to back up**, choose **Only when I press Back up now** to keep your backups in the folder but write them only when you ask. The button at the top then turns red when there are changes, and pressing it brings the folder up to date.
- **Stop using this folder** (Settings → Backups) lets the folder go, leaving everything in it as it is; backups are then made by hand, as files (below). Choosing the same folder again later picks up where it left off, without asking, unless it would remove tracks from the folder that are no longer in your library.

### A library kept in a folder

A library kept in a folder (Chrome or Edge on a computer; see 'Libraries') isn't in the browser at all, so nothing the browser does can erase it, and it needs no backup folder: the folder is the library. The button at the top says **In a folder**. Back that folder up as you back up the rest of the computer, or make a manual backup (.37p) now and then.

### Manual backups (other browsers, phones, and tablets)

Firefox, Safari, and browsers on phones and tablets can't write to a folder, so backups there are manual — at your own risk. When the library has changes that haven't been backed up, a **Back up library** button appears at the top, red straight away. Clicking it downloads a backup file, ending in **.37p** (a zip inside; before version 1.4.092 backups ended in .zip, and still restore). Keep it somewhere safe; installed as an app on a computer, double-clicking a .37p file opens PujaPlayer and offers to restore it. The first one is a full backup of everything. After that you can choose between backing up just the changes since the full backup — usually tiny and quick — or a new full backup; PujaPlayer shows the size of each, and recommends a new full backup once the changes grow past half its size, or the full backup is more than two weeks old. A changes backup is no use without the full backup it builds on, and PujaPlayer can't see your files: if you've deleted that full backup, or aren't sure you still have it, choose **New full backup**. When a changes backup would be the usual choice, PujaPlayer asks first whether you still have that full backup (at most once a week), naming its file.

**Check my backup files** (Settings → Backups) looks at the backup files you choose, or the folder they're in, and says which to keep (the latest full backup and the latest changes made on it) and which can be deleted, with the total. It reads only each file's list of contents, so even a large backup takes a moment. It can't delete files itself: delete them in Files or your file manager. If the full backup that PujaPlayer's next changes backup would build on isn't among them, **Make the next backup a full one** starts afresh.

**On an iPad or iPhone,** a backup file of a large library takes many minutes: PujaPlayer builds it, and then Safari copies it, needing that much free space meanwhile. When it's ready, choose **Save to Files…** and where to keep it. Where that isn't offered, Safari shows a page with the file: tap **Open in…** or the share button, then **Save to Files**, since until then the file isn't kept. A phone or tablet in a shared library doesn't need backup files at all: the shared library is its backup, and **Back up library** says so first. A mistake that reached every device is undone with **History…** (Settings → Shared library or Backups), which keeps the shared library's earlier versions. Keep your backup files together in one folder — for example **PujaPlayer backups** in your Music folder: to restore, use 'Import / Export' → Restore backup from folder and choose that folder, and PujaPlayer puts the newest full backup and its latest changes together for you.

Browsers save downloads to their Downloads folder unless told otherwise, and PujaPlayer can't choose the folder for them. So set your browser to ask where to save — in Firefox, Settings → General → **Always ask you where to save files**; in Safari, Settings → General → File download location → **Ask for each download** — then choose your backups folder once, and the browser remembers it next time.

It's also worth keeping a copy of PujaPlayer itself in that folder, so your backups never depend on the website: download **37-player.html** from pujaplayer.com, or use **Set up locally** in Help's 'Runs in a browser'. Opened from the file, it keeps a library of its own — restore into it from your backups.

If the library isn't protected (no shared library, no automatic backups), has changes that aren't backed up, and hasn't been backed up for over a day, PujaPlayer asks once a day, the first time you open 'Edit Playlists' or 'Library': **Time for a backup**, with the ways to stop needing it. Nothing asks when you leave those screens: the red button says it instead.

Anyone can back up, even without the PIN — a backup never changes the library.

### What's in the backup folder

- **Library - do not touch** — the library itself. Please don't edit, rename, or rearrange anything in it; PujaPlayer relies on it exactly as it is. Its files are named by internal ID, not by title.
- **contents.csv** — a list of every track, with its artist, album, name, and playlists. Open it in any spreadsheet program to find a particular recording.
- **37-player.html** — PujaPlayer itself, for running without the website (see below).
- **README.txt** — a short explanation, for anyone who comes across the folder.

The backup is a mirror, not a history: something deleted in PujaPlayer is removed from the backup too. For a snapshot you can go back to, use 'Import / Export' → Export now and then, and keep that file somewhere else.

### Devices in a shared library

A device in a shared library doesn't need backups of its own: the shared library keeps everything, and PujaPlayer stops asking once everything on the device has reached it. One computer that keeps a backup folder is still worth having, for mistakes that reach everyone. See 'Shared library'.

### Restoring

If the browser's data is ever cleared, PujaPlayer starts as if new. Choose the same backup folder (Settings → **Backups** → Choose backup folder) and pick **Restore this backup** — everything comes back, and backups carry on in that folder.

You can also restore at any time, in any browser, from 'Import / Export' → **Restore backup from folder**.

### Automatic restore (on pujaplayer.com)

Turn on **Automatic restore** in Settings → Backups, and PujaPlayer keeps a note, with the website, of how each library on this device could be brought back: its shared library (the join code, or which Google Drive library) and where its backups went (the folder's name — browsers never tell a website a folder's full location — or the last backup file's, with the date). The note is sealed so only pujaplayer.com can read it, and kept in a cookie the browser holds apart from the library, so it survives what usually erases a library: Safari's one-week rule and the browser making room. Clearing the browser's data on purpose removes it too.

If PujaPlayer then opens with nothing in it, it asks **Bring your library back?**, naming what it found. **Bring it back** joins the shared library again in one tap; for a Google Drive library it asks you to sign in to Google again; for backups, it says where they were and opens the folder or file picker. **Start fresh** carries on with an empty library and doesn't ask again there. Turning the switch off forgets the note. It's only on the website, not in a copy opened from a file.

### One folder, one copy of PujaPlayer

Each copy of PujaPlayer — in a particular browser, on a particular computer — has its own library. If two copies back up to the same folder (for example, two computers sharing a synced folder), each would keep replacing the other's library. So when PujaPlayer finds that another copy has taken over its backup folder, it stops and shows **Backup paused**; click it to choose what to do. Restoring from a folder hands it over to the copy that restored it.

### Running without the website

As soon as you choose a backup folder, PujaPlayer puts a copy of itself there: 37-player.html. Open it in Chrome or Edge to run PujaPlayer without the website or an internet connection. If your backup was made from the website, the copy may start with an empty library of its own — restore from the same folder as described above.

That copy keeps itself up to date: when a newer version is published and there's an internet connection, it shows an Update button at the top. Updating keeps your library exactly as it is. Keep the file in its backup folder — that's what lets it update itself. Chrome or Edge on a computer only.
