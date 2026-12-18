#!/usr/bin/env bash
# Builds the Android app without Android Studio.
# Needs (Debian/Ubuntu): aapt apksigner zipalign dalvik-exchange libandroid-23-java and a JDK.
# Usage: KEYSTORE=/path/filmelo.jks KEY_PASS=... ./build.sh      (never commit the keystore)
set -euo pipefail
cd "$(dirname "$0")"
JAR=${ANDROID_JAR:-/usr/share/java/com.android.android-23.jar}
OUT=$(mktemp -d); trap 'rm -rf "$OUT"' EXIT
mkdir -p "$OUT/gen" "$OUT/classes"
aapt package -f -m -J "$OUT/gen" -M AndroidManifest.xml -S res -I "$JAR" -F "$OUT/app.apk"
javac -nowarn -source 8 -target 8 -encoding UTF-8 -bootclasspath "$JAR" -d "$OUT/classes" "$OUT"/gen/com/filmelo/cms/R.java src/com/filmelo/cms/*.java
dalvik-exchange --dex --min-sdk-version=23 --output="$OUT/classes.dex" "$OUT/classes"
(cd "$OUT" && aapt add app.apk classes.dex >/dev/null)
zipalign -f -p 4 "$OUT/app.apk" "$OUT/aligned.apk"
DEST=../../frontend/public/app/Filmelo.apk
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEY_PASS --min-sdk-version 23 --out "$DEST" "$OUT/aligned.apk"
rm -f "$DEST.idsig"; apksigner verify --min-sdk-version 23 --print-certs "$DEST" | head -2; ls -l "$DEST"
