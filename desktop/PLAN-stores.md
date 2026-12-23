# The App Store and Google Play: getting ready to submit (TODO.md #1)

Talked through with kr37 on 22 Dec 2026. He submits once the big
features that need shell changes are in (being built in Claude Code over
the following days); everything here is what can be got ready meanwhile,
and what those sessions should fold into their shell work. Earlier talks:
"Rust for iPads" (13–16 Dec: the iOS shell, the App Store, his legal name
as seller), Google Play's terms as found on 18 Dec (now here, below), and
"App store and browser modes" (19 Dec: the browser as a try-it-out mode,
not written up as a plan yet). How it went is in docs/history/2.12.md,
"The App Store and Google Play: the plan" (22 Dec).

## Decided

- **Both stores.** The iPhone and iPad app through the App Store
  (kr37, Dec 2026: TestFlight "sounds awkward for people to use. So,
  Apple's review is the direction"); the Android app through Google Play
  (kr37, 18 Dec: "It seems that the Play Store would be best"). The Mac
  stays outside the Mac App Store, signed and notarized as now
  (docs/notes/desktop-app.md, "Out of the App Store", 6 Nov).
- **iPhone and iPad, one app** (kr37, 22 Dec: "Definitely iPhone and
  iPad. Friends can help with screenshots."). It's built that way
  already (no device family set, so both; iOS 15.0 and later, which
  takes in a Center's iPad on iPadOS 16.6).
- **Not offered on Apple-silicon Macs** as an iPad app (kr37, 22 Dec:
  "Fine, no need for iPad app on desktops."): the desktop app is the
  Mac's. In App Store Connect, Pricing and Availability, turn off the
  iPad app's availability on Mac.
- **Names shown.** kr37's legal name is fine in public, as Apple's seller
  (13 Dec); his other name stays out of public text (NOTES.md, "No
  personal name in public-facing text"). Google Play shows a personal
  account's legal name, its country and the developer email; the full
  address only for an account that earns money (Play Console Help,
  "Required information to create a Play Console developer account").
- **support@37player.com** is the public contact (kr37, 22 Dec): the
  stores, the privacy and support pages, Google's sign-in screen, kept
  with iCloud+ (The mailbox, below).
- **The EU:** a non-trader under the Digital Services Act (37 Player
  earns nothing). A trader's address, phone and email would be shown on
  the EU store pages.
- **Store builds follow `main`'s pages** (an m build's channel).
  desktop/ios-run.sh and android-run.sh follow `dev`'s by default.

## The long pole: Google's closed test

A personal Play account made after 13 Nov 2023 can't publish to
production until a closed test has had at least 12 testers opted in,
without a break, for the 14 days before applying (Play Console Help,
"App testing requirements for new personal developer accounts").
Production can't come sooner than two weeks after that test starts,
whatever else is ready.

- Start it as soon as the account and a signed release build exist,
  with whatever build that is: the pages update themselves, and later
  builds go to the same track.
- Testers need an Android device and a Google account; aim for 15 or
  more, so one dropping out doesn't restart the count. Most of kr37's
  circle uses iPads and iPhones, so finding them is the real work.
- Internal testing (up to 100 people, no review) is separate and
  doesn't count towards it.
- After day 14, apply for production; Play asks about the test.
- An organization's account skips the closed test but needs a D-U-N-S
  number (up to 30 days) and shows the organization's address and phone.

## Now, no code (kr37)

1. **support@37player.com** set up first (done 22 Dec): Play's account
   setup proves the developer email with a code.
2. **The Play Console account:** US$25 once (as last known), and a check
   of kr37's identity that can take days. Worth considering a Google
   account made just for 37 Player to own it (and to receive support@'s
   mail, if forwarding is chosen).
3. **App Store Connect:** create the app record now (name "37 Player",
   bundle ID `com.player37.app`). It reserves the name and gives the
   App Store address for the home page and the Install guide. Declare
   non-trader status (Business → Agreements → Compliance). Turn off Mac
   availability.
4. **Google's sign-in screen** (Google Auth Platform → Branding):
   confirm it's "In production" (GOOGLE-DRIVE-SETUP.md, 2). Its user
   support email can only be the signed-in Google account's own address
   or a Google Group it manages, so support@ gets there only as a Google
   account of its own: one made with support@37player.com as its sign-in
   ("use your existing email"), added to the Cloud project as an owner.
   That same account can own the Play Console.
5. **Find the Android testers.**

## The mailbox

kr37 asked (22 Dec): "Any suggestions for the hosted mailbox provider?
Could I actually work out gmail as the host". What was found:

- **Gmail, free:** Namecheap's free forwarding (works while 37player.com
  uses Namecheap's BasicDNS; it sets the MX records and an SPF record of
  its own) sends support@'s mail to a Gmail; replies go out as support@
  through Gmail's "Send mail as", with smtp.gmail.com and an app
  password. Google says the Gmail address can still be seen in the
  headers, so it should be a Gmail made for 37 Player, not a personal
  one. Replies aren't signed for 37player.com, so some services may file
  them as spam. Google announced in 2026 that Send as for other addresses
  would end in January 2027, then in mid-December said it would stay.
- **iCloud+ Custom Email Domain:** included with an iCloud+ plan; mail
  goes out from Apple's servers as 37player.com, read in Mail on every
  Apple device and in Thunderbird over IMAP (with an app-specific
  password). An address added there can't later be an Apple Account's
  sign-in.
- **Google Workspace:** Gmail proper on 37player.com, paid per user.
- **The droplet:** receiving is an MX record and a Postfix alias, but
  since SendGrid's relay ended (30 Oct) its mail only delivers locally,
  so replying would need a relay and SPF/DKIM for the domain.

Neither store cares who keeps the mailbox: Apple asks for a support web
address (and a private contact for review), Google for a developer email
proved by a code. kr37, 22 Dec, has no iCloud+ yet and doesn't mind
about US$1 a month for it.

feedback.php sends as feedback@37player.com to kr37's own mailbox on
the droplet itself, so it's unaffected. A domain has one SPF record: merge
rather than add. **Decided and done** (kr37, 22 Dec): iCloud+ with 37player.com as a
custom domain (Apple's MX, SPF, DKIM and verification records at
Namecheap, plus `_dmarc` TXT `v=DMARC1; p=none`), support@ created and
set as the iCloud account's sending address; the first test message
arrived in Junk, and a reply from support@ reached Gmail with SPF, DKIM
(37player.com) and DMARC all passing. The catch-all stays off.

## Automatic restore's cookie

The only cookie 37 Player sets, on the website only, and only for someone
who turns Automatic restore on; the apps never set it, so it changes
nothing for the stores. kr37 looked in the droplet's access logs on
22 Dec: two different addresses had sent it an entry
(`restore.php?op=put`) in the time the logs cover.

- **Proposed:** it goes with the browser as a try-it-out mode (19 Dec):
  restore.php, its box in Settings → Backups (`renderAutoRestoreSetting`,
  `offerAutoRestore`, `autoRestoreEntry`), its test, and its section of
  the privacy page, which can then say 37 Player sets no cookies.
  **Open:** now, with that work, or not.

## The website and Help (page only, on `dev`)

- **privacy.html:** the iPhone/iPad and Android apps (updated through
  the stores; their pages update from GitHub as the desktop app's do;
  offerings read with the apps' own key, nobody signed in; a link opening
  the app through the site's `.well-known/` files); Android's audio-files
  permission (only to copy in files the person chooses); a line that it
  isn't directed at children; how to have anything removed; Apple's and
  Google's crash figures, when the person allows sharing them;
  support@ as the contact; a new date. The cookie's section goes if
  Automatic restore does.
- **A link to the privacy page inside the app** (About, in Settings and
  in Help). There's none today, and Apple expects the policy to be reachable
  from within the app as well as from the listing.
- **support.html** (Apple requires a support address): support@, Send
  feedback, Help, and moving a library from Safari or Chrome into the app
  (join its shared library, or a .37p out and in: a browser's library
  isn't visible to the app).
- **The home page:** the App Store, Google Play and the desktop
  downloads first, "Try it in this browser" second; Hardware requirements
  rewritten around the real minimums (iOS/iPadOS 15, Android 7, macOS
  10.15.4, Windows 10; the before-iOS-17 1 GB limit and browser storage
  go); the 37-player.html download and its "coming soon" go; new
  screenshots; Support and Privacy at the foot. Small: "tweak" →
  "tweaked"; the backdoor PIN perhaps not advertised there (next).
- **The PIN, if it's forgotten.** kr37 asked (22 Dec): "Maybe for the
  PIN, we should give a field for an email when they set the PIN, and on
  the PIN access dialogs, Forgot pin? would send email to them?" Weighed:
  an address kept somewhere (the library, or a server), mail sent by the
  droplet (which can't send out now), a reset that has to work on a
  temple iPad with no internet, and an email address added to the
  privacy answers; and the PIN, kept on each device and never sent, only
  guards against accidental changes ("please" always works,
  `PIN_BACKDOOR`; screens.md). Proposed instead: "Forgot PIN?" in the
  PIN dialog, opening the Help topic that gives the recovery word.
  **Open.**
- **Help and the Install guide:** topics for the iPhone/iPad and Android
  apps; "Runs in a browser", "Reliability" and "Setup" rewritten with
  the apps first; Install on an iPhone, iPad or Android device pointing
  to its store (the two store addresses as constants, turned on at
  launch). Play's is known now:
  `https://play.google.com/store/apps/details?id=com.player37.app`.
- **THIRD-PARTY-NOTICES.md:** ffmpeg.wasm isn't listed. Its standard
  core includes GPL parts, as far as is known; keep it a download from
  37player.com rather than part of the store builds, and list it with
  where its source is (the `ffmpeg-nosimd` branch's workflow).
- Perhaps a README for the public repository.

## The shell (for the Code sessions, with the features)

**iOS**
- **A privacy manifest,** `PrivacyInfo.xcprivacy`: there's none in
  `gen/apple`, and since 1 May 2024 App Store Connect refuses an app
  that uses Apple's required-reason APIs without declaring why. Xcode's
  privacy report on an archive lists what the shell and its plugins use
  (file timestamps, UserDefaults, disk space and the like).
- **`ITSAppUsesNonExemptEncryption` false** in Info.plist (HTTPS only),
  so no upload asks about export compliance.
- **Archiving and uploading:** ios-run.sh notes Xcode 27's export step
  failing ("Couldn't load -exportOptionsPlist"); Xcode's Organizer
  (Product → Archive, then Distribute) for the first upload. The build
  number rises with each upload.
- **The icon** at 1024 px, with no transparency.
- TestFlight isn't needed. A short external test with a few friends
  before the release would be a first read of review; kr37's view of
  TestFlight is above.

**Android**
- **Release signing:** an upload key, kept in two safe places; Play App
  Signing; a release .aab (android-run.sh makes debug builds); a
  `versionCode` that always rises (2.12.2 → 21202, say).
- **`.well-known/assetlinks.json`:** add the SHA-256 of Play's
  app-signing certificate (Play Console → App integrity). Play signs
  the app again with its own key, so without it an offering's link won't
  open a copy installed from Play.
- **The Android TV lines** from Tauri's template (the leanback feature,
  `LEANBACK_LAUNCHER`) go, unless TV is wanted.
- **Foreground services:** Play Console's App content page asks an app
  aimed at Android 14 or later to declare each kind it uses, with a link
  to a video of a person starting it. Two short recordings:
  `mediaPlayback` (P37Service: playback starting, going on locked) and
  `dataSync` (BusyService: an import or sync going on with the app off
  screen). Look at BusyService against newer Android's time limits for
  `dataSync`.

**For the Wi-Fi share** (desktop/PLAN-wifi-share.md, step 0; kr37,
23 Dec: in the first store versions, so they needn't wait for an update).
**In the shell since 2.13.0** (23 Dec; docs/history/shell.md):
- **Android:** `ACCESS_LOCAL_NETWORK` in the manifest, and
  `p37_local_network`, which says how it stands and puts Android's own
  question (a runtime permission of the Nearby devices group). The app is
  built for Android 17 (`targetSdk` 37), which keeps it off the local
  network without it. Still to do for Play: a line on why in its Data
  safety and permissions pages (recordings copied between the person's own
  devices on one Wi-Fi).
- **iOS:** `NSLocalNetworkUsageDescription` in Info.ios.plist ("37 Player
  copies a shared library's recordings between its devices on the same
  Wi-Fi."). Apple's TN3179 says a WKWebView's traffic needs no local
  network permission, so the prompt probably never shows; the sentence is
  there in case it does. Still to do: the review notes say what the local
  network is used for.
- **Everywhere:** `fs_disk_free`, the disk's free space. It calls
  `statvfs`, one of Apple's required-reason calls (disk space,
  `NSPrivacyAccessedAPICategoryDiskSpace`; the reason that fits is
  E174.1, shown to the person or used to decide whether there is room to
  write): the privacy manifest above names it.
- **The device's local address:** not wanted; the connection's trial of
  23 Dec didn't call for it (the plan's table).

**Both: pages that update themselves.** Apple's guideline 2.5.2 bars
downloaded code that adds or changes features; its developer agreement
leaves room for interpreted code such as JavaScript, provided the app's
primary purpose stays what was reviewed, which is how CodePush-style
updates pass. Proposed: keep the updates and say so plainly in the review
notes (the page is HTML and JavaScript in the system's web view; new
versions come from the project's GitHub releases, signed and checked,
and never change what the app is for). The converter, downloaded once,
the same. The fallback if Apple objects: a store channel that runs only
the page it shipped with.

## Store materials (a Claude session can draft these)

- **The listing:** Apple's name, subtitle (30 characters), promotional
  text, description and keywords (100); Play's title (30), short
  description (80) and full description. Category Music (Apple), Music &
  Audio (Play).
- **Screenshots:** the iPhone and the iPad at the sizes Apple asks (the
  largest iPhone and the 13-inch iPad; Xcode's Simulator makes them
  exactly, friends' devices only if theirs match); Android phones (and
  tablets, if wanted); Play's 512 px icon and 1024 × 500 feature graphic.
- **A demo library** of kr37's own or freely licensed recordings and
  artwork (not Tharpa's), for the screenshots and for review: a join code
  to it on the droplet, and an offering of it.
- **Review notes** (Apple's App Review Information, Play's App access):
  what it's for (pujas and retreats at Buddhist centres, and people's own
  listening); what's native (its own player, the lock screen, playing in
  the background, the Files app, importing a folder), so it doesn't read
  as a website in a wrapper; Google Drive optional, and nothing needs an
  account of ours; the demo's join code and offering; offerings are a
  person's own files shared from their own Drive, with the note asking
  takers to buy recordings that are for sale; the page updates (above).
- **Privacy answers** (Apple's App Privacy, Play's Data safety), roughly:
  no tracking, advertising or analytics. Send feedback: an email address
  if given, the message, the chosen logs, for support. A shared library on
  37player.com: its recordings, playlists, device names and logs, for the
  app's working. Google Drive: between the device and the person's own
  Drive, never ours. Removal on request (Send feedback, support@).
- **Ratings:** Apple's age questions; Play's content rating (IARC) and
  target audience (not for children).

## Submitting, and after

- **Apple:** once the features are in. Reviews have run slower around
  23–27 December in past years.
- **Play:** production after day 14 of the closed test.
- **After approval:** store badges on the home page; the Install guide's
  store links turned on; a quiet note in those devices' browsers that
  there's an app, with how to move a library; docs/notes/desktop-app.md's
  iOS and Android lines say how each is distributed.

## Open

- Automatic restore: removed now, with the browser's try-it-out mode, or
  kept.
- The PIN: "Forgot PIN?" to Help, or something more.
- The page updates in store builds: kept and disclosed (proposed), or a
  store channel with the shipped page only.
- Who the Android testers are.
