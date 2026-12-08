#!/usr/bin/env bash
# AeroGame Chart Tool - macOS / Linux build (JUCE + CMake).
# macOS: Xcode command line tools + CMake.  Linux (Debian/Ubuntu):
#   sudo apt install cmake g++ pkg-config libgtk-3-dev libwebkit2gtk-4.1-dev \
#     libfreetype-dev libfontconfig1-dev libx11-dev libxrandr-dev \
#     libxinerama-dev libxcursor-dev libxext-dev
# Usage: ./build.sh [Release|Debug]
set -euo pipefail
cd "$(dirname "$0")"
CONFIG="${1:-Release}"
# Finder/GUI shells often miss Homebrew and CMake.app on PATH - add the usual places
for d in /opt/homebrew/bin /usr/local/bin "/Applications/CMake.app/Contents/bin" "$HOME/Applications/CMake.app/Contents/bin"; do
  [ -d "$d" ] && case ":$PATH:" in *":$d:"*) ;; *) PATH="$d:$PATH" ;; esac
done
export PATH
command -v cmake >/dev/null || { echo "[ChartTool] cmake not found - install with: brew install cmake  (or CMake.app from cmake.org)"; exit 1; }
JOBS="$( (command -v nproc >/dev/null && nproc) || sysctl -n hw.ncpu 2>/dev/null || echo 4)"

cmake -S . -B build -DCMAKE_BUILD_TYPE="$CONFIG"
cmake --build build --config "$CONFIG" -j "$JOBS"

mkdir -p dist
ART="build/AeroGameChartTool_artefacts/$CONFIG"
[ -d "$ART" ] || ART="build/AeroGameChartTool_artefacts"
if [ -d "$ART/AeroGame Chart Tool.app" ]; then
  rm -rf "dist/AeroGame Chart Tool.app"; cp -R "$ART/AeroGame Chart Tool.app" dist/
  echo "[ChartTool] OK: dist/AeroGame Chart Tool.app"
else
  cp "$ART/AeroGame Chart Tool" dist/
  echo "[ChartTool] OK: dist/AeroGame Chart Tool"
fi
