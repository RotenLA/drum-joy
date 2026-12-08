#!/usr/bin/env bash
# Assembles the self-contained offline source package: native app + JUCE +
# WebView2 SDK + prebuilt UI.
# Usage: native/chart-tool/tools/package.sh <out.zip>      (run from the project root)
set -euo pipefail
OUT="$(realpath -m "${1:?out zip}")"
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
SRC="$ROOT/native/chart-tool"
JUCE_TAG=8.0.16-security
WV2_VER=1.0.4314.35
DL=/tmp/ct-dl; STAGE=/tmp/ct-stage; PKG="$STAGE/AeroGameChartTool"
mkdir -p "$DL"; rm -rf "$STAGE"; mkdir -p "$PKG/third_party/webview2"

[ -f "$DL/juce.zip" ] || curl -sfL -o "$DL/juce.zip" "https://github.com/juce-framework/JUCE/archive/refs/tags/$JUCE_TAG.zip"
[ -f "$DL/wv2.nupkg" ] || curl -sfL -o "$DL/wv2.nupkg" "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$WV2_VER/microsoft.web.webview2.$WV2_VER.nupkg"

# JUCE: modules + CMake support only (no examples / extras apps)
rm -rf "$DL/juce" && mkdir "$DL/juce" && unzip -q "$DL/juce.zip" -d "$DL/juce"
J="$DL/juce/JUCE-$JUCE_TAG"; mkdir -p "$PKG/third_party/JUCE/extras"
cp -R "$J/modules" "$J/CMakeLists.txt" "$J/LICENSE.md" "$J/README.md" "$PKG/third_party/JUCE/"
cp -R "$J/extras/Build" "$PKG/third_party/JUCE/extras/"

# WebView2 SDK as an unpacked NuGet folder (FindWebView2.cmake layout)
W="$PKG/third_party/webview2/Microsoft.Web.WebView2.$WV2_VER"; mkdir -p "$W"
unzip -q "$DL/wv2.nupkg" "build/native/*" "LICENSE.txt" -d "$W" 2>/dev/null || unzip -q "$DL/wv2.nupkg" "build/native/*" -d "$W"
rm -rf "$W/build/native/arm64" "$W/build/native/x86"

# native app sources + prebuilt UI
cp "$SRC/CMakeLists.txt" "$SRC/build.bat" "$SRC/build.sh" "$SRC/README.md" "$PKG/"
cp -R "$SRC/Source" "$PKG/"
( cd "$ROOT" && CHART_TOOL_UI_OUT="$PKG/ui" bunx vite build --config tools/chart-tool/vite.config.ts >/dev/null )
sed -i "s/\r\?$/\r/" "$PKG/build.bat"
chmod +x "$PKG/build.sh"

find "$PKG" -name .git -prune -exec rm -rf {} + ; find "$PKG" -name .DS_Store -delete
mkdir -p "$(dirname "$OUT")"; rm -f "$OUT"; ( cd "$STAGE" && zip -qr "$OUT" AeroGameChartTool )
echo "$OUT"
