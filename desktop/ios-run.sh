#!/bin/sh
# The ios branch: builds the iOS app (debug) and puts it on the iPad or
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
unzip -q "src-tauri/gen/apple/build/arm64/37 Player.ipa" -d "$OUT"
xcrun devicectl device install app --device "$DEVICE" "$OUT/Payload/37 Player.app"
xcrun devicectl device process launch --device "$DEVICE" --terminate-existing com.player37.app
rm -rf "$OUT"
