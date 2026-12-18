#!/usr/bin/env bash
set -euo pipefail

# NisVoice — One-Step macOS iOS Build Script
# Usage:
#   bash scripts/build-ios.sh --simulator   # Unsigned iOS Simulator build (no Apple Dev Team needed)
#   IOS_TEAM_ID=YOURTEAMID bash scripts/build-ios.sh   # Signed .xcarchive + .ipa export

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "Error: iOS builds require macOS with Xcode installed."
  exit 1
fi

MODE="${1:-release}"

if [[ ! -d "node_modules" ]]; then
  npm ci
fi

# Build offline static export (out/) and sync Capacitor 9 SPM plugins
npm run build
npx cap sync ios

if [[ "$MODE" == "--simulator" ]]; then
  xcodebuild \
    -project ios/App/App.xcodeproj \
    -scheme App \
    -configuration Release \
    -destination 'generic/platform=iOS Simulator' \
    CODE_SIGNING_ALLOWED=NO \
    build
  echo "iOS Simulator build succeeded."
  exit 0
fi

ARCHIVE_PATH="ios/build/NisVoice.xcarchive"
EXPORT_PATH="ios/build/ipa"
TEAM_ARG=()
if [[ -n "${IOS_TEAM_ID:-}" ]]; then
  TEAM_ARG=("DEVELOPMENT_TEAM=${IOS_TEAM_ID}")
fi

xcodebuild \
  -project ios/App/App.xcodeproj \
  -scheme App \
  -configuration Release \
  -destination 'generic/platform=iOS' \
  -archivePath "$ARCHIVE_PATH" \
  "${TEAM_ARG[@]}" \
  -allowProvisioningUpdates \
  archive

xcodebuild \
  -exportArchive \
  -archivePath "$ARCHIVE_PATH" \
  -exportPath "$EXPORT_PATH" \
  -exportOptionsPlist ios/ExportOptions.plist \
  -allowProvisioningUpdates

echo "Signed iOS IPA exported to: $EXPORT_PATH"
