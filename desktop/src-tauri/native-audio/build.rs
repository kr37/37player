// The Swift package in ios/ is built and linked for iOS, the Gradle
// library in android/ for Android. No commands of its
// own for the page: the shell calls the plugin (run_mobile_plugin).
const COMMANDS: &[&str] = &[];
fn main() {
    tauri_plugin::Builder::new(COMMANDS).ios_path("ios").android_path("android").build();
}
