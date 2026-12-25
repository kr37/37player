#!/bin/sh
# Builds the iOS app (debug) and puts it on the iPad or
# iPhone connected by cable, then starts it. `npx tauri ios run` builds too,
# but with Xcode 27 its last step fails ("Couldn't load -exportOptionsPlist"),
# so the app is installed from the .ipa with devicectl instead.
#
# Needs: Xcode selected (sudo xcode-select -s /Applications/Xcode.app/Contents/Developer),
# Rust from Homebrew's rustup with the aarch64-apple-ios target and llvm-tools,
# and the Apple team's ID in desktop/.ios-team (not in git) or APPLE_DEVELOPMENT_TEAM.
# The device must be unlocked. A device new to the team is registered once
# with xcodebuild's -allowProvisioningDeviceRegistration (docs/history/shell.md,
# "A bare iOS test").
#
#   desktop/ios-run.sh            the first device connected by cable
#   desktop/ios-run.sh <UDID>     that one (xcrun devicectl list devices)
set -e
cd "$(dirname "$0")"
export PATH="/opt/homebrew/opt/rustup/bin:$PATH"
[ -n "$APPLE_DEVELOPMENT_TEAM" ] || APPLE_DEVELOPMENT_TEAM="$(cat .ios-team)"
# Built as a d build is (shell 2.10.3): dev's newest page in it, and dev's
# pages (the "test" channel) to update to. P37_PAGE_BRANCH=main and
# P37_PAGE_CHANNEL=latest for main's, as an m build. The channel goes on as
# TAURI_P37_PAGE_CHANNEL: Tauri's build inside Xcode passes on only TAURI_…
# settings (without it the app followed main's pages, "latest").
# P37_PAGE_BRANCH set but empty: the page in this checkout (as android-run.sh).
export P37_PAGE_BRANCH="${P37_PAGE_BRANCH-dev}" TAURI_P37_PAGE_CHANNEL="${P37_PAGE_CHANNEL:-test}"
# The apps' own key for reading offerings (offering.rs), from the shell that
# runs this; as TAURI_…, which is all the build inside Xcode passes on.
export TAURI_P37_DRIVE_KEY="${GOOGLE_DRIVE_APPS_KEY:-}"
export APPLE_DEVELOPMENT_TEAM
DEVICE="$1"
if [ -z "$DEVICE" ]; then
  J="$(mktemp)"
  xcrun devicectl list devices --json-output "$J" > /dev/null
  DEVICE="$(node -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).result.devices.filter(x=>x.hardwareProperties&&x.hardwareProperties.reality==="physical"&&x.hardwareProperties.platform==="iOS"&&x.connectionProperties&&x.connectionProperties.transportType==="wired");if(!d.length){console.error("No iPad or iPhone connected by cable.");process.exit(1)}console.log(d[0].hardwareProperties.udid)' "$J")"
  rm -f "$J"
fi
npx tauri ios build --debug
OUT="$(mktemp -d)"
unzip -q "src-tauri/gen/apple/build/arm64/PujaPlayer.ipa" -d "$OUT"
xcrun devicectl device install app --device "$DEVICE" "$OUT/Payload/PujaPlayer.app"
xcrun devicectl device process launch --device "$DEVICE" --terminate-existing com.pujaplayer.app
rm -rf "$OUT"
