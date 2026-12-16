// The iOS app's own player (the ios branch, a bare test on an iPad). The
// page, about to leave the screen in the middle of a session, hands the rest
// of its playlist to the Swift player (native-audio/, AVPlayer, the lock
// screen) with p37_native_play, and takes it back with p37_native_take when
// it's on screen again. The page asks only when p37_shell_info says
// `native_audio`, which only the iOS app does.
//
// A track comes as its root and path in the library, as the page plays it
// from p37lib; here it becomes the file's own path (files::file_for, the same
// roots and checks), since AVPlayer can't read p37lib. A track the page had
// no recording for comes without one, and the player passes it by.
//
// Elsewhere both commands are there (one list of commands for every
// system) and say no.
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
    volume: Option<f32>,
}

#[cfg(target_os = "ios")]
pub(crate) fn run(app: &tauri::AppHandle, cmd: &'static str, payload: serde_json::Value) -> Result<serde_json::Value, String> {
    use tauri::Manager;
    let Some(na) = app.try_state::<tauri_plugin_p37_native_audio::NativeAudio<tauri::Wry>>() else { return Err("the app's player isn't there".into()) };
    na.0.run_mobile_plugin::<serde_json::Value>(cmd, payload).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn p37_native_play(app: tauri::AppHandle, items: Vec<Item>, index: usize, position: f64, playing: bool) -> Result<(), String> {
    #[cfg(target_os = "ios")]
    {
        crate::blocking(move || {
            let list: Vec<serde_json::Value> = items.into_iter().map(|it| {
                let file = match (&it.root, &it.path) {
                    (Some(r), Some(p)) => crate::files::file_for(&app, r, p).ok().map(|f| f.to_string_lossy().into_owned()),
                    _ => None,
                };
                serde_json::json!({ "id": it.id, "kind": it.kind, "file": file, "title": it.title, "artist": it.artist,
                    "album": it.album, "seconds": it.seconds, "volume": it.volume })
            }).collect();
            run(&app, "play", serde_json::json!({ "items": list, "index": index, "position": position, "playing": playing })).map(|_| ())
        }).await
    }
    #[cfg(not(target_os = "ios"))]
    { let _ = (app, items, index, position, playing); Err("only in the iOS app".into()) }
}

// Where the player is (the item, how far in, playing or not, and its log
// lines), and it lets go: the page plays on from there.
#[tauri::command]
pub async fn p37_native_take(app: tauri::AppHandle) -> Result<serde_json::Value, String> {
    #[cfg(target_os = "ios")]
    { crate::blocking(move || run(&app, "take", serde_json::json!({}))).await }
    #[cfg(not(target_os = "ios"))]
    { let _ = app; Err("only in the iOS app".into()) }
}
