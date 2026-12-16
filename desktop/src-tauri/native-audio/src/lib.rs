// The iOS app's own player (the ios branch). The Swift half
// (ios/Sources/NativeAudio/NativeAudioPlugin.swift) plays; this only
// registers it and hands the shell a way to call it.
use tauri::plugin::{Builder, PluginHandle, TauriPlugin};
use tauri::{Manager, Runtime};

#[cfg(target_os = "ios")]
tauri::ios_plugin_binding!(init_plugin_p37_native_audio);

/// The Swift plugin, for the shell's calls (`run_mobile_plugin`).
pub struct NativeAudio<R: Runtime>(pub PluginHandle<R>);

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    let b = Builder::new("p37-native-audio");
    // Before any of the page's scripts: the page's main player is this
    // player (the page's `iosNativeElement`), which it must know as it
    // starts, before it can ask the shell anything.
    #[cfg(target_os = "ios")]
    let b = b.js_init_script("window.__p37NativeAudio = true;".to_string());
    b
        .setup(|app, api| {
            #[cfg(target_os = "ios")]
            {
                let handle = api.register_ios_plugin(init_plugin_p37_native_audio)?;
                app.manage(NativeAudio(handle));
            }
            #[cfg(not(target_os = "ios"))]
            { let _ = (app, api); }
            Ok(())
        })
        .build()
}
