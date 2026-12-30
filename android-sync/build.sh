#!/usr/bin/env bash
# Build the installable Android 14+ APK from platform SDK only.
set -euo pipefail
: "${ANDROID_HOME:?Path to Android SDK}"
: "${JAVA_HOME:?Path to JDK 17+}"
: "${SIGNING_KEYSTORE:?Path to private signing keystore}"
: "${SIGNING_PASSWORD_FILE:?Path to private signing password file}"
ROOT="$(cd "$(dirname "$0")" && pwd)"
OUT="${1:-$ROOT/build}"
B="${ANDROID_BUILD_TOOLS:-$ANDROID_HOME/build-tools/35.0.0}"
A="$ANDROID_HOME/platforms/android-35/android.jar"
export PATH="$JAVA_HOME/bin:$PATH"
mkdir -p "$OUT/classes" "$OUT/dex"
export JAVA_HOME
"$JAVA_HOME/bin/javac" --release 11 -cp "$A" -d "$OUT/classes" $(find "$ROOT/src" -name '*.java')
"$JAVA_HOME/bin/jar" cf "$OUT/classes.jar" -C "$OUT/classes" .
"$B/d8" --min-api 34 --lib "$A" --output "$OUT/dex" "$OUT/classes.jar"
"$B/aapt2" compile --dir "$ROOT/res" -o "$OUT/res.zip"
"$B/aapt2" link -I "$A" --manifest "$ROOT/AndroidManifest.xml" -o "$OUT/unsigned.apk" --min-sdk-version 34 --target-sdk-version 35 "$OUT/res.zip"
(cd "$OUT/dex"; "$JAVA_HOME/bin/jar" uf "$OUT/unsigned.apk" classes.dex)
"$B/zipalign" -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
"$B/apksigner" sign --ks "$SIGNING_KEYSTORE" --ks-key-alias gymjourney-sync --ks-pass "file:$SIGNING_PASSWORD_FILE" --out "$OUT/GymJourney-Sync.apk" "$OUT/aligned.apk"
"$B/apksigner" verify --verbose "$OUT/GymJourney-Sync.apk"
"$B/aapt" dump badging "$OUT/GymJourney-Sync.apk" | sed -n '1,14p'
