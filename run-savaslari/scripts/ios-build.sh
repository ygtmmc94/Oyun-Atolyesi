#!/bin/sh
set -eu
ROOT=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
SCHEME=${1:-RunSavaslari}
MODE=${2:-simulator}
case "$SCHEME" in RunSavaslari|MatematikKosusu) ;; *) echo 'Hedef: RunSavaslari veya MatematikKosusu' >&2; exit 2;; esac
if [ -d /Applications/Xcode.app/Contents/Developer ]; then
  DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
  export DEVELOPER_DIR
fi
if ! xcrun --find xcodebuild >/dev/null 2>&1; then
  echo 'Derleme yapılamadı: Tam Xcode ve iOS platformu kurulmalı. Kaynak proje IPA değildir.' >&2
  exit 3
fi
case "$MODE" in
 simulator)
  xcodebuild -project "$ROOT/ios/RunSavaslari.xcodeproj" -scheme "$SCHEME" -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath "$ROOT/ios/build" CODE_SIGNING_ALLOWED=NO build
  ;;
 unsigned-device)
  xcodebuild -project "$ROOT/ios/RunSavaslari.xcodeproj" -scheme "$SCHEME" -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' -derivedDataPath "$ROOT/ios/build-device" CODE_SIGNING_ALLOWED=NO build
  echo 'İmzasız .app derlendi. Bu çıktı imzalama olmadan iPhone’a kurulamaz.'
  ;;
 archive)
  : "${RUNE_APPLE_TEAM:?Önce RUNE_APPLE_TEAM değerini kendi Apple geliştirme takımınla belirle.}"
  xcodebuild -project "$ROOT/ios/RunSavaslari.xcodeproj" -scheme "$SCHEME" -configuration Release -destination 'generic/platform=iOS' -archivePath "$ROOT/ios/build/$SCHEME.xcarchive" DEVELOPMENT_TEAM="$RUNE_APPLE_TEAM" archive
  ;;
 *) echo 'Mod: simulator, unsigned-device veya archive' >&2; exit 2;;
esac
