# AeroGame 谱面导出工具（JUCE + CMake 工程）

原生桌面程序用 JUCE 8，界面是内嵌的网页（Windows 为 WebView2，macOS 为系统 WebKit）。
谱面生成、伴奏合成、压缩打包都在界面里完成，原生部分只负责选文件夹和读写磁盘。
所有依赖都在 `third_party/`，构建时不联网。只生成独立程序，不含 VST / AU。

## 构建

| 平台 | 准备 | 命令 |
| --- | --- | --- |
| Windows 10/11 x64 | Visual Studio 2022 或更新版（勾选“使用 C++ 的桌面开发”，自带 CMake） | 双击或运行 `build.bat` |
| macOS 11+ | Xcode 命令行工具 + CMake（`brew install cmake`） | `./build.sh` |
| Linux | 见 `build.sh` 顶部的 apt 依赖 | `./build.sh` |

产物在 `dist/`：Windows 为 `dist\AeroGame Chart Tool.exe`（单文件，WebView2 静态链接；
Win10/11 自带 WebView2 运行时），macOS 为 `dist/AeroGame Chart Tool.app`。

## 功能

- **谱面导出**：选歌曲文件夹和导出文件夹，结果写到导出文件夹下的 `Result/`：

  ```text
  导出文件夹/Result/歌名/
    歌名.info.json     歌曲信息（单独文件）
    歌名.png           封面（单独文件，原曲没有封面时不导出）
    歌名.zip           歌名 - A/B/C - game.json 三份谱面 + 歌名_Single.mp3
  ```

- **XML 转 JSON**：选文件夹后遍历所有子文件夹，把每个 XML 就地转成 `原名 - A - game.json`，
  转换成功后删除原 XML。

## 目录

- `Source/Main.cpp` 窗口；`Source/MainComponent.*` WebView 与磁盘桥接
- `ui/` 预编译好的界面，编译时嵌入程序
- `third_party/JUCE`（AGPLv3/商业）、`third_party/webview2`（Microsoft WebView2 SDK）

界面源码在网页工程的 `tools/chart-tool/`（复用 `src/taiko` 的谱面算法），
在网页工程里运行 `bun run tool:package` 会重新生成整个离线工程包。

程序设置放在 `%APPDATA%\AeroGameChartTool`（macOS 为 `~/Library/AeroGameChartTool`）。
