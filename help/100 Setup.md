Setup

The first time PujaPlayer opens, it asks for your language, then **Try it out** or **Install**. The home page (pujaplayer.com) offers the same two.

- **Try it out** starts straight away, with nothing to set up. For two days, or until your fifth import, PujaPlayer asks nothing about where the library is kept or about backups. Then it asks once, **Done trying it out?**, and shows the way to set it up on this device. On a computer in Safari or Firefox it first suggests Chrome or Edge, since a library doesn't move from one browser to another by itself.
- **Install** looks at the device you're using and shows only the best way to keep a library on it, a step at a time.

Wherever PujaPlayer isn't installed, an **Install** button stays in the top bar and opens the same steps. For why they matter, see 'Reliability'.

### Mac, Windows and Linux: the desktop app

On a Mac, a Windows computer or Linux, Install offers the **desktop app**, downloaded straight from the steps. Its library is ordinary files in a folder, it updates itself, and it doesn't have to repeatedly prompt for permissions.

The first time:

- **Mac:** open the downloaded file and drag **PujaPlayer** into **Applications**, then open it from there. The app is signed and checked by Apple, so macOS only asks whether to open an app downloaded from the internet: choose **Open**.
- **Windows:** the app isn't signed yet, so Windows warns twice. First, in Edge's downloads the file is marked as not commonly downloaded: point at it, click **…** and choose **Keep**; then, in **Make sure you trust…**, click the arrow **▾** inside the black **Delete** button and choose **Keep anyway**. (In Chrome, choose to keep the file.) Then, when it opens, **Windows protected your PC** appears: click **More info**, then **Run anyway**.
- **Linux:** open the .deb (Ubuntu 22.04, Debian 12 or newer, Mint and the like) or the .rpm (Fedora, openSUSE) to install it with the software centre, or in a terminal: `sudo apt install ./PujaPlayer-linux-amd64.deb`. The app's pages keep themselves up to date; for a newer app itself, download it again now and then.

A computer where apps can't be installed: choose **I can't install apps on this computer**, and the steps show the Chrome or Edge way instead.

### Other computers: Chrome or Edge

On Linux or a Chromebook (or a computer that can't install apps), PujaPlayer keeps its library safely only in **Chrome or Edge**. Most browsers built on the same engine can too; in Brave, first turn on "File System Access API" at brave://flags. From Firefox or Safari, the steps copy the address to paste into Chrome or Edge, and carry on there. Then:

1. **Install PujaPlayer** as an app from the browser (the install icon in the address bar, or the browser's menu). The installed app keeps its permission for the library's folder, and the browser doesn't clear its storage when space runs low. The steps carry on in the app's window.
2. **Keep the library in a folder:** one copy, as ordinary files, in a folder you choose. Back that folder up with the rest of the computer.
3. **A shared library,** if you like: it works well for multiple devices, and keeps a copy away from this one.

A library kept in the browser's storage can still have an automatic backup folder: Settings → **Backups**.

### iPad and iPhone: the Home Screen

On an iPad or iPhone, Safari erases a website's data after 7 days without a visit, so a Safari tab is for testing only. Added to the Home Screen, PujaPlayer keeps its library. The Home Screen app has a library of its own, separate from Safari's, so add it **before** importing anything; if there's already something to keep in Safari, the steps say how to bring it along. In the Home Screen app, choose Install again to finish: a shared library in Google Drive if you use it, or backups by hand, kept few. See 'Phones and tablets'.

### Android: install it as an app

On Android, Install offers to install PujaPlayer as an app (or use Chrome's ⋮ menu → Add to Home screen). Chrome then keeps the library safe rather than clearing it when space runs low. The app and the website share one library, so it can be done at any time. Then, as on an iPad: Google Drive, or backups by hand.

### Choose one home for your library

Your library lives in one place, so decide where PujaPlayer will live and stay with it:

- **One browser.** Chrome, Edge, Firefox and Safari each keep their own library. So do two installations of the same browser: on Linux, for example, a Flatpak Chrome and a Chrome installed from a .deb package are two separate browsers.
- **One address.** The website (pujaplayer.com) and a 37-player.html file opened from your disk are separate libraries, with separate backups.

Settings → **Library** shows where the library you're looking at lives: the folder or browser it's kept in, the shared library it syncs with, and where it's backed up. To move a library somewhere else later, see 'Multiple instances'.

Browsers are more likely to mark an installed app's storage **persistent**, protected from being cleared when the disk fills up. PujaPlayer asks for persistent storage every time it starts; if the browser shows a prompt about it, choose **Allow**. To check whether it's been granted, open Settings → **Library info**.

### Opening audio files with PujaPlayer

Installed as an app, PujaPlayer can open audio files from outside it:

- **On a computer** (Chrome, Edge or Brave): it's offered under **Open with** for MP3, M4A, WAV, FLAC and the other audio types. It can be made the default for a type the usual way: Default apps on Windows, Get Info → Open with → Change All on a Mac, or the file manager's settings on Linux. The first time, the browser asks once whether to allow it.
- **On Android:** it's in the **Share** menu, so a recording can be shared to it from Files, a chat, or a recorder app.

Either way, PujaPlayer asks: **Play it now** (in a little player of its own; the library stays as it is, and anything playing in PujaPlayer is paused first), **Import** (the usual import, behind the PIN), or **Play and import** (imported, then played from the Library). This isn't possible on an iPad or iPhone, in Safari on a Mac, or in Firefox.

### The new address

PujaPlayer moved to **pujaplayer.com** in December 2026, when it took that name. It was 37 Player at 37player.com before, and at player.37dakinis.net until October 2026. Because the browser keeps a library separately for each address, a device that used an old address still has its library there. The old address shows **PujaPlayer has moved** in the top bar, with the way across for the open library: a shared library is simply joined again at pujaplayer.com; a library kept in a folder is opened there with **Find a library folder…**; any other library is exported at the old address and imported at pujaplayer.com, or restored from its backup folder. On an iPad or phone, the Home Screen app is then removed and added again from the new address. The apps for computers, phones and tablets aren't affected.
