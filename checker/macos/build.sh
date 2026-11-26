#!/bin/sh
set -eu
cd "$(dirname "$0")"
app="build/TayoChecker.app"
mkdir -p "$app/Contents/MacOS"
swiftc main.swift Observations.swift -O -o "$app/Contents/MacOS/TayoChecker"
"$app/Contents/MacOS/TayoChecker" --self-test
cat > "$app/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>app.tayo.checker</string>
<key>CFBundleExecutable</key><string>TayoChecker</string>
<key>CFBundleName</key><string>TayoChecker</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleVersion</key><string>1</string>
<key>CFBundleShortVersionString</key><string>0.1.0</string>
</dict></plist>
PLIST
if [ -n "${TAYO_APPLE_SIGN_IDENTITY:-}" ]; then
  codesign --force --options runtime --timestamp --sign "$TAYO_APPLE_SIGN_IDENTITY" "$app"
fi
ditto -c -k --keepParent "$app" build/TayoChecker-mac.zip
if [ -n "${TAYO_NOTARY_PROFILE:-}" ]; then
  xcrun notarytool submit build/TayoChecker-mac.zip --keychain-profile "$TAYO_NOTARY_PROFILE" --wait
  xcrun stapler staple "$app"
  ditto -c -k --keepParent "$app" build/TayoChecker-mac.zip
fi
