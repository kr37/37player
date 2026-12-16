// The Swift package in ios/ is built and linked for iOS. No commands of its
// own for the page: the shell calls the plugin (run_mobile_plugin).
const COMMANDS: &[&str] = &[];
fn main() {
    tauri_plugin::Builder::new(COMMANDS).ios_path("ios").build();
}
