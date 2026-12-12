#!/bin/sh
# Builds dist/android/OpenFamily.apk from the repository root.
#
# With ANDROID_KEYSTORE_BASE64 set (plus ANDROID_KEYSTORE_PASSWORD,
# ANDROID_KEY_ALIAS and ANDROID_KEY_PASSWORD), the APK is release-signed with
# that permanent key, so a new APK installs over the old one and keeps the
# app's settings. Without it, the APK is debug-signed with a throwaway key, as
# before (fine for a first install; Android refuses it as an update).
# Nothing here prints a secret.
set -eu

cd "$(dirname "$0")"
if [ -n "${ANDROID_KEYSTORE_BASE64:-}" ]; then
    keystore="${RUNNER_TEMP:-${TMPDIR:-/tmp}}/openfamily-release.jks"
    trap 'rm -f "$keystore"' EXIT
    printf '%s' "$ANDROID_KEYSTORE_BASE64" | base64 -d > "$keystore"
    ANDROID_KEYSTORE_FILE="$keystore"
    export ANDROID_KEYSTORE_FILE
    sh ./gradlew assembleRelease --no-daemon
    built=app/build/outputs/apk/release/app-release.apk
else
    sh ./gradlew assembleDebug --no-daemon
    built=app/build/outputs/apk/debug/app-debug.apk
fi
mkdir -p ../../dist/android
cp "$built" ../../dist/android/OpenFamily.apk
echo "Built dist/android/OpenFamily.apk ($( [ -n "${ANDROID_KEYSTORE_BASE64:-}" ] && echo release-signed || echo debug-signed ))"
