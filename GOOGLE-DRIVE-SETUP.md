# Setting up Google Drive for shared libraries

A shared library can live in a folder of a Google Drive instead of on the
droplet (Settings → Shared library → **Use Google Drive…**). For that,
37 Player needs to be registered with Google once, and the droplet's
`token.php` needs the registration's secret. About 20 minutes, done once
for everyone: Centers and individuals all sign in through the same
registration.

Google's console changes its layout from time to time; the names below are
as of October 2026.

## 1. A Google Cloud project

1. Go to <https://console.cloud.google.com/> and sign in (any Google
   account; the Center's or your own).
2. Create a project, for example **37 Player**.
3. **APIs & Services → Library**: find **Google Drive API** and **Enable** it.

## 2. The consent screen (Google Auth Platform)

1. **Branding:** app name **PujaPlayer** (it was set up as 37 Player;
   the name is changed here), a support email, and under
   *App domain* the home page `https://pujaplayer.com/`. Add
   `pujaplayer.com` as an authorized domain, and keep `37player.com`
   (the site's address until 2.14.005, still served). A privacy policy link is asked
   for when publishing; a short page on the site saying that 37 Player
   keeps libraries in the person's own Drive and nothing on the server is
   enough.
2. **Audience:** *External*.
3. **Data access:** add the scope
   `https://www.googleapis.com/auth/drive.file` ("See, edit, create, and
   delete only the specific Google Drive files you use with this app").
   It's a non-sensitive scope, so Google doesn't need to review the app.
4. **Publish the app** (Audience → *Publish app*, "In production"). While
   it's in *Testing*, only listed test users can sign in, and every
   sign-in stops working after 7 days.

## 3. The OAuth client

**Clients → Create client**, type **Web application**, name **37 Player**:

- **Authorized redirect URIs:**
  - `https://pujaplayer.com/token.php`
  - `https://test.pujaplayer.com/token.php`
  - `https://37player.com/token.php` and
    `https://test.37player.com/token.php`: the site's former names, where
    browsers with a library still sign in, and which the apps use until
    the page's `DRIVE_SIGNIN_HOST` changes

  Exactly these, with no `?` or anything after them.
- *Authorized JavaScript origins* aren't needed (sign-in is a redirect, not
  a popup), but adding `https://pujaplayer.com` does no harm.

Create it, and copy the **Client ID** and **Client secret**.

## 4. The secret on the droplet

`token.php` reads its settings from a file outside the web root:

```
sudo mkdir -p /etc/37player
sudo nano /etc/37player/google-config.php
```

```php
<?php
define('GOOGLE_CLIENT_ID', '1234567890-abc...apps.googleusercontent.com');
define('GOOGLE_CLIENT_SECRET', 'GOCSPX-...');
define('ALLOWED_ORIGINS', ['https://pujaplayer.com', 'https://test.pujaplayer.com',
    // the old addresses, while devices are still moving from them:
    'https://37player.com', 'https://test.37player.com',
    'https://player.37dakinis.net', 'https://playertest.37dakinis.net']);
// Only if token.php can't work out its own address (behind a proxy, say):
// define('TOKEN_URL', 'https://pujaplayer.com/token.php');
```

```
sudo chown root:www-data /etc/37player/google-config.php
sudo chmod 640 /etc/37player/google-config.php
```

`token.php` itself comes with the site (it's in the repository, beside
`sync.php`).

## 5. Check it

- <https://37player.com/token.php?op=status> should say
  `{"configured":true}`.
- In 37 Player: Settings → Shared library → **Use Google Drive…** → sign in
  → **Make a new library on Google Drive**. A folder "37 Player – <name>"
  appears in that Google Drive.

## How it works, and what it costs

- **Sign-in** goes 37 Player → `token.php` → Google → `token.php` → back to
  37 Player, with the result in the address (taken out at once). It's a
  redirect rather than a popup because popups are unreliable in an iPad's
  Home Screen app.
- **`token.php` stores nothing and logs nothing.** It adds the client secret
  to two exchanges with Google: a sign-in's one-time code for a lasting
  refresh token, and a refresh token for an hour's access. The refresh
  token is kept on the device that signed in (in that library's settings),
  never on the droplet.
- **The library's data goes straight between each device and Google Drive.**
  The droplet only helps with sign-in, so if it's down, Drive syncing stops
  once the current hour's access runs out.
- **`drive.file`** means 37 Player sees only the folders and files it made
  itself, nothing else in that Drive.
- **Sign-ins stop working** if the person removes 37 Player's access in their
  Google account, or after six months unused. 37 Player then shows
  **Sign in to Google** in the top bar.
- **If the droplet were compromised,** the secret alone opens nobody's Drive
  (that needs a refresh token, which only the devices hold). Make a new
  secret in the console and put it in the config file; existing sign-ins
  keep working.
- **One Google account per library, for now** (the simple setup). Every
  device that shares a Drive library signs in with the same account: for a
  Center, best one made just for this (`sound@…`), not someone's personal
  account. 37 Player remembers which account a library is in (1.4.124):
  signing in again offers that account first, and a sign-in as another
  account is refused with a message saying which one the library needs.
  Several people's own accounts can't share one library this way (see 6).

## 6. Offerings: an API key and one address

An offering (a playlist or folder given to other people by a link,
docs/notes/google-drive.md, "Offerings") is read by whoever has its link
with nobody signed in. That takes two things beside the sign-in above:

- **An API key** in the same Google Cloud project (APIs & Services →
  Credentials → Create credentials → API key), restricted to the **Google
  Drive API** and, under Website restrictions, to the sites that serve
  PujaPlayer (`https://pujaplayer.com/*`, `https://test.pujaplayer.com/*`,
  and the former `https://37player.com/*`, `https://test.37player.com/*`). It
  is in the page (`OFFERING_KEY`) and is public by design: it can only
  read files already shared "Anyone with the link". Google refuses it from
  the desktop and phone apps' page, so the apps read with a second key of
  their own: Drive API only, no application restriction, kept out of the
  page and the repository, in the GitHub secret `GOOGLE_DRIVE_APPS_KEY`
  (docs/notes/desktop-app.md, "Offerings are read by the shell").
- **The address `/offering`** answered by the app's page. In the site's
  Apache config, inside its `<VirtualHost>` (with `mod_rewrite` on:
  `sudo a2enmod rewrite`):

  ```
  RewriteEngine On
  RewriteRule ^/offering$ /pujaplayer.html [PT,L]
  ```

  (In an `.htaccess` beside the page instead: `RewriteRule ^offering$
  37-player.html [L]`.) Then `sudo apachectl configtest && sudo systemctl
  reload apache2`. What names the offering comes after `#`, which no
  browser sends, so the server's log shows only that `/offering` was
  asked for.
- **Two files that let the phone and tablet apps open an offering's
  link** (2.12.001): `.well-known/apple-app-site-association` (iPhone and
  iPad) and `.well-known/assetlinks.json` (Android), in this repository's
  `.well-known/` folder, to be served at
  `https://pujaplayer.com/.well-known/…` and
  `https://test.pujaplayer.com/.well-known/…` (and at the former
  37player.com names, for apps up to shell 2.14.2), over https with no
  redirect. Apple's file has no extension and must come as
  `application/json`: the folder's `.htaccess` says so where overrides
  are on; otherwise, in the site's `<VirtualHost>`:

  ```
  <Location "/.well-known/apple-app-site-association">
    ForceType application/json
  </Location>
  ```

  To check: `curl -sI https://pujaplayer.com/.well-known/apple-app-site-association`
  answers 200 with `Content-Type: application/json`, and the same for
  `assetlinks.json`. Apple's devices read its file through Apple's own
  servers, which keep a copy for a day or so; an app looks when it is
  installed or updated. Android looks when the app is installed.
  `assetlinks.json` lists the fingerprint of each key that signs the
  Android app: today only the debug key of the Mac the test builds are
  made on (android-run.sh); a release key's fingerprint is added beside
  it when there is one, and Google Play's, from its console. Apple's
  names the app by team and identifier (`XFJ6VH3N2M.com.pujaplayer.app`,
  and `XFJ6VH3N2M.com.player37.app` while a 37 Player app is still
  installed anywhere; assetlinks.json has both packages likewise).
  Without these files nothing breaks: the link opens the website, whose
  card offers "Open in the PujaPlayer app".

## 7. Several people's own accounts: tried, doesn't work

Tested 30 October 2026 with a test page (since removed) and Google's folder
picker: with `drive.file`, each account sees only what 37 Player made while
signed in as that account, plus a folder it picked, never what others put
in it. So a Drive library is one account on every device.
docs/notes/google-drive.md has the details. The Picker API and its API key aren't needed.
