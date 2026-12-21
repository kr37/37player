# tao 0.37.2, patched for 37 Player

This is tao 0.37.2 as published on crates.io, with the change below, used by
the apps through `[patch.crates-io]` in `../../src-tauri/Cargo.toml`. It is
marked "37 Player's patch" in the code. Same version as the registry's, so
nothing else moves.

## 1. A link that starts the iOS app (shell 2.12.1)

`src/platform_impl/ios/app_state.rs`, `connect_scene`, and
`src/platform_impl/ios/scene.rs`, `opened_at_connect`: the links in the first
scene's connection options (`URLContexts` for a scheme of the app's own,
`userActivities` for a universal link) are sent as `Event::Opened`, after the
app is ready.

**Why:** with scenes, iOS hands a link that *starts* an app only in
`scene:willConnectToSession:options:`; `scene:openURLContexts:` and
`scene:continueUserActivity:` are called only for an app already running. tao
kept those options only for scenes after the first, so a link that started
the app never arrived (kr37's iPad, 21 Dec 2026: handed to the running app,
an offering's link showed its card; starting the app, it showed nothing).

Both sets are read as possibly nil (with `msg_send!`, not objc2's
`URLContexts()` and `userActivities()`, which panic on nil): on kr37's iPad,
iOS gave nil for them on a plain start, and shell 2.12.1 aborted at every
start that wasn't by a link (shell 2.12.2, 21 Dec 2026).

**When taking a newer tao:** see whether it does this itself; if so, this
copy can go.
