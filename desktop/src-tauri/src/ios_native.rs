// The iOS app's own player (shell 2.10.3), and the Android app's (the
// android branch: the same calls, answered by native-audio/android/, Kotlin
// and Media3, as the Swift player answers them). On iOS the
// page's main player is the Swift player (native-audio/, AVAudioEngine, the
// lock screen) all the time: the page gives it the playing playlist from
// the item to play (p37_native_play), keeps it up to date as the playlist,
// its loudness or the slider change (p37_native_update), presses its
// buttons (p37_native_cmd: pause, resume, seek, next, previous), and reads
// where it is (p37_native_cmd "state"). Only the Swift player moves on from
// one item to the next, so a locked iPad, whose page WebKit suspends, plays
// on. The page asks only when the plugin has marked it
// (`window.__p37NativeAudio`, before its scripts) and p37_shell_info says
// `native_audio`, which only the iOS app does.
//
// A track comes as its root and path in the library, as the page plays it
// from p37lib; here it becomes the file's own path (files::file_for, the same
// roots and checks), since the Swift player can't read p37lib. A track the
// page had no recording for comes without one, and the player passes it by.
//
// Elsewhere the commands are there (one list of commands for every system)
// and say no.
#[derive(serde::Deserialize, serde::Serialize)]
pub struct Item {
    id: String,
    kind: String,
    root: Option<String>,
    path: Option<String>,
    title: Option<String>,
    artist: Option<String>,
    album: Option<String>,
    seconds: Option<f64>,
    // A track's gain in dB, its level and the slider together: above 0 turns it up.
    db: Option<f64>,
}

#[cfg(mobile)]
pub(crate) fn run(app: &tauri::AppHandle, cmd: &'static str, payload: serde_json::Value) -> Result<serde_json::Value, String> {
    use tauri::Manager;
    let Some(na) = app.try_state::<tauri_plugin_p37_native_audio::NativeAudio<tauri::Wry>>() else { return Err("the app's player isn't there".into()) };
    na.0.run_mobile_plugin::<serde_json::Value>(cmd, payload).map_err(|e| e.to_string())
}

#[cfg(mobile)]
fn with_files(app: &tauri::AppHandle, items: Vec<Item>) -> Vec<serde_json::Value> {
    items.into_iter().map(|it| {
        let file = match (&it.root, &it.path) {
            (Some(r), Some(p)) => crate::files::file_for(app, r, p).ok().map(|f| f.to_string_lossy().into_owned()),
            _ => None,
        };
        serde_json::json!({ "id": it.id, "kind": it.kind, "file": file, "title": it.title, "artist": it.artist,
            "album": it.album, "seconds": it.seconds, "db": it.db })
    }).collect()
}

// Plays the playlist from item `index`, `position` seconds in (or queues it there).
#[tauri::command]
pub async fn p37_native_play(app: tauri::AppHandle, items: Vec<Item>, index: usize, position: f64, playing: bool) -> Result<(), String> {
    #[cfg(mobile)]
    {
        crate::blocking(move || {
            let list = with_files(&app, items);
            run(&app, "play", serde_json::json!({ "items": list, "index": index, "position": position, "playing": playing })).map(|_| ())
        }).await
    }
    #[cfg(desktop)]
    { let _ = (app, items, index, position, playing); Err("only in the iOS and Android apps".into()) }
}

// The same playlist changed (an edit, its loudness, the slider): what plays
// carries on, as item `index` of the new list when it's still there.
#[tauri::command]
pub async fn p37_native_update(app: tauri::AppHandle, items: Vec<Item>, index: i64) -> Result<(), String> {
    #[cfg(mobile)]
    {
        crate::blocking(move || {
            let list = with_files(&app, items);
            run(&app, "update", serde_json::json!({ "items": list, "index": index })).map(|_| ())
        }).await
    }
    #[cfg(desktop)]
    { let _ = (app, items, index); Err("only in the iOS and Android apps".into()) }
}

// The player's buttons, and where it is ("state", with its log lines after `value`).
#[tauri::command]
pub async fn p37_native_cmd(app: tauri::AppHandle, cmd: String, value: Option<f64>) -> Result<serde_json::Value, String> {
    #[cfg(mobile)]
    {
        let name: &'static str = match cmd.as_str() {
            "state" => "state", "pause" => "pause", "resume" => "resume", "seek" => "seek",
            "next" => "next", "previous" => "previous", "halt" => "halt", "release" => "release", "relayout" => "relayout",
            _ => return Err(format!("no such command: {}", cmd)),
        };
        crate::blocking(move || run(&app, name, serde_json::json!({ "value": value.unwrap_or(0.0) }))).await
    }
    #[cfg(desktop)]
    { let _ = (app, cmd, value); Err("only in the iOS and Android apps".into()) }
}

// A file the page made (an export, a log, a picture) saved where the person
// says (the android branch): the page can't download in Android's web view,
// so it writes the file into the "outbox" root (a folder of the app's cache,
// emptied at each start; lib.rs) and asks here; Android's Save to… screen
// (the plugin's `saveAs`) copies it to what was picked and removes it.
// Answers {saved, name}, or {saved: false} if the person backed out.
#[tauri::command]
pub async fn p37_save_out(app: tauri::AppHandle, path: String, name: String, mime: Option<String>) -> Result<serde_json::Value, String> {
    #[cfg(target_os = "android")]
    {
        let file = crate::files::file_for(&app, "outbox", &path)?;
        let name = name.replace(['/', '\\'], "_");
        crate::blocking(move || run(&app, "saveAs", serde_json::json!({ "file": file.to_string_lossy(), "name": name, "mime": mime }))).await
    }
    #[cfg(not(target_os = "android"))]
    { let _ = (app, path, name, mime); Err("only in the Android app".into()) }
}

// What the page is busy with (an import, an export, converting, sending), or
// None when nothing: the Android app keeps going off screen meanwhile, with a
// notification saying so (the plugin's `busy`, BusyService; the android
// branch). Only when p37_shell_info says `busy`.
#[tauri::command]
pub async fn p37_busy(app: tauri::AppHandle, text: Option<String>) -> Result<(), String> {
    #[cfg(target_os = "android")]
    { crate::blocking(move || run(&app, "busy", serde_json::json!({ "text": text })).map(|_| ())).await }
    #[cfg(not(target_os = "android"))]
    { let _ = (app, text); Err("only in the Android app".into()) }
}

// The local network, for the Wi-Fi share (shell 2.13.0): whether this app
// may reach other devices on the Wi-Fi, and, with `ask`, the system's
// question first when it hasn't been answered. Android 17 on has
// something to ask (ACCESS_LOCAL_NETWORK, the plugin's `localNetwork`: an
// app built for Android 17 is kept off the local network, its web view
// too), and so do iPadOS and iOS (shell 2.13.2: a WKWebView's traffic
// needs no permission, Apple's TN3179, but its WebRTC gets no `.local`
// names without it; the Swift plugin's `localNetwork` says how it asks).
// On a computer the answer is "none", nothing to ask here. Answers
// {state}: "none", "granted", "denied" or "ask" (not asked yet).
#[tauri::command]
pub async fn p37_local_network(app: tauri::AppHandle, ask: Option<bool>) -> Result<serde_json::Value, String> {
    #[cfg(mobile)]
    { crate::blocking(move || run(&app, "localNetwork", serde_json::json!({ "ask": ask.unwrap_or(false) }))).await }
    #[cfg(not(mobile))]
    { let _ = (app, ask); Ok(serde_json::json!({ "state": "none" })) }
}
