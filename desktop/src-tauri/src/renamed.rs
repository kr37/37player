// PujaPlayer was "37 Player" (com.player37.app) up to shell 2.13.2 (kr37,
// 25 Dec 2026: "I finally thought of the right name for this app: PujaPlayer";
// and of the identifier, before the stores fix it at a first upload: "I'm
// inclined toward com.pujaplayer.app. Could we make the switch relatively
// painless across all our instances?"). What an installed 37 Player needs so
// that its update, or PujaPlayer installed beside it, carries on where it was:
//
// - carry_over: the identifier names the app's data folder (roots.json,
//   device.json, pages/), so a new identifier starts with an empty one and the
//   page would start as on a new device, its libraries still in their folders
//   but not listed. At the first start the old folder's files are copied
//   (never moved: 37 Player, if still installed, keeps its own). The web
//   view's own storage isn't copied; the page fills what it needs from
//   device.json and each library's local.json, as after a wiped web view
//   (device.rs; kr37's wipe test, 6 Nov 2026). running.json is left: it is
//   the old app's last session, not this one's.
// - mac_bundle_name: a Mac's update replaces the app where it is, so the file
//   stays "37 Player.app" and Finder, the Dock and Launchpad would go on
//   saying 37 Player. At the start it is renamed and started again from there.
// - old_app_left: PujaPlayer put into Applications from its .dmg beside a
//   37 Player still there: both would open the same libraries, and nothing
//   keeps two apps from writing one library's folder at once. The person is
//   asked once whether 37 Player may go to the Trash.
//
// Windows: the installer takes 37 Player away (windows/hooks.nsh). Linux: the
// packages say they replace 37-player (tauri.conf.json). The iPad, iPhone and
// Android apps can't reach another app's files: PujaPlayer is a new app there.
#![cfg_attr(not(target_os = "macos"), allow(dead_code))]
use std::path::{Path, PathBuf};

pub const NAME: &str = "PujaPlayer";
pub const OLD_NAME: &str = "37 Player";
pub const OLD_ID: &str = "com.player37.app";
const MARK: &str = "carried.json";
// A pages/ folder is channel/version/a few files: nothing deeper or bigger is followed.
const MAX_DEPTH: usize = 4;
const MAX_FILES: usize = 400;

fn copy_file(from: &Path, to: &Path) -> Result<(), String> {
    let part = to.with_file_name(format!("{}.carrying", to.file_name().and_then(|n| n.to_str()).unwrap_or("file")));
    std::fs::copy(from, &part).map_err(|e| format!("{}: {e}", from.display()))?;
    std::fs::rename(&part, to).map_err(|e| { let _ = std::fs::remove_file(&part); format!("{}: {e}", to.display()) })
}

fn copy_tree(from: &Path, to: &Path, depth: usize, files: &mut usize) -> Result<(), String> {
    if depth > MAX_DEPTH { return Ok(()); }
    std::fs::create_dir_all(to).map_err(|e| format!("{}: {e}", to.display()))?;
    for entry in std::fs::read_dir(from).map_err(|e| format!("{}: {e}", from.display()))? {
        let Ok(entry) = entry else { continue };
        let Ok(kind) = entry.file_type() else { continue }; // (a link is neither: not followed)
        let (src, dst) = (entry.path(), to.join(entry.file_name()));
        if kind.is_dir() { copy_tree(&src, &dst, depth + 1, files)?; }
        else if kind.is_file() {
            if *files >= MAX_FILES { return Ok(()); }
            copy_file(&src, &dst)?;
            *files += 1;
        }
    }
    Ok(())
}

/// 37 Player's data folder (`old`) copied into this app's (`new`), once, when
/// this one hasn't been used. Says what was brought, for the page's log.
/// device.json goes last: with it there, everything before it is.
pub fn carry_over(old: &Path, new: &Path, now_ms: u64) -> Result<Option<String>, String> {
    if old == new || !old.is_dir() || new.join(MARK).exists() { return Ok(None); }
    let mark = |what: &str| {
        let _ = std::fs::create_dir_all(new);
        let _ = std::fs::write(new.join(MARK), serde_json::json!({ "from": old.to_string_lossy(), "at": now_ms, "brought": what }).to_string());
    };
    // Used already (PujaPlayer ran here before this), or a copy that got as
    // far as device.json and not the mark: nothing of this app's is replaced.
    if new.join("device.json").exists() { mark(""); return Ok(None); }
    std::fs::create_dir_all(new).map_err(|e| format!("{}: {e}", new.display()))?;
    let mut brought = vec![];
    if old.join("roots.json").is_file() { copy_file(&old.join("roots.json"), &new.join("roots.json"))?; brought.push("roots.json".to_string()); }
    if old.join("pages").is_dir() {
        let mut files = 0;
        copy_tree(&old.join("pages"), &new.join("pages"), 1, &mut files)?;
        if files > 0 { brought.push(format!("pages ({files} file{})", if files == 1 { "" } else { "s" })); }
    }
    for name in ["device.json.bak", "device.json"] {
        if old.join(name).is_file() { copy_file(&old.join(name), &new.join(name))?; brought.push(name.to_string()); }
    }
    let what = brought.join(", ");
    mark(&what);
    Ok(if brought.is_empty() { None } else { Some(what) })
}

/// What carry_over said at this start, for p37_shell_info (the page logs it).
pub static CARRIED: std::sync::OnceLock<Option<String>> = std::sync::OnceLock::new();

/// At the very start, before anything of the app is read: 37 Player's files
/// brought over. Never stops the start: what failed is said, and the next
/// start tries again.
pub fn at_start(identifier: &str) {
    if identifier == OLD_ID { let _ = CARRIED.set(None); return; }
    let said = match (crate::pages::data_dir(OLD_ID), crate::pages::data_dir(identifier)) {
        (Some(old), Some(new)) => match carry_over(&old, &new, crate::pages::now_ms()) {
            Ok(Some(what)) => Some(format!("brought from 37 Player: {what}")),
            Ok(None) => None,
            Err(e) => { eprintln!("PujaPlayer: 37 Player's settings not brought over: {e}"); Some(format!("37 Player's settings not brought over: {e}")) }
        },
        _ => None,
    };
    let _ = CARRIED.set(said);
}

/// The bundle a Mac app's program is in: …/Name.app/Contents/MacOS/program.
pub fn bundle_of(exe: &Path) -> Option<PathBuf> {
    let b = exe.parent()?.parent()?.parent()?;
    (exe.parent()?.ends_with("Contents/MacOS") && b.extension().is_some_and(|e| e == "app")).then(|| b.to_path_buf())
}

/// The name "37 Player.app" should take, or None when it is left alone: it is
/// called something else, it runs from where macOS put it to keep it apart
/// (a download opened where it lies), or a PujaPlayer is already beside it.
pub fn new_bundle_name(bundle: &Path, exists: impl Fn(&Path) -> bool) -> Option<PathBuf> {
    if bundle.file_name().and_then(|n| n.to_str()) != Some("37 Player.app") { return None; }
    if bundle.components().any(|c| c.as_os_str() == "AppTranslocation") { return None; }
    let to = bundle.with_file_name(format!("{NAME}.app"));
    (!exists(&to)).then_some(to)
}

/// A Mac's update leaves the app's file called "37 Player.app": renamed here,
/// and started again from its new name (a program goes on running from a
/// renamed bundle, but would look for the bundle's own files at the old
/// path). First in `run`, before the single-instance plugin, so the second
/// start doesn't hand over to this one. If it can't be renamed (a folder that
/// isn't the person's to change) it runs as it is; if the second start fails,
/// the name is put back and this one carries on.
#[cfg(target_os = "macos")]
pub fn mac_bundle_name() {
    let Some(bundle) = std::env::current_exe().ok().and_then(|e| bundle_of(&e)) else { return };
    let Some(to) = new_bundle_name(&bundle, |p| std::fs::symlink_metadata(p).is_ok()) else { return };
    if std::fs::rename(&bundle, &to).is_err() { return; }
    let args: Vec<std::ffi::OsString> = std::env::args_os().skip(1).collect();
    let mut open = std::process::Command::new("/usr/bin/open");
    open.arg("-n").arg(&to);
    if !args.is_empty() { open.arg("--args").args(&args); }
    match open.status() {
        Ok(s) if s.success() => std::process::exit(0),
        _ => { let _ = std::fs::rename(&to, &bundle); }
    }
}

/// A 37 Player still in Applications beside this app (a Mac): where it is.
pub fn old_app_left(own_bundle: Option<&Path>, home: Option<&Path>, is_app: impl Fn(&Path) -> bool) -> Option<PathBuf> {
    let name = format!("{OLD_NAME}.app");
    let mut places = vec![PathBuf::from("/Applications").join(&name)];
    if let Some(h) = home { places.push(h.join("Applications").join(&name)); }
    places.into_iter().find(|p| Some(p.as_path()) != own_bundle && is_app(p))
}

/// Asked once (a mark in the data folder), a moment after the window is up:
/// may 37 Player go to the Trash? The shell's own words, in English: the page
/// knows nothing of the other app, and this is asked of the few who had it.
#[cfg(target_os = "macos")]
pub fn offer_old_app_trash(app: &tauri::AppHandle) {
    use tauri::Manager;
    use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
    let own = std::env::current_exe().ok().and_then(|e| bundle_of(&e));
    if own.as_deref().is_some_and(|b| b.components().any(|c| c.as_os_str() == "AppTranslocation")) { return; }
    let home = std::env::var_os("HOME").map(PathBuf::from);
    let Some(old) = old_app_left(own.as_deref(), home.as_deref(), |p| p.join("Contents/MacOS").is_dir()) else { return };
    let Ok(dir) = app.path().app_data_dir() else { return };
    let asked = dir.join("old-app-asked");
    if asked.exists() { return; }
    let _ = std::fs::create_dir_all(&dir);
    let _ = std::fs::write(&asked, b"");
    let app2 = app.clone();
    let body = format!("PujaPlayer is 37 Player under its new name, with the same libraries and settings.\n\n37 Player is still at {}. Please don't use both: they would change the same libraries. Move 37 Player to the Trash?", old.display());
    app.dialog().message(body).title("37 Player is now PujaPlayer").kind(MessageDialogKind::Info)
        .buttons(MessageDialogButtons::OkCancelCustom("Move to Trash".into(), "Not now".into()))
        .show(move |yes| {
            if !yes { return; }
            if let Err(e) = crate::files::to_trash(&old) {
                app2.dialog().message(format!("37 Player couldn't be moved to the Trash ({e}). You can drag it there from Applications.")).title("PujaPlayer").kind(MessageDialogKind::Warning).show(|_| {});
            }
        });
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn temp(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("p37-renamed-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }
    fn write(d: &Path, rel: &str, body: &str) { let p = d.join(rel); fs::create_dir_all(p.parent().unwrap()).unwrap(); fs::write(p, body).unwrap(); }

    #[test]
    fn the_old_apps_files_are_brought_once() {
        let d = temp("carry");
        let (old, new) = (d.join("com.player37.app"), d.join("com.pujaplayer.app"));
        write(&old, "roots.json", "{\"a\":\"/x\"}");
        write(&old, "device.json", "{\"37player.libraries\":\"L\"}");
        write(&old, "device.json.bak", "{}");
        write(&old, "running.json", "{\"started\":1}");
        write(&old, "pages/test/2.13.039/index.html", "<html>");
        write(&old, "pages/test/2.13.039/page.json", "{}");
        write(&old, "WebKit/big", "not ours");
        let said = carry_over(&old, &new, 5).unwrap().unwrap();
        assert_eq!(said, "roots.json, pages (2 files), device.json.bak, device.json");
        assert_eq!(fs::read_to_string(new.join("device.json")).unwrap(), "{\"37player.libraries\":\"L\"}");
        assert_eq!(fs::read_to_string(new.join("roots.json")).unwrap(), "{\"a\":\"/x\"}");
        assert!(new.join("pages/test/2.13.039/index.html").is_file() && new.join("device.json.bak").is_file());
        assert!(!new.join("running.json").exists() && !new.join("WebKit").exists(), "the old session and the web view's files stay behind");
        assert!(old.join("device.json").is_file() && old.join("roots.json").is_file(), "copied, not moved");
        assert!(fs::read_dir(&new).unwrap().all(|e| !e.unwrap().file_name().to_string_lossy().ends_with(".carrying")));
        // A second start: nothing again, though 37 Player has gone on changing its own.
        write(&old, "device.json", "{\"later\":1}");
        assert_eq!(carry_over(&old, &new, 6).unwrap(), None);
        assert_eq!(fs::read_to_string(new.join("device.json")).unwrap(), "{\"37player.libraries\":\"L\"}");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn nothing_of_this_apps_is_replaced_and_a_copy_cut_short_is_done_again() {
        let d = temp("kept");
        let (old, new) = (d.join("old"), d.join("new"));
        write(&old, "roots.json", "old");
        write(&old, "device.json", "old");
        // PujaPlayer used here already: its own stay.
        write(&new, "device.json", "mine");
        assert_eq!(carry_over(&old, &new, 1).unwrap(), None);
        assert_eq!(fs::read_to_string(new.join("device.json")).unwrap(), "mine");
        assert!(!new.join("roots.json").exists() && new.join(MARK).is_file());
        // Cut short after roots.json (no device.json, no mark): all of it again.
        let new2 = d.join("new2");
        write(&new2, "roots.json", "half");
        write(&new2, "roots.json.carrying", "x");
        assert_eq!(carry_over(&old, &new2, 1).unwrap().as_deref(), Some("roots.json, device.json"));
        assert_eq!(fs::read_to_string(new2.join("roots.json")).unwrap(), "old");
        // No 37 Player here, or the same folder: nothing, and no mark.
        let new3 = d.join("new3");
        assert_eq!(carry_over(&d.join("gone"), &new3, 1).unwrap(), None);
        assert!(!new3.exists());
        assert_eq!(carry_over(&old, &old, 1).unwrap(), None);
        assert!(!old.join(MARK).exists());
        // An old folder with nothing of ours in it: marked, nothing said.
        let (empty, new4) = (d.join("empty"), d.join("new4"));
        fs::create_dir_all(&empty).unwrap();
        assert_eq!(carry_over(&empty, &new4, 1).unwrap(), None);
        assert!(new4.join(MARK).is_file());
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn the_macs_app_takes_the_new_name_only_where_it_can() {
        let exe = Path::new("/Applications/37 Player.app/Contents/MacOS/player37-desktop");
        let bundle = bundle_of(exe).unwrap();
        assert_eq!(bundle, Path::new("/Applications/37 Player.app"));
        assert_eq!(bundle_of(Path::new("/usr/local/bin/player37-desktop")), None);
        assert_eq!(bundle_of(Path::new("/x/target/debug/player37-desktop")), None);
        assert_eq!(new_bundle_name(&bundle, |_| false), Some(PathBuf::from("/Applications/PujaPlayer.app")));
        assert_eq!(new_bundle_name(&bundle, |_| true), None, "a PujaPlayer already beside it");
        assert_eq!(new_bundle_name(Path::new("/Applications/PujaPlayer.app"), |_| false), None);
        assert_eq!(new_bundle_name(Path::new("/Applications/37 Player copy.app"), |_| false), None);
        assert_eq!(new_bundle_name(Path::new("/private/var/folders/ab/T/AppTranslocation/1234/d/37 Player.app"), |_| false), None);
    }

    #[test]
    fn a_37_player_left_in_applications_is_found() {
        let home = Path::new("/Users/someone");
        let all = |_: &Path| true;
        assert_eq!(old_app_left(Some(Path::new("/Applications/PujaPlayer.app")), Some(home), all), Some(PathBuf::from("/Applications/37 Player.app")));
        assert_eq!(old_app_left(Some(Path::new("/Applications/37 Player.app")), Some(home), all), Some(PathBuf::from("/Users/someone/Applications/37 Player.app")), "never this app itself");
        assert_eq!(old_app_left(Some(Path::new("/Applications/37 Player.app")), None, all), None);
        assert_eq!(old_app_left(None, Some(home), |_| false), None);
        assert_eq!(old_app_left(None, Some(home), |p| p.starts_with(home)), Some(PathBuf::from("/Users/someone/Applications/37 Player.app")));
    }
}
