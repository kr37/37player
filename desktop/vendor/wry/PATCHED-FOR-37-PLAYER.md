# wry 0.57.1, patched for 37 Player

This is wry 0.57.1 as published on crates.io, with the changes below, used by
the desktop app through `[patch.crates-io]` in `../../src-tauri/Cargo.toml`.
Each is marked "37 Player's patch" in the code. Also added to `Cargo.toml`:
objc2-foundation's `NSOperation` and `NSNotification` features, and
objc2-app-kit's `block2`, which they need.

## 1. Answers to WebKit on the main thread (shell 2.5.8)

`src/wkwebview/class/url_scheme_handler.rs`: a custom-protocol answer is
handed to WebKit on the main thread, from whichever thread it is sent. wry's
own responder (now the closure `answer`) is unchanged; the new `responder`
calls it directly on the main thread, or queues it there with
`NSOperationQueue::mainQueue().addOperationWithBlock`.

**Why:** answered from another thread (Tauri's async command replies come from
tokio workers; 37 Player's p37lib server answered from its own threads),
WebKit could stop a task on the main thread between wry's
`check_task_is_valid` and `didReceiveResponse`. It then raised, and
`objc2::exception::catch` could not contain it: the app aborted with "panic in
a function that cannot unwind" (macOS 12.7.6, x86_64, reports
2026-11-20-050726 and 2026-11-20-061426 in kr37/37player-reports, symbolized
with the build's dSYM). wry 0.57.3 has the same code; pull request #1856 on
wry makes the same fix.

## 2. WebKit's file picker as a sheet (shell 2.8.1)

`src/wkwebview/class/wry_web_view_ui_delegate.rs`, `run_file_upload_panel`:
the open panel is begun as a sheet on the webview's window
(`beginSheetModalForWindow`) and the method returns at once. wry showed it
with `runModal()`, an app-wide modal loop run inside WebKit's own callback
until the panel closed. With recordings being received, a choice never
reached the page, and once the window took no clicks after Cancel (kr37's
MacBook, reports 2026-12-02-224444, -224846 and -225234). Safari shows its
picker as a sheet too.

WebKit's completion handler must be called exactly once: let go uncalled,
WebKit raises NSInternalInconsistencyException, which aborts the app from
Rust; a second call is ignored. `OpenPanelAnswer` gives it once, whichever
comes first: a choice, Cancel, the window closing under the sheet (a watch
on `NSWindowWillCloseNotification`, which also ends the sheet), or its own
drop. With no window to hang a sheet on, `runModal()` as before.

## 3. Request bodies read 1 MB at a time, to their end, and timed (shell 2.8.1)

`src/wkwebview/class/url_scheme_handler.rs`: a body that WebKit gives as a
stream is read 1 MB at a time until `read` says 0 (the end). wry read 128
bytes at a time while `hasBytesAvailable`: 65,536 reads on the main thread
for each 8 MB piece 37 Player writes, and "nothing available yet" isn't the
end. A read that fails (-1) adds the header `p37-body-incomplete: 1`, which
the shell's `fs_write` refuses rather than writing a short piece. The time
the read took goes in `p37-body-read-us`, for the shell's count of how long
writes take (files.rs, `WriteTimes`).

## Leaving it

When a wry release answers on the main thread itself, shows the picker as a
sheet and reads bodies in big pieces, remove the `[patch.crates-io]` entry
and this folder. Until then, carry these changes to a newer wry: copy the
new release here, then make the three changes again where the code is marked.
