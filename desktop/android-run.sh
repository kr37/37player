#!/bin/sh
# Builds the Android app (debug, for arm64 phones) and puts it on the phone
# connected by USB, then starts it. Not signed for release: a phone takes it
# only by USB, and Android keeps the app's data across these installs
# (docs/notes/desktop-app.md, "What differs on each system").
#
# Needs: Android Studio (its JDK is used), the Android SDK in
# ~/Library/Android/sdk (or ANDROID_HOME) with an NDK and platform-tools,
# Rust from Homebrew's rustup with the aarch64-linux-android target, and
# desktop/node_modules (npm ci in desktop/). On the phone: Developer options →
# USB debugging, and "Allow" for this computer the first time.
#
#   desktop/android-run.sh                 dev's newest page in it, as a d build
#   P37_PAGE_BRANCH= desktop/android-run.sh   this checkout's 37-player.html
#   desktop/android-run.sh <serial>        that phone (adb devices), if several
#
# Installing over a running PujaPlayer restarts it: a playing track stops and
# an import is cut off (and should carry on or say so when it starts again).
set -e
cd "$(dirname "$0")"
SDK="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export ANDROID_HOME="$SDK"
[ -n "$JAVA_HOME" ] || export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
[ -n "$NDK_HOME" ] || export NDK_HOME="$(ls -d "$SDK"/ndk/* 2>/dev/null | tail -1)"
[ -d "$NDK_HOME" ] || { echo "No NDK in $SDK/ndk: install one from Android Studio's SDK Manager (SDK Tools → NDK)."; exit 1; }
export PATH="/opt/homebrew/opt/rustup/bin:$SDK/platform-tools:$PATH"
[ -z "$1" ] || export ANDROID_SERIAL="$1"
# As ios-run.sh: dev's newest page, and dev's pages (the "test" channel) to
# update to; P37_PAGE_BRANCH=main and P37_PAGE_CHANNEL=latest as an m build;
# P37_PAGE_BRANCH set but empty for the page in this checkout.
export P37_PAGE_BRANCH="${P37_PAGE_BRANCH-dev}" TAURI_P37_PAGE_CHANNEL="${P37_PAGE_CHANNEL:-test}"
# The apps' own key for reading offerings (offering.rs): from the shell that
# runs this, never from the repository. Without it the app is built all the
# same and offers the browser for an offering.
export TAURI_P37_DRIVE_KEY="${GOOGLE_DRIVE_APPS_KEY:-}"
[ "$(adb get-state 2>/dev/null)" = device ] || { echo "No phone: plug it in with USB debugging on, and allow this computer on the phone (adb devices lists it)."; exit 1; }
npx tauri android build --debug --apk --target aarch64
adb install -r src-tauri/gen/android/app/build/outputs/apk/universal/debug/app-universal-debug.apk
adb shell am start -n com.pujaplayer.app/.MainActivity
