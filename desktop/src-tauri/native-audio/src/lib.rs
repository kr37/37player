// The iOS and Android apps' own player. The Swift half
// (ios/Sources/NativeAudio/NativeAudioPlugin.swift) plays on iOS, the
// Kotlin one (android/src/main/java/NativeAudioPlugin.kt) on Android; this only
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
    #[cfg(mobile)]
    let b = b.js_init_script("window.__p37NativeAudio = true;".to_string());
    b
        .setup(|app, api| {
            #[cfg(target_os = "ios")]
            {
                let handle = api.register_ios_plugin(init_plugin_p37_native_audio)?;
                app.manage(NativeAudio(handle));
            }
            #[cfg(target_os = "android")]
            {
                let handle = api.register_android_plugin("com.player37.nativeaudio", "NativeAudioPlugin")?;
                app.manage(NativeAudio(handle));
            }
            #[cfg(not(any(target_os = "ios", target_os = "android")))]
            { let _ = (app, api); }
            Ok(())
        })
        .build()
}
