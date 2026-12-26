// Links that open the app (shell 2.12.1; the page's 2.12.001).
//
// An offering's link reaches the app two ways (desktop/PLAN-sharing.md, "The
// apps: the shell reads, and opens links"):
//  - the app's own scheme, player37://offering/g.<the file's ID>, on every
//    system: "Open in the 37 Player app" on a browser's card is a link to it.
//    ("player37": a scheme can't begin with a digit, and it is the app's
//    identifier, com.player37.app.) The installers register it (the
//    bundler reads tauri.conf.json's plugins > deep-link > desktop: the
//    Mac's Info.plist, Windows' registry, Linux's .desktop file); on iOS
//    and Android the plugin's build script writes it into the Info.plist
//    and the manifest.
//  - on iOS and Android, the offering's ordinary link itself,
//    https://pujaplayer.com/offering#g.<…> (and test.pujaplayer.com's, and
//    the same at the site's former names, 37player.com's two), where
//    the site says this app may open it: /.well-known/apple-app-site-association
//    and /.well-known/assetlinks.json there (in the repository under
//    well-known/, for kr37 to deploy).
// The systems hand a link over differently (an Apple Event on the Mac and
// iOS, the command line on Windows and Linux, and through the single-instance
// plugin when the app already runs, an intent on Android); tauri-plugin-deep-link
// gathers them. Here they're only kept, as text, until the page asks
// (p37_links_take), and the page is told when one comes while it runs
// ("p37-link-opened"), as with files opened with the app (lib.rs, Opened).
// What a link means is the page's to say: nothing is fetched or opened here,
// and a link is never logged (an offering's link is the offering).
//
// With the app already open, the link goes to the running app: its window is
// brought forward, and the page shows the offering's card in its turn among
// the dialogs. Nothing playing is touched, and no second window is made.

use tauri::{Emitter, Manager};
use tauri_plugin_deep_link::DeepLinkExt;

#[derive(Default)]
pub struct Links {
    waiting: std::sync::Mutex<Vec<String>>,
    last: std::sync::Mutex<Option<(String, std::time::Instant)>>,
    // The plugin's "current" link as last seen here: it stays the same until
    // another link comes, so it is taken once.
    current_seen: std::sync::Mutex<Option<String>>,
}

// The longest link kept, and the most kept at once: a link is a few dozen
// characters; anything else handed over is some other program's doing.
const LINK_MAX: usize = 2048;
const WAITING_MAX: usize = 20;
// Some systems hand the same link over twice within a moment (the plugin's
// "current" link and its event for it at a start): one is kept.
const TWICE_WITHIN: std::time::Duration = std::time::Duration::from_secs(3);

impl Links {
    // Whether it was kept (false: not one of ours, too long, or the one just taken).
    pub fn keep(&self, url: &str) -> bool {
        if !ours(url) { return false; }
        let now = std::time::Instant::now();
        let mut last = self.last.lock().unwrap();
        if let Some((u, t)) = last.as_ref() { if u == url && now.duration_since(*t) < TWICE_WITHIN { return false; } }
        *last = Some((url.to_string(), now));
        let mut w = self.waiting.lock().unwrap();
        if w.len() >= WAITING_MAX { w.remove(0); }
        w.push(url.to_string());
        true
    }
    pub fn take(&self) -> Vec<String> { std::mem::take(&mut *self.waiting.lock().unwrap()) }
}

// The site's addresses: pujaplayer.com's from shell 2.14.3, and 37player.com's,
// which it had before and which links already given out still carry.
const SITES: [&str; 4] = ["https://pujaplayer.com/", "https://test.pujaplayer.com/", "https://37player.com/", "https://test.37player.com/"];
// The app's own scheme, or an https address of the site's (iOS and Android
// hand over only what the site's files and the app's own list allow; this is
// a second look, since a command line can carry anything).
fn ours(url: &str) -> bool {
    if url.len() > LINK_MAX || url.chars().any(|c| c.is_control()) { return false; }
    let lower = url.to_ascii_lowercase();
    lower.starts_with("player37:") || SITES.iter().any(|h| lower.starts_with(h))
}

fn came(app: &tauri::AppHandle, urls: Vec<String>) {
    let Some(links) = app.try_state::<Links>() else { return };
    let mut any = false;
    for u in urls { any |= links.keep(&u); }
    if !any { return; }
    let _ = app.emit("p37-link-opened", ());
    #[cfg(desktop)]
    if let Some(w) = app.get_webview_window("main") { let _ = w.unminimize(); let _ = w.show(); let _ = w.set_focus(); }
}

// In setup: links from now on, and the one the app was started by.
pub fn start(app: &tauri::AppHandle) {
    let handle = app.clone();
    app.deep_link().on_open_url(move |event| {
        let urls: Vec<String> = event.urls().into_iter().map(|u| u.to_string()).collect();
        // (the plugin's "current" is this one now: not to be taken again from there)
        if let Some(links) = handle.try_state::<Links>() { *links.current_seen.lock().unwrap() = Some(urls.join("\n")); }
        came(&handle, urls);
    });
    current(app);
}
// The link the app was started by, as the plugin has it. Looked at in setup
// and again whenever the page asks: on Android it is known only once the
// activity's web view is there, and on iOS a link that starts the app can
// come before anything here listens (kr37's iPad, 21 Dec 2026: started by a
// link, nothing reached the page).
fn current(app: &tauri::AppHandle) {
    let Ok(Some(urls)) = app.deep_link().get_current() else { return };
    let urls: Vec<String> = urls.into_iter().map(|u| u.to_string()).collect();
    let Some(links) = app.try_state::<Links>() else { return };
    {
        let mut seen = links.current_seen.lock().unwrap();
        let all = urls.join("\n");
        if seen.as_deref() == Some(all.as_str()) { return; }
        *seen = Some(all);
    }
    came(app, urls);
}

#[tauri::command]
pub fn p37_links_take(app: tauri::AppHandle, links: tauri::State<'_, Links>) -> Vec<String> {
    current(&app);
    links.take()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_the_apps_own_links_are_kept_and_one_of_a_pair() {
        let l = Links::default();
        assert!(l.keep("player37://offering/g.1AbC_def-123"));
        assert!(!l.keep("player37://offering/g.1AbC_def-123"), "the same link a moment later is the same hand-over");
        assert!(l.keep("https://37player.com/offering#g.1AbC_def-123"));
        assert!(l.keep("https://test.37player.com/offering#g.1AbC_def-123"));
        assert!(l.keep("PLAYER37://offering/g.2"));
        assert!(l.keep("https://pujaplayer.com/offering#g.3"), "the site's address from shell 2.14.3");
        assert!(l.keep("https://test.pujaplayer.com/offering#g.3"));
        for no in ["https://example.com/offering#g.1", "http://37player.com/offering#g.1", "https://37player.com.example.com/x", "http://pujaplayer.com/offering#g.1", "https://pujaplayer.com.example.com/x", "https://www.pujaplayer.com/offering#g.1", "file:///etc/passwd", "/home/someone/Talk.mp3", "--flag", "player37://x\n"] {
            assert!(!l.keep(no), "{no}");
        }
        assert!(!l.keep(&format!("player37://offering/{}", "a".repeat(LINK_MAX))));
        assert_eq!(l.take(), vec!["player37://offering/g.1AbC_def-123", "https://37player.com/offering#g.1AbC_def-123", "https://test.37player.com/offering#g.1AbC_def-123", "PLAYER37://offering/g.2", "https://pujaplayer.com/offering#g.3", "https://test.pujaplayer.com/offering#g.3"]);
        assert!(l.take().is_empty(), "taken once");
    }
    #[test]
    fn no_more_than_a_few_wait() {
        let l = Links::default();
        for i in 0..(WAITING_MAX + 5) { assert!(l.keep(&format!("player37://offering/g.{i}xxxx"))); }
        let got = l.take();
        assert_eq!(got.len(), WAITING_MAX);
        assert_eq!(got.last().unwrap(), &format!("player37://offering/g.{}xxxx", WAITING_MAX + 4));
    }
}
