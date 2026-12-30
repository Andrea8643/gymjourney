#!/usr/bin/env bash
# Build an ARM64 iPhone app for personal signing. No Apple credentials or signing keys.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
OUTPUT="${1:-$ROOT/build}"
mkdir -p "$OUTPUT"
OUTPUT="$(cd "$OUTPUT" && pwd)"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
APP="$STAGE/Payload/GymJourney.app"
mkdir -p "$APP"
SDK="$(xcrun --sdk iphoneos --show-sdk-path)"
xcrun swiftc -swift-version 5 -parse-as-library "$ROOT/Sources/JourneyOrigin.swift" "$ROOT/Tests/OriginTests.swift" -o "$STAGE/origin-tests"
"$STAGE/origin-tests"
xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -target arm64-apple-ios16.0 -sdk "$SDK" -O -module-name GymJourney -framework UIKit -framework WebKit "$ROOT/Sources/JourneyOrigin.swift" "$ROOT/Sources/GymJourney.swift" -o "$APP/GymJourney"
cp "$ROOT/Info.plist" "$APP/Info.plist"
/usr/bin/plutil -lint "$APP/Info.plist"
/usr/bin/sips -z 120 120 "$ROOT/../apple-touch-icon.png" --out "$APP/AppIcon60x60@2x.png" >/dev/null
/usr/bin/sips -z 180 180 "$ROOT/../apple-touch-icon.png" --out "$APP/AppIcon60x60@3x.png" >/dev/null
chmod +x "$APP/GymJourney"
file "$APP/GymJourney"
xcrun lipo -archs "$APP/GymJourney" | grep -qw arm64
test ! -e "$APP/embedded.mobileprovision"
(cd "$STAGE" && /usr/bin/zip -qr "$OUTPUT/GymJourney-iOS.ipa" Payload)
unzip -tq "$OUTPUT/GymJourney-iOS.ipa"
shasum -a 256 "$OUTPUT/GymJourney-iOS.ipa" > "$OUTPUT/GymJourney-iOS.sha256"
cat "$OUTPUT/GymJourney-iOS.sha256"
