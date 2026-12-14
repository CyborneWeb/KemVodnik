#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$APP_DIR/.." && pwd)"

if [ -z "${JAVA_HOME:-}" ]; then
  if [ -d "$REPO_ROOT/.build-tools/jdk-17" ]; then
    export JAVA_HOME="$REPO_ROOT/.build-tools/jdk-17"
  elif command -v java >/dev/null 2>&1; then
    export JAVA_HOME="$(dirname "$(dirname "$(readlink -f "$(command -v java)")")")"
  fi
fi
export ANDROID_HOME="${ANDROID_HOME:-$REPO_ROOT/.build-tools/android-sdk}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="${JAVA_HOME:+$JAVA_HOME/bin:}$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH"

APP_VERSION="$(node -p "require('$APP_DIR/package.json').version")"

# Default to ARM mobile architectures (covers 100% of real Android phones and halves build time & APK size).
# Override with: ARCHS="armeabi-v7a,arm64-v8a,x86,x86_64" ./build-apk.sh
ARCHS="${ARCHS:-arm64-v8a,armeabi-v7a}"

if [ ! -d "$APP_DIR/android" ]; then
  echo "==> Running expo prebuild for Android..."
  (cd "$APP_DIR" && npx expo prebuild --platform android --no-install)
fi

printf 'sdk.dir=%s\n' "$ANDROID_HOME" > "$APP_DIR/android/local.properties"

echo "==> Building release APK v${APP_VERSION} (architectures: $ARCHS)..."
cd "$APP_DIR/android"
./gradlew assembleRelease \
  -PreactNativeArchitectures="$ARCHS" \
  -Dorg.gradle.jvmargs="-Xmx4096m -XX:MaxMetaspaceSize=1024m"

SRC_APK="$APP_DIR/android/app/build/outputs/apk/release/app-release.apk"
OUT_APK="$APP_DIR/kemvodnik-${APP_VERSION}.apk"
cp "$SRC_APK" "$OUT_APK"

echo ""
echo "==> APK ready:"
ls -lh "$OUT_APK"
