// The desktop app's shell. 37 Player itself is the page (37-player.html,
// copied into dist/ by copy-app.mjs); this only holds the window.
//  - One instance: a second launch brings the open window forward instead
//    of opening another copy on the same library (two copies share one
//    WebView2 data folder, which broke the spike's open window).
//  - Closing asks first: closing the window, or quitting (Cmd-Q on a Mac),
//    is held back and the page is told ("p37-close-requested"); the page
//    asks if something would stop, then calls p37_quit (see the page's
//    "The desktop app" section). A page that doesn't answer gets the
//    system's "isn't responding" dialog instead (closing.rs, shell 2.7.1).
//  - On a Mac, the app menu's Quit (Cmd-Q) is our own item, so it asks the
//    page the same way (a test build's Cmd-Q quit without asking); Edit
//    gives the page copy and paste, Window minimise and close.
//  - The window fits the screen: it opens at 1300×900 at most, but no bigger
//    than the screen's free area (fit_window).
//  - Files (files.rs, for bridge 2): the folders the page's library store
//    may reach, the commands it uses there, and p37lib:// to play from them.
//  - The page updates itself (pages.rs, desktop/PAGE-UPDATES.md): newer
//    signed pages from GitHub, used from the next start or at Update now.
//  - The device's own settings (device.rs): device.json, so a wiped webview
//    (CCleaner) loses nothing a person would miss.
//  - What the page can't see for itself (watch.rs): the window not
//    answering for over 2 s, and how the session before ended.
//  - Audio files opened with 37 Player (shell 2.6.0): listed for them
//    (tauri.macos.conf.json), handed over by macOS as an Apple Event
//    (RunEvent::Opened) or on the command line (Windows, Linux, and the
//    single-instance hand-over), and kept for the page (p37_opened_take).
//  - Nothing that waits for a disk runs on the main thread or holds Tauri's
//    shared pool (shell 2.6.1; desktop/AUDIT-boundaries.md, fixes D and E):
//    see `blocking` below.
// iOS (shell 2.10.3): what's switched off there
// (the watch, the dialogs, Linux's file server) is left unused, not removed.
#![cfg_attr(mobile, allow(dead_code))]
mod closing;
mod device;
mod files;
mod oauth;
mod links;
mod offering;
mod pages;
mod updates;
mod fileserver;
mod ios_native;
mod mp3gain;
mod watch;
mod renamed;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Emitter, Manager, RunEvent, WindowEvent};

struct Quitting(AtomicBool);

// A command's work that may wait for a disk, on a thread of its own (shell
// 2.6.1; desktop/AUDIT-boundaries.md, 1.2 and 1.3). Two places it mustn't be:
//  - The main thread, which draws the window and takes in every message
//    from the page: a command not marked async runs there, so a slow disk
//    (busy with a big copy, an external drive waking up, a network share)
//    froze the window for as long (fix D).
//  - Tauri's shared pool, where async commands run: as many threads as the
//    computer has cores (4 on the Mac mini). A few slow commands there (a
//    2 GB copy, reads from a sleeping drive, an open folder chooser, which
//    holds its thread until it closes) and every other command waited
//    behind them, saves and the device's settings included (fix E).
// Tauri's pool for blocking work grows as needed (up to 512 threads), so one
// slow call never holds up another. The answers are the same as before.
pub(crate) async fn blocking<T: Send + 'static>(work: impl FnOnce() -> Result<T, String> + Send + 'static) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(work).await.map_err(|e| e.to_string())?
}

// Files opened with 37 Player that the page hasn't taken yet: what it reads
// each one through (a root of its own, files::Roots::open_file), its name,
// size and time. `early` holds paths that came before the roots were loaded
// (macOS can send its Apple Event as the app starts).
#[derive(serde::Serialize, Clone)]
struct OpenedFile { root: String, path: String, size: u64, modified: f64 }
#[derive(Default)]
struct Opened { waiting: std::sync::Mutex<Vec<OpenedFile>>, early: std::sync::Mutex<Vec<std::path::PathBuf>> }

// The paths handed over: each file gets its root and waits for the page,
// which is told ("p37-files-opened"); folders and anything gone are passed by.
// Looking a file up (its real path, its size) waits for its disk, so that
// happens on a short-lived thread of its own, not the main thread, where the
// Apple Event and the hand-over arrive (shell 2.6.1; the audit's fix D: a
// file on a network share that had gone quiet froze the window). Paths that
// come before the roots are loaded are put aside here, on the main thread,
// as setup is, so none can slip between the two.
// (Only macOS sends files this way, so elsewhere nothing calls it.)
#[cfg_attr(not(any(target_os = "macos", target_os = "ios")), allow(dead_code))]
fn take_opened(app: &tauri::AppHandle, paths: Vec<std::path::PathBuf>) {
    if paths.is_empty() { return; }
    if app.try_state::<files::Roots>().is_none() { app.state::<Opened>().early.lock().unwrap().extend(paths); return; }
    take_opened_soon(app, move || paths);
}
// `paths` is worked out on that thread too (a command line's paths are
// looked at to see which are files).
fn take_opened_soon(app: &tauri::AppHandle, paths: impl FnOnce() -> Vec<std::path::PathBuf> + Send + 'static) {
    let app = app.clone();
    std::thread::spawn(move || take_opened_now(&app, paths()));
}
fn take_opened_now(app: &tauri::AppHandle, paths: Vec<std::path::PathBuf>) {
    if paths.is_empty() { return; }
    let opened = app.state::<Opened>();
    let Some(roots) = app.try_state::<files::Roots>() else { opened.early.lock().unwrap().extend(paths); return };
    let mut got = Vec::new();
    for p in paths {
        let Some((root, path)) = roots.open_file(&p) else { continue };
        let md = std::fs::metadata(&p).ok();
        let modified = md.as_ref().and_then(|m| m.modified().ok()).and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d| d.as_millis() as f64).unwrap_or(0.0);
        got.push(OpenedFile { root, path, size: md.map(|m| m.len()).unwrap_or(0), modified });
    }
    if got.is_empty() { return; }
    opened.waiting.lock().unwrap().extend(got);
    let _ = app.emit("p37-files-opened", ());
    #[cfg(desktop)]
    if let Some(w) = app.get_webview_window("main") { let _ = w.unminimize(); let _ = w.show(); let _ = w.set_focus(); }
}

// Files on a command line: everything after the program that is a file
// (Windows' Open with and Linux's file managers give the path; options,
// which start with "-", and anything else are passed by).
fn files_in_args<I: IntoIterator<Item = String>>(args: I) -> Vec<std::path::PathBuf> {
    args.into_iter().skip(1).filter(|a| !a.starts_with('-')).map(std::path::PathBuf::from).filter(|p| p.is_file()).collect()
}

#[tauri::command]
fn p37_opened_take(opened: tauri::State<'_, Opened>) -> Vec<OpenedFile> {
    std::mem::take(&mut *opened.waiting.lock().unwrap())
}

// What this shell can do for the page (see the page's DESKTOP_BRIDGE_NEEDED).
// Raise it when the page may start relying on something new here:
// 1 = closing asks first (p37-close-requested, p37_quit).
// 2 = the page keeps its libraries in folders through the fs_* commands
//     (fs_write appending with "p37-append"), plays them from p37lib://, and
//     keeps the device's settings in device.json (p37_device_get/put). The
//     page reads it as window.__p37Bridge, set before it runs (below), to
//     choose its storage (2.0.000).
//     Bridge 2 is everything the shell has as of 2.2.000 (Google sign-in,
//     folders renamed, shown and put back, Use in place's commands). The
//     version's middle number is the bridge (kr37, 7 Nov 2026): a new
//     command the page relies on after that makes bridge 3, version 2.3.000.
const BRIDGE: u32 = 2;

// Whether this app can replace itself (shell 2.7.12): not when installed
// from a .deb or .rpm, which the system's package manager owns and the
// updater can't replace (only an AppImage could). Before, the T470 logged
// "None of the fallback platforms linux-x86_64-deb" at every check
// (report 2026-11-26-193244); there the page says nothing and kr37 installs
// the next build by hand.
// Never on iOS.
fn can_update_itself() -> bool { !cfg!(mobile) && (!cfg!(target_os = "linux") || std::env::var_os("APPIMAGE").is_some()) }
#[derive(serde::Serialize)]
struct ShellInfo { version: String, bridge: u32, pages: bool, device: bool, updates: bool, zoom: bool, trash: bool, trash_files: bool, files_choose: bool, watch: bool, append_range: bool, typed_path: bool, opened: bool, slow_route: bool, close_seen: bool, silence: bool, append_at: bool, page_progress: bool, update_progress: bool, mp3_gain: bool, native_audio: bool, system: Option<String>, files_http: Option<String>, bytes_http: Option<String>, save_out: bool, busy: bool, offering: bool, links: bool, disk_free: bool, local_network: bool, app_name: &'static str, zoom_min: f64, carried: Option<String> }

// The shell's version is the page's version as of the shell's own last
// change (tauri.conf.json "version"), like sync.php's.
#[tauri::command]
fn p37_shell_info(app: tauri::AppHandle) -> ShellInfo {
    // updates: it can update itself (updates.rs, shell 2.2.3).
    // zoom: it sizes the page itself (p37_zoom, shell 2.4.0); not on Android, where wry's zoom does nothing (2.11.2).
    ShellInfo { version: app.package_info().version.to_string(), bridge: BRIDGE, pages: app.state::<Arc<pages::Pages>>().enabled(), device: true, updates: can_update_itself(), zoom: !cfg!(target_os = "android"),
        // trash: a library's folder can go to the Trash (fs_root_trash, shell 2.5.2).
        trash: true,
        // trash_files: a file or emptied folder in a folder used in place to the Trash (fs_trash, shell 2.10.0).
        trash_files: !cfg!(mobile), // (no Trash on a phone or tablet)
        // files_choose: Choose files… in the app's own file dialog, by path (fs_files_choose, shell 2.11.0).
        files_choose: !cfg!(mobile),
        // watch: p37_watch, the window not answering and the last session's end (watch.rs, shell 2.5.3).
        // Not on iOS: an app there is suspended off screen, not stuck, and isn't quit.
        watch: !cfg!(mobile),
        // append_range: fs_append_range, a stretch of one file put on the end of another on disk (shell 2.5.3).
        append_range: true,
        // typed_path: a recording's address may end in "/.p37type.<ext>", taken off before the file is found (files::strip_type_suffix, shell 2.5.6).
        typed_path: true,
        // opened: files opened with 37 Player wait for p37_opened_take, with "p37-files-opened" when more come (shell 2.6.0).
        opened: true,
        // slow_route: fs_write takes its bytes by Tauri's slower route too, and says "slow" when they came that way (files::body_bytes, shell 2.7.0).
        slow_route: true,
        // close_seen: the page answers each close at once (p37_close_seen), and one that doesn't gets "isn't responding" (closing.rs, shell 2.7.1).
        close_seen: true,
        // silence: silent WAVs made to length at p37lib://localhost/_silence/<ms> (Linux: the file server's /_silence/<ms>) (files::silence_wav, shell 2.7.4).
        silence: true,
        // append_at: appends refused when the file isn't the size they say ("p37-at", fs_append_range's at), and fs_tidy_leftovers (files::append_at, shell 2.7.5).
        append_at: true,
        // page_progress: a downloaded page's start is given up after a minute with no progress (p37_page_progress) or ten in all, not a minute from its start (pages.rs, shell 2.7.6); both on screen only since shell 2.9.2.
        page_progress: true,
        // update_progress: the shell's update download tells its progress ("p37-shell-update-progress"), can be cancelled (p37_shell_update_cancel) and gives up when it stalls (updates.rs, shell 2.7.7).
        update_progress: true,
        // mp3_gain: an MP3's frames turned up or down as it's served, at its address with "/.p37gain.<n>.mp3" on the end, when fs_mp3_turnable says so (mp3gain.rs, shell 2.8.0).
        mp3_gain: true,
        // native_audio: the iOS and Android apps' own player, which plays everything there (p37_native_play, p37_native_update, p37_native_cmd; ios_native.rs).
        native_audio: cfg!(mobile),
        // system: the system's name and version ("macOS 12.7.6"), only on a Mac, where the web view's user agent stays "10_15_7" through every macOS update though an update can change what WebKit plays: the page tries again what this device can play when it changes (shell 2.7.8).
        system: system_version(),
        // files_http: where recordings are also served, on Linux (fileserver.rs, shell 2.5.0).
        files_http: if cfg!(target_os = "linux") { app.try_state::<fileserver::FileServer>().map(|f| f.base.clone()) } else { None },
        // bytes_http: on Android, where the page's file reads (GET) and writes (PUT) go instead of fs_read and fs_write (fileserver.rs).
        bytes_http: if cfg!(target_os = "android") { app.try_state::<fileserver::FileServer>().map(|f| f.base.clone()) } else { None },
        // save_out: on Android, a file the page made is saved by Android's Save to… screen (p37_save_out), not downloaded: the web view takes no downloads.
        save_out: cfg!(target_os = "android"),
        // busy: on Android, the page says what it's busy with (p37_busy), and the app keeps going off screen with a notification.
        busy: cfg!(target_os = "android"),
        // offering: an offering's files read from Google Drive with the apps' own key (p37_offering_read, offering.rs, shell 2.12.0); false in a build made without the key.
        offering: offering::key().is_some(),
        // links: links that open the app wait for p37_links_take, with "p37-link-opened" when one comes (shell 2.12.1).
        links: true,
        // disk_free: the room left on the drive that holds a library's folder, or the libraries' place (fs_disk_free, shell 2.13.0).
        disk_free: true,
        // local_network: whether the app may reach other devices on the Wi-Fi, and the system's question when it hasn't been asked (p37_local_network, shell 2.13.0); only Android 17 on has one.
        local_network: true,
        // app_name: what this app is called on the device, for the page's sentences that name the app itself ("drag PujaPlayer into Applications"); shells up to 2.13.2 were "37 Player" and say nothing (renamed.rs, shell 2.14.0).
        app_name: renamed::NAME,
        // zoom_min: the smallest size p37_zoom goes to (shell 2.14.2; 1 in the shells before, which don't say).
        zoom_min: ZOOM_MIN,
        // carried: at this start, what was brought from 37 Player's data folder, or why it couldn't be, for the page's log (renamed.rs, shell 2.14.0).
        carried: renamed::CARRIED.get().cloned().flatten() }
}

// The Mac's version, from the kernel (kern.osproductversion, macOS 10.13.4
// on): no disk, no process. Elsewhere None: WebView2 and WebKitGTK name
// their own versions in the user agent.
#[cfg(target_os = "macos")]
fn system_version() -> Option<String> {
    unsafe extern "C" {
        fn sysctlbyname(name: *const std::ffi::c_char, oldp: *mut std::ffi::c_void, oldlenp: *mut usize, newp: *mut std::ffi::c_void, newlen: usize) -> std::ffi::c_int;
    }
    let mut buf = [0u8; 64];
    let mut len = buf.len();
    // SAFETY: buf is writable for len bytes; the name is a NUL-terminated C string; nothing is set.
    let r = unsafe { sysctlbyname(c"kern.osproductversion".as_ptr(), buf.as_mut_ptr().cast(), &mut len, std::ptr::null_mut(), 0) };
    if r != 0 { return None; }
    system_name(&buf[..len.min(buf.len())])
}
#[cfg(not(target_os = "macos"))]
fn system_version() -> Option<String> { None }
#[cfg_attr(not(any(target_os = "macos", test)), allow(dead_code))]
fn system_name(raw: &[u8]) -> Option<String> {
    let v = std::str::from_utf8(raw).ok()?.trim_end_matches('\0').trim();
    if v.is_empty() || !v.chars().all(|c| c.is_ascii_digit() || c == '.') { return None; }
    Some(format!("macOS {v}"))
}

// The display's Size, by the webview's own zoom (as Ctrl-plus in a browser)
// rather than the page magnifying itself with a CSS transform: WebKitGTK
// drew transformed text blurred (kr37's T470, 13 Nov 2026), and this
// way Settings, Help and dialogs follow the size too. Kept between ZOOM_MIN
// and 2: between 1 and 2 to shell 2.14.1; the page's smallest size is 0.85
// from 2.14.003 (kr37, 25 Dec 2026), and the shell says how small it goes
// (`zoom_min`), so the page needn't shrink itself.
pub const ZOOM_MIN: f64 = 0.5;
pub fn zoom_within(scale: f64) -> f64 { if scale.is_finite() { scale.clamp(ZOOM_MIN, 2.0) } else { 1.0 } }
#[tauri::command]
fn p37_zoom(window: tauri::WebviewWindow, scale: f64) -> Result<(), String> {
    window.set_zoom(zoom_within(scale)).map_err(|e| e.to_string())
}

// The device's own settings (device.rs): read back, and kept. Off the main
// thread (shell 2.6.1): p37_device_put is the most frequent command that
// writes, about a second after each playback log line. Each put takes its
// turn as it comes in, so one held up by a slow disk can't land after a
// newer one (device::Device::ticket).
#[tauri::command]
async fn p37_device_get(device: tauri::State<'_, Arc<device::Device>>) -> Result<serde_json::Map<String, serde_json::Value>, String> {
    let d = device.inner().clone();
    blocking(move || Ok(d.read())).await
}
#[tauri::command]
async fn p37_device_put(device: tauri::State<'_, Arc<device::Device>>, values: serde_json::Map<String, serde_json::Value>) -> Result<(), String> {
    let d = device.inner().clone();
    let turn = d.ticket();
    blocking(move || d.write_as(turn, &values)).await
}

// Page updates: where they come from. The public key is Gen's (`tauri signer
// generate`; the private one is in GitHub's secrets); "none" turns them off.
// Test builds follow dev (page-test), others main (page-latest).
const PAGE_KEY: &str = include_str!("../page-key.pub");
// An iOS build takes it as TAURI_P37_PAGE_CHANNEL (shell 2.10.3): Tauri's
// build inside Xcode passes on only TAURI_… settings (desktop/ios-run.sh).
const PAGE_CHANNEL: &str = match option_env!("P37_PAGE_CHANNEL") { Some(c) => c, None => match option_env!("TAURI_P37_PAGE_CHANNEL") { Some(c) => c, None => "latest" } };

// p37_page_info, p37_page_ok and p37_page_switch read and check kept pages
// (megabytes each, and their signatures) or write the pages' state: off the
// main thread (shell 2.6.1, the audit's fix D).
#[tauri::command]
async fn p37_page_info(pages: tauri::State<'_, Arc<pages::Pages>>) -> Result<pages::Info, String> {
    let p = pages.inner().clone();
    blocking(move || Ok(p.info())).await
}

#[tauri::command]
async fn p37_page_check(pages: tauri::State<'_, Arc<pages::Pages>>) -> Result<pages::Check, String> {
    let p = pages.inner().clone();
    tauri::async_runtime::spawn_blocking(move || p.check(&pages::http_get)).await.map_err(|e| e.to_string())
}

// The page started (its library loaded): it's a good one.
#[tauri::command]
async fn p37_page_ok(pages: tauri::State<'_, Arc<pages::Pages>>, version: String) -> Result<(), String> {
    let p = pages.inner().clone();
    blocking(move || { if p.running() == version { p.confirm(); } Ok(()) }).await
}

// Update now: the newest page is chosen, and the page reloads into it.
#[tauri::command]
async fn p37_page_switch(app: tauri::AppHandle, pages: tauri::State<'_, Arc<pages::Pages>>) -> Result<String, String> {
    let p = pages.inner().clone();
    blocking(move || {
        let v = p.choose();
        watch_page(&app, p, v.clone());
        Ok(v)
    }).await
}

// A downloaded page has to say it started: given a minute on screen with no
// progress at all, or ten minutes on screen in all (pages::StartClock, shell
// 2.7.6 and 2.9.2), it's put aside and the window reloads into the one before
// it. Looked at every 5 s; the time the window is hidden or minimized isn't
// counted (a page the system holds back there can say nothing), nor the
// computer asleep, and the clocks go on from where they were when it's
// shown again. The watch ends once the page has said it started, or another
// runs.
fn watch_page(app: &tauri::AppHandle, pages: Arc<pages::Pages>, version: String) {
    if !pages.running_is_downloaded() { return; }
    let app = app.clone();
    let mut clock = pages::StartClock::new(pages::now_ms(), pages.progress_at());
    // Whether the window is on screen, as last seen from the main thread.
    let on_screen = Arc::new(AtomicBool::new(true));
    std::thread::spawn(move || loop {
        look_on_screen(&app, &on_screen);
        std::thread::sleep(std::time::Duration::from_secs(5));
        if pages.running() != version || !pages.is_unconfirmed(&version) { return; }
        if clock.look(pages::now_ms(), on_screen.load(Ordering::SeqCst), pages.progress_at()) {
            if pages.give_up_on(&version) {
                if let Some(w) = app.get_webview_window("main") { let _ = w.eval("location.reload()"); }
            }
            return;
        }
    });
}

// Asks the main thread whether the window is on screen, and keeps the answer
// in `into` (shell 2.9.2). Asked there, not waited for: Tauri's window
// getters, called from another thread, wait on the main thread, and AppKit's
// windows are read only there. A main thread held up leaves the last answer.
// iOS and Android (shell 2.10.3): whether the app is in front (APP_IN_FRONT), not the
// window's state: with the screen locked the app's own player keeps the
// shell running while WebKit holds the page back, and the window still says
// it's visible.
fn look_on_screen(app: &tauri::AppHandle, into: &Arc<AtomicBool>) {
    #[cfg(mobile)]
    { let _ = app; into.store(APP_IN_FRONT.load(Ordering::SeqCst), Ordering::SeqCst); }
    #[cfg(desktop)]
    look_on_screen_here(app, into);
}
// The app in front on iOS: false at WindowEvent::Suspended (the app no longer
// active: the screen locked, another app, the app switcher), true again at
// Resumed (back in front). A pull-down that comes back without leaving the app
// leaves it false until the next time it's in front: the start watch then
// waits, rather than giving up on a page.
#[cfg(mobile)]
static APP_IN_FRONT: AtomicBool = AtomicBool::new(true);
#[cfg(desktop)]
fn look_on_screen_here(app: &tauri::AppHandle, into: &Arc<AtomicBool>) {
    let (app2, into) = (app.clone(), into.clone());
    let _ = app.run_on_main_thread(move || {
        if let Some(w) = app2.get_webview_window("main") { into.store(window_on_screen(&w), Ordering::SeqCst); }
    });
}

// Whether the window is on screen (shell 2.9.2), the shell's side of the
// page's `document.hidden`. On a Mac, AppKit's occlusion state, which is what
// WebKit goes by when it holds a page back: not minimized, the app not
// hidden (Cmd-H), not wholly covered by other windows or on another Space,
// the display awake. Elsewhere, not minimized and not hidden. On the main
// thread.
fn window_on_screen(w: &tauri::WebviewWindow) -> bool {
    #[cfg(target_os = "macos")]
    if let Ok(ns) = w.ns_window() {
        // SAFETY: the window's own NSWindow, which Tauri keeps alive while `w`
        // is; read on the main thread (look_on_screen), as AppKit requires.
        if let Some(ns) = unsafe { (ns as *const objc2_app_kit::NSWindow).as_ref() } {
            return ns.occlusionState().contains(objc2_app_kit::NSWindowOcclusionState::Visible);
        }
    }
    !w.is_minimized().unwrap_or(false) && w.is_visible().unwrap_or(true)
}

// The page's start is getting on (shell 2.7.6): at each step until its
// library has loaded. No disk: on the main thread.
#[tauri::command]
fn p37_page_progress(pages: tauri::State<'_, Arc<pages::Pages>>) { pages.note_progress(); }

// Once a day (a minute after starting, then hourly to see if a day has
// passed), quietly: a newer page is downloaded and the page told.
fn check_pages_daily(app: &tauri::AppHandle, pages: Arc<pages::Pages>) {
    if !pages.enabled() { return; }
    let app = app.clone();
    std::thread::spawn(move || loop {
        std::thread::sleep(std::time::Duration::from_secs(60));
        if pages.due() {
            if let pages::Check::Ready { version } = pages.check(&pages::http_get) {
                let _ = app.emit("p37-page-ready", version);
            }
        }
        std::thread::sleep(std::time::Duration::from_secs(3600 - 60));
    });
}

#[tauri::command]
fn p37_quit(app: tauri::AppHandle) { quit_now(&app); }
fn quit_now(app: &tauri::AppHandle) {
    app.state::<Quitting>().0.store(true, Ordering::SeqCst);
    if let Some(w) = watch::get() { w.closing(); }
    app.exit(0);
}

// The page answers a close at once, before its own question (closing.rs);
// at its start it says so, with the words for "isn't responding" in its
// language. No disk: on the main thread.
#[tauri::command]
fn p37_close_seen(closing: tauri::State<'_, Arc<closing::Closing>>, texts: Option<closing::Texts>) { closing.seen(texts); }

// Where the window goes on a screen whose free area (less the menu bar and
// Dock, or the taskbar) is `area` (x, y, width, height): its outer size
// `outer` (with the frame, `frame` of it) shrunk to fit inside the area less
// `margin` on each side, centred there. None when it fits as it is.
// Returns the inner size to set (what set_size takes) and the position.
// (6 Nov 2026: on the Mac mini's screen the 900-high window hung below the
// bottom, and the Library's player at the bottom of the page with it.)
fn fit_window(outer: (u32, u32), frame: (u32, u32), area: (i32, i32, u32, u32), margin: u32) -> Option<((u32, u32), (i32, i32))> {
    let (aw, ah) = (area.2.saturating_sub(2 * margin), area.3.saturating_sub(2 * margin));
    if outer.0 <= aw && outer.1 <= ah { return None; }
    let (w, h) = (outer.0.min(aw).max(frame.0 + 200), outer.1.min(ah).max(frame.1 + 200));
    let x = area.0 + (area.2.saturating_sub(w) / 2) as i32;
    let y = area.1 + (area.3.saturating_sub(h) / 2) as i32;
    Some(((w - frame.0, h - frame.1), (x, y)))
}

#[cfg(desktop)]
fn fit_to_screen(w: &tauri::WebviewWindow) {
    let monitor = match w.current_monitor() {
        Ok(Some(m)) => m,
        _ => match w.primary_monitor() { Ok(Some(m)) => m, _ => return },
    };
    let (Ok(outer), Ok(inner)) = (w.outer_size(), w.inner_size()) else { return };
    let a = monitor.work_area();
    let margin = (12.0 * monitor.scale_factor()).round() as u32;
    let frame = (outer.width.saturating_sub(inner.width), outer.height.saturating_sub(inner.height));
    if let Some(((iw, ih), (x, y))) = fit_window((outer.width, outer.height), frame,
            (a.position.x, a.position.y, a.size.width, a.size.height), margin) {
        let _ = w.set_size(tauri::PhysicalSize::new(iw, ih));
        let _ = w.set_position(tauri::PhysicalPosition::new(x, y));
    }
}

// A close, the app menu's Quit or the system's quit: the page is asked, or,
// when it hasn't answered the ask before for NO_ANSWER_MS, the system's
// dialog offers to quit anyway (closing.rs). `system`: the system asked (a
// log-out or restart), which waits on the app; the dialog then comes by
// itself after SYSTEM_MS without an answer.
fn ask_page(app: &tauri::AppHandle, system: bool) {
    let closing = app.state::<Arc<closing::Closing>>().inner().clone();
    if closing.request(watch::now_ms()) == closing::Next::Offer { offer_quit(app); return; }
    // The page silent for a minute or more (watch.rs, shell 2.7.3): offered at once, not after 5 s more.
    if closing.page_answers() && watch::get().map(|w| w.page_is_silent()).unwrap_or(false) { offer_quit(app); return; }
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.emit("p37-close-requested", ());
    }
    if system {
        let (app, since) = (app.clone(), closing.asked_at());
        std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_millis(closing::SYSTEM_MS));
            if let Some(at) = since { if closing.unanswered_since(at) { offer_quit(&app); } }
        });
    }
}

// The page's process ended (the Mac: WebKit's page process crashed, or macOS
// ended it for memory; shell 2.7.2, the audit's fix 8, J). Kept for the
// page's log (watch.rs), then the window reloads, as Tauri did by itself;
// but after a third within two minutes it stops, so a page that dies at
// every start doesn't reload in a loop, and the system's dialog asks:
// Reload / Quit. Windows' WebView2 says it with ProcessFailed (shell 2.7.13,
// windows_page_watch below), WebKitGTK with web-process-terminated (shell
// 2.7.14, linux_page_watch): there the window had gone blank and nothing
// was logged. `reload` reloads the window's page; `can_reload` false (the
// whole WebView2 gone, which a reload can't bring back) goes straight to
// the dialog.
#[cfg(any(target_os = "macos", target_os = "ios", windows, target_os = "linux"))]
fn page_process_ended(app: &tauri::AppHandle, reload: Arc<dyn Fn() + Send + Sync>, can_reload: bool) {
    let now = watch::now_ms();
    let again = match watch::get() {
        Some(w) => { w.page_ended(now); watch::should_reload(&mut w.recent_ends.lock().unwrap(), now) }
        None => true,
    };
    if again && can_reload { reload(); return; }
    // iOS: no dialog plugin there, and an app isn't quit:
    // the third end in two minutes leaves the page as it is.
    #[cfg(mobile)]
    { let _ = app; }
    #[cfg(desktop)]
    {
        use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
        let t = app.state::<Arc<closing::Closing>>().texts();
        let app2 = app.clone();
        app.dialog().message(t.ended_body).title(t.ended_title).kind(MessageDialogKind::Error)
            .buttons(MessageDialogButtons::OkCancelCustom(t.reload, t.quit))
            .show(move |again| {
                if again { if let Some(w) = watch::get() { w.recent_ends.lock().unwrap().clear(); } reload(); }
                else { quit_now(&app2); }
            });
    }
}

// Windows: WebView2's ProcessFailed (shell 2.7.13; the audit's fix 8, J, its
// Windows half). The page's process ending (RENDER_PROCESS_EXITED: a crash,
// or Windows ending it for memory) is handled as on the Mac: logged,
// reloaded, no loop. WebView2 itself ending (BROWSER_PROCESS_EXITED) can't be
// reloaded: logged, and the dialog offers Quit. The rest (the GPU process
// and helpers) WebView2 restarts by itself; a page that hangs is the watch's
// (page_silent).
#[cfg(windows)]
fn windows_page_watch(window: &tauri::WebviewWindow) {
    use webview2_com::Microsoft::Web::WebView2::Win32::*;
    use webview2_com::ProcessFailedEventHandler;
    let (app, ww) = (window.app_handle().clone(), window.clone());
    let _ = window.with_webview(move |pw| unsafe {
        let Ok(core) = pw.controller().CoreWebView2() else { return };
        let mut token: i64 = 0;
        let (app, ww) = (app.clone(), ww.clone());
        let _ = core.add_ProcessFailed(&ProcessFailedEventHandler::create(Box::new(move |_, args| {
            let Some(args) = args else { return Ok(()) };
            let mut kind = COREWEBVIEW2_PROCESS_FAILED_KIND::default();
            args.ProcessFailedKind(&mut kind)?;
            let can_reload = if kind == COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED { true }
                else if kind == COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED { false }
                else { return Ok(()) };
            let (app2, ww2) = (app.clone(), ww.clone());
            // Not from inside WebView2's own event: on the main thread, after it.
            let _ = app.run_on_main_thread(move || {
                let ww3 = ww2.clone();
                page_process_ended(&app2, Arc::new(move || { let _ = ww3.reload(); }), can_reload);
            });
            Ok(())
        })), &mut token);
    });
}

// Linux: WebKitGTK's web-process-terminated (shell 2.7.14; the audit's fix 8,
// J, its last part). On kr37's T470 the page's process aborted inside
// GStreamer (28 Nov 2026, report 2026-11-28-071535-03d566) and the window
// stayed blank, nothing logged, until it was closed: as on the Mac and
// Windows now, it's logged, reloaded, no loop. A termination the app asked
// for itself (TerminatedByApi) isn't one.
#[cfg(target_os = "linux")]
fn linux_page_watch(window: &tauri::WebviewWindow) {
    let (app, ww) = (window.app_handle().clone(), window.clone());
    let _ = window.with_webview(move |pw| {
        use webkit2gtk::{WebViewExt, WebProcessTerminationReason};
        let (app, ww) = (app.clone(), ww.clone());
        pw.inner().connect_web_process_terminated(move |_, reason| {
            if matches!(reason, WebProcessTerminationReason::TerminatedByApi) { return; }
            let (app2, ww2) = (app.clone(), ww.clone());
            // Not from inside WebKit's own signal: on the main loop, after it.
            let _ = app.run_on_main_thread(move || {
                let ww3 = ww2.clone();
                page_process_ended(&app2, Arc::new(move || { let _ = ww3.reload(); }), true);
            });
        });
    });
}

// iOS: nothing; an app there isn't closed or quit by the person.
#[cfg(mobile)]
fn offer_quit(_app: &tauri::AppHandle) {}
#[cfg(desktop)]
fn offer_quit(app: &tauri::AppHandle) {
    use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
    let closing = app.state::<Arc<closing::Closing>>().inner().clone();
    let Some(t) = closing.start_offer() else { return };
    let app2 = app.clone();
    app.dialog().message(t.body).title(t.title).kind(MessageDialogKind::Warning)
        .buttons(MessageDialogButtons::OkCancelCustom(t.quit, t.wait))
        .show(move |quit| { closing.end_offer(); if quit { quit_now(&app2); } });
}

// A Mac's page keeps running while its window can't be seen (shell 2.13.1;
// kr37, 23 Dec 2026: "Yes, let's fix in the shell"). WebKit calls a page
// "Background" once its window is minimized, hidden, wholly covered, on
// another Space or behind a sleeping display, and suspends it about four
// minutes later unless it plays: then it neither syncs nor answers another
// device (desktop/AUDIT-wifi-share.md on dev, F13), until the window is seen
// again. Tauri's `backgroundThrottling: disabled` is WebKit's
// inactiveSchedulingPolicy "none" (macOS 14 and later; an older Mac stays as
// it was). Set here, not in tauri.conf.json, so that it is the Mac's alone:
// the iPad and iPhone are left as they are, where the page held back behind a
// locked screen is what the app's own player is built around (shell 2.10.3).
fn keep_running_unseen<R: tauri::Runtime>(context: &mut tauri::Context<R>) {
    #[cfg(target_os = "macos")]
    for w in context.config_mut().app.windows.iter_mut() {
        w.background_throttling = Some(tauri::utils::config::BackgroundThrottlingPolicy::Disabled);
    }
    #[cfg(not(target_os = "macos"))]
    let _ = context;
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // A Mac's app still called "37 Player.app" after its update takes its new
    // name and starts again (renamed.rs): before anything else is begun.
    #[cfg(target_os = "macos")]
    renamed::mac_bundle_name();
    let mut context = tauri::generate_context!();
    // 37 Player's settings brought into this app's data folder at its first
    // start (renamed.rs), before the pages and device.json are read from it.
    #[cfg(desktop)]
    renamed::at_start(&context.config().identifier);
    keep_running_unseen(&mut context);
    // The page in use: the newest good one downloaded, or the bundled one.
    let inner = context.set_assets(Box::new(pages::NoAssets));
    let bundled = inner.get(&"/index.html".into()).and_then(|b| pages::meta(&b, "app-version")).unwrap_or_else(|| "0.0.000".into());
    // Each channel's pages in a folder of their own (pages/latest, pages/test):
    // an m build installed after a d build (or the other way) runs its own
    // channel's newest page at once (kr37, 7 Nov 2026), while the
    // libraries and settings stay shared. (Pages kept by builds before this,
    // straight in pages/, are left alone and not used.)
    let pages_dir = pages::data_dir(&context.config().identifier).map(|d| d.join("pages").join(PAGE_CHANNEL)).unwrap_or_else(|| std::path::PathBuf::from("pages").join(PAGE_CHANNEL));
    let verifier = if PAGE_KEY.trim() == "none" { pages::Verifier::none() } else { pages::Verifier::new(PAGE_KEY) };
    let page_source = format!("https://github.com/kr37/PujaPlayer/releases/download/page-{PAGE_CHANNEL}");
    // iOS too (shell 2.10.3): pages since 2.10.003 have the iOS app's player
    // in them; the app itself updates only through the App Store.
    let pages = Arc::new(pages::Pages::new(pages_dir, &bundled, BRIDGE, verifier, Some(page_source), PAGE_CHANNEL));
    let first = pages.choose();
    context.set_assets(Box::new(pages::PageAssets { inner, pages: pages.clone() }));
    // The device's settings, handed to the page before it runs.
    let device_file = pages::data_dir(&context.config().identifier).map(|d| d.join("device.json")).unwrap_or_else(|| std::path::PathBuf::from("device.json"));
    let device = Arc::new(device::Device::new(device_file));
    let device_script = format!("window.__p37Bridge = {};\n{}", BRIDGE, device.init_script());
    let mut builder = tauri::Builder::default();
    #[cfg(desktop)]
    {
        // Registered first, as the plugin asks.
        // A second launch with files (Open with on Windows and Linux while
        // 37 Player runs) hands them to this one. Relative paths are the
        // second launch's, so they're taken from its folder.
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, args, cwd| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.show();
                let _ = w.set_focus();
            }
            let cwd = std::path::PathBuf::from(cwd);
            let args: Vec<String> = args.into_iter().enumerate().map(|(i, a)| if i > 0 && !a.starts_with('-') && std::path::Path::new(&a).is_relative() { cwd.join(&a).to_string_lossy().into_owned() } else { a }).collect();
            take_opened_soon(app, move || files_in_args(args));
        }));
    }
    #[cfg(target_os = "macos")]
    {
        use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
        builder = builder
            .menu(|app| {
                let quit = MenuItem::with_id(app, "p37-quit", "Quit PujaPlayer", true, Some("CmdOrCtrl+Q"))?;
                let app_menu = Submenu::with_items(app, renamed::NAME, true, &[
                    &PredefinedMenuItem::about(app, None, None)?,
                    &PredefinedMenuItem::separator(app)?,
                    &PredefinedMenuItem::hide(app, None)?,
                    &PredefinedMenuItem::hide_others(app, None)?,
                    &PredefinedMenuItem::show_all(app, None)?,
                    &PredefinedMenuItem::separator(app)?,
                    &quit,
                ])?;
                let edit = Submenu::with_items(app, "Edit", true, &[
                    &PredefinedMenuItem::undo(app, None)?,
                    &PredefinedMenuItem::redo(app, None)?,
                    &PredefinedMenuItem::separator(app)?,
                    &PredefinedMenuItem::cut(app, None)?,
                    &PredefinedMenuItem::copy(app, None)?,
                    &PredefinedMenuItem::paste(app, None)?,
                    &PredefinedMenuItem::select_all(app, None)?,
                ])?;
                let window = Submenu::with_items(app, "Window", true, &[
                    &PredefinedMenuItem::minimize(app, None)?,
                    &PredefinedMenuItem::close_window(app, None)?,
                ])?;
                Menu::with_items(app, &[&app_menu, &edit, &window])
            })
            .on_menu_event(|app, event| {
                if event.id().as_ref() == "p37-quit" {
                    ask_page(app, false);
                }
            });
    }
    // The page's process ending: logged, reloaded, no loop (page_process_ended).
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    { builder = builder.on_web_content_process_terminate(|webview| {
        let wv = webview.clone();
        page_process_ended(webview.app_handle(), Arc::new(move || { let _ = wv.reload(); }), true);
    }); }
    // The iOS and Android apps' own player (ios_native.rs, native-audio/).
    #[cfg(mobile)]
    { builder = builder.plugin(tauri_plugin_p37_native_audio::init()); }
    // The dialogs: the page's alert() is one (the plugin's init script). On
    // iOS too (shell 2.10.4): without it WebKit there drops alert() silently,
    // and every message the page showed that way went unseen on the iPad.
    builder = builder.plugin(tauri_plugin_dialog::init());
    // The shell's own updates: not on iOS.
    #[cfg(desktop)]
    {
        builder = builder
            // The shell updating itself (updates.rs): its signatures checked with
            // the key that signs the pages.
            .plugin(tauri_plugin_updater::Builder::new().pubkey(PAGE_KEY.trim()).build());
    }
    builder
        .manage(Quitting(AtomicBool::new(false)))
        .manage(Opened::default())
        .manage(links::Links::default())
        // After single-instance, as it asks: links that open the app (links.rs).
        .plugin(tauri_plugin_deep_link::init())
        .manage(Arc::new(closing::Closing::default()))
        // A page starting to load hasn't said it answers closes yet (closing.rs).
        .on_page_load(|webview, payload| {
            if payload.event() == tauri::webview::PageLoadEvent::Started { webview.app_handle().state::<Arc<closing::Closing>>().page_started(); }
        })
        .manage(pages.clone())
        .manage(device.clone())
        .plugin(tauri::plugin::Builder::<tauri::Wry, ()>::new("p37device").js_init_script(device_script).build())
        .manage(updates::Pending::default())
        .manage(updates::Downloading::default())
        .register_asynchronous_uri_scheme_protocol("p37lib", |ctx, req, responder| {
            let app = ctx.app_handle().clone();
            // The file is read here, off the main thread; the answer goes back
            // on the main thread (shell 2.5.7). WebKit cancels a request
            // (stopURLSchemeTask) on its main thread, and wry checks that a
            // request is still alive before each step of an answer; answered
            // from this thread, a cancel could land between the check and the
            // step, WebKit raised, and the app aborted with "panic in a
            // function that cannot unwind" (kr37's SKBC Mac mini, macOS 12,
            // playing a long WebM, which WebKit asks for in many small,
            // often-cancelled pieces; report 2026-11-20-050726). On the main
            // thread the check and the step can't be split.
            std::thread::spawn(move || {
                let resp = files::serve(&app, &req);
                let _ = app.run_on_main_thread(move || responder.respond(resp));
            });
        })
        .setup(move |app| {
            let roots_file = app.path().app_data_dir().map(|d| d.join("roots.json")).unwrap_or_else(|_| std::path::PathBuf::from("roots.json"));
            app.manage(files::Roots::load(roots_file));
            // Android's outbox (ios_native::p37_save_out): a file the page made
            // waits here to be saved where the person says. Emptied at each start.
            #[cfg(target_os = "android")]
            if let Ok(d) = app.path().app_cache_dir().map(|d| d.join("outbox")) {
                let _ = std::fs::remove_dir_all(&d);
                let _ = std::fs::create_dir_all(&d);
                app.state::<files::Roots>().set_temp("outbox", d);
            }
            // Files the app was started with: on the command line (Windows,
            // Linux), or an Apple Event that came before the roots were loaded.
            links::start(app.handle());
            let early = std::mem::take(&mut *app.state::<Opened>().early.lock().unwrap());
            take_opened_soon(app.handle(), move || early.into_iter().chain(files_in_args(std::env::args())).collect());
            // The watch (watch.rs): not on iOS, where an app off screen is
            // suspended, not stuck. The start watch (watch_page) runs there
            // too (shell 2.10.3), counting only time in front.
            #[cfg(desktop)]
            watch::start(app.handle());
            // A 37 Player still in Applications beside this app: asked once (renamed.rs).
            #[cfg(target_os = "macos")]
            { let h = app.handle().clone(); std::thread::spawn(move || { std::thread::sleep(std::time::Duration::from_secs(8)); let h2 = h.clone(); let _ = h.run_on_main_thread(move || renamed::offer_old_app_trash(&h2)); }); }
            // Linux's webview can't play recordings any other way (fileserver.rs).
            #[cfg(target_os = "linux")]
            if let Some(fs) = fileserver::start(app.handle(), false) { app.manage(fs); }
            // Android: the page's file reads and writes, as bytes, not lists of numbers (fileserver.rs).
            #[cfg(target_os = "android")]
            if let Some(fs) = fileserver::start(app.handle(), true) { app.manage(fs); }
            #[cfg(desktop)]
            if let Some(w) = app.get_webview_window("main") { fit_to_screen(&w); }
            #[cfg(windows)]
            if let Some(w) = app.get_webview_window("main") { windows_page_watch(&w); }
            #[cfg(target_os = "linux")]
            if let Some(w) = app.get_webview_window("main") { linux_page_watch(&w); }
            watch_page(app.handle(), pages.clone(), first.clone());
            check_pages_daily(app.handle(), pages.clone());
            // The README at the top of the app's folder in the Files app (shell 2.10.5), off the main thread.
            #[cfg(target_os = "ios")]
            { let h = app.handle().clone(); std::thread::spawn(move || files::keep_top_readme(&h)); }
            let _ = app;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![p37_quit, p37_shell_info, p37_zoom,
            p37_page_info, p37_page_check, p37_page_ok, p37_page_switch, p37_device_get, p37_device_put, p37_opened_take, links::p37_links_take,
            files::fs_roots, files::fs_root_default, files::fs_root_choose, files::fs_files_choose, files::fs_root_forget,
            files::fs_place, files::fs_place_default, files::fs_root_info, files::fs_root_rename, files::fs_root_show, files::fs_root_trash, files::fs_trash, files::fs_places_restore, files::fs_remove_if_empty,
            oauth::p37_google_signin, oauth::p37_open_url, files::fs_find_libraries, files::fs_root_choose_library, files::fs_root_use_found,
            files::fs_list, files::fs_stat, files::fs_read, files::fs_write, files::fs_copy, files::fs_append_range, files::fs_rename, files::fs_remove, files::fs_mkdir, files::fs_tidy_leftovers, files::fs_mp3_turnable,
            updates::p37_shell_update_check, updates::p37_shell_update_install, updates::p37_shell_update_cancel, watch::p37_watch, p37_close_seen, p37_page_progress,
            ios_native::p37_native_play, ios_native::p37_native_update, ios_native::p37_native_cmd, ios_native::p37_save_out, ios_native::p37_busy, offering::p37_offering_read,
            files::fs_disk_free, ios_native::p37_local_network])
        .on_window_event(|window, event| {
            if let WindowEvent::Focused(f) = event { if let Some(w) = watch::get() { w.set_focused(*f, watch::now_ms()); } }
            #[cfg(mobile)]
            match event { WindowEvent::Suspended => APP_IN_FRONT.store(false, Ordering::SeqCst), WindowEvent::Resumed => APP_IN_FRONT.store(true, Ordering::SeqCst), _ => {} }
            if let WindowEvent::CloseRequested { api, .. } = event {
                if !window.app_handle().state::<Quitting>().0.load(Ordering::SeqCst) {
                    api.prevent_close();
                    ask_page(window.app_handle(), false);
                }
            }
        })
        .build(context)
        .expect("error while building the app")
        .run(|app, event| {
            // Finder's Open with, a double-click, a file dropped on the Dock
            // icon: macOS sends these as an Apple Event, at the start and
            // while running, never on the command line.
            #[cfg(any(target_os = "macos", target_os = "ios"))]
            if let RunEvent::Opened { urls } = &event {
                take_opened(app, urls.iter().filter_map(|u| u.to_file_path().ok()).collect());
            }
            // A normal end: the next start won't say it didn't close normally.
            if let RunEvent::Exit = event { if let Some(w) = watch::get() { w.closing(); } }
            // Cmd-Q, or the system asking the app to quit: the page decides too.
            if let RunEvent::ExitRequested { api, code, .. } = event {
                if code.is_none() && !app.state::<Quitting>().0.load(Ordering::SeqCst) {
                    api.prevent_exit();
                    ask_page(app, true);
                }
            }
        });
}

#[cfg(test)]
mod tests {
    use super::fit_window;
    #[test]
    fn the_macs_version() {
        assert_eq!(super::system_name(b"12.7.6\0"), Some("macOS 12.7.6".into()));
        assert_eq!(super::system_name(b"15.1"), Some("macOS 15.1".into()));
        assert_eq!(super::system_name(b"\0"), None);
        assert_eq!(super::system_name(b"\xff\xfe"), None);
        assert_eq!(super::system_name(b"12.7<script>"), None);
    }
    #[test]
    fn files_on_the_command_line() {
        let d = std::env::temp_dir().join(format!("p37-args-{}", std::process::id()));
        std::fs::create_dir_all(&d).unwrap();
        let f = d.join("Talk.mp3"); std::fs::write(&f, b"x").unwrap();
        let s = |p: &std::path::Path| p.to_string_lossy().into_owned();
        let got = super::files_in_args(vec![s(&d.join("37 Player")), "--flag".into(), s(&f), s(&d), s(&d.join("gone.mp3"))]);
        assert_eq!(got, vec![f.clone()]);
        assert!(super::files_in_args(vec![s(&f)]).is_empty()); // the first is the program itself
    }
    #[test]
    fn fits_as_it_is() {
        assert_eq!(fit_window((1300, 900), (0, 28), (0, 25, 1920, 1030), 12), None);
    }
    #[test]
    fn too_tall_for_the_screen() {
        // A 1366×768 screen, 25 px of menu bar and a 70 px Dock: 673 high to use.
        let ((iw, ih), (x, y)) = fit_window((1300, 928), (0, 28), (0, 25, 1366, 673), 12).unwrap();
        assert_eq!((iw, ih), (1300, 649 - 28));
        assert_eq!((x, y), (33, 25 + 12));
    }
    #[test]
    fn too_wide_and_tall_at_double_scale() {
        let ((iw, ih), (x, y)) = fit_window((2600, 1856), (0, 56), (0, 50, 2560, 1500), 24).unwrap();
        assert_eq!((iw, ih), (2512, 1452 - 56));
        assert_eq!((x, y), (24, 50 + 24));
    }
    #[test]
    fn never_smaller_than_a_usable_window() {
        let ((iw, ih), _) = fit_window((1300, 900), (0, 28), (0, 0, 100, 100), 12).unwrap();
        assert_eq!((iw, ih), (200, 200));
    }
    #[test]
    fn a_second_screen_to_the_left() {
        let (_, (x, y)) = fit_window((1300, 900), (0, 28), (-1280, 0, 1280, 800), 12).unwrap();
        assert_eq!((x, y), (-1280 + 12, 12));
    }
}
