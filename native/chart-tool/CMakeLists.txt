# AeroGame chart export tool - native desktop app (JUCE 8 + CMake), standalone only.
# Everything it needs is in third_party/ (JUCE, WebView2 SDK); the tool UI is the
# prebuilt web bundle in ui/, embedded as binary data.
cmake_minimum_required(VERSION 3.22)
project(AeroGameChartTool VERSION 1.0.0 LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(TP "${CMAKE_CURRENT_SOURCE_DIR}/third_party")

if(WIN32)
  # FindWebView2.cmake looks for a Microsoft.Web.WebView2.* NuGet folder here
  set(JUCE_WEBVIEW2_PACKAGE_LOCATION "${TP}/webview2" CACHE PATH "WebView2 SDK location" FORCE)
  set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
endif()
if(APPLE)
  set(CMAKE_OSX_DEPLOYMENT_TARGET "11.0" CACHE STRING "Minimum macOS version")
endif()

add_subdirectory("${TP}/JUCE" JUCE EXCLUDE_FROM_ALL)

juce_add_gui_app(AeroGameChartTool
  PRODUCT_NAME "AeroGame Chart Tool"
  COMPANY_NAME "AeroBand"
  BUNDLE_ID "com.aeroband.charttool"
  NEEDS_WEB_BROWSER TRUE
  NEEDS_WEBVIEW2 TRUE)

juce_generate_juce_header(AeroGameChartTool)

target_sources(AeroGameChartTool PRIVATE
  Source/Main.cpp
  Source/MainComponent.cpp)

file(GLOB_RECURSE UI_FILES CONFIGURE_DEPENDS "${CMAKE_CURRENT_SOURCE_DIR}/ui/*")
if(NOT UI_FILES)
  message(FATAL_ERROR "ui/ is empty - the prebuilt tool UI is missing (see README)")
endif()
juce_add_binary_data(ChartToolUI SOURCES ${UI_FILES})

target_compile_definitions(AeroGameChartTool PRIVATE
  JUCE_WEB_BROWSER=1
  JUCE_USE_CURL=0
  JUCE_APPLICATION_NAME_STRING="$<TARGET_PROPERTY:AeroGameChartTool,JUCE_PRODUCT_NAME>"
  JUCE_APPLICATION_VERSION_STRING="$<TARGET_PROPERTY:AeroGameChartTool,JUCE_VERSION>")

if(WIN32)
  target_compile_definitions(AeroGameChartTool PRIVATE JUCE_USE_WIN_WEBVIEW2_WITH_STATIC_LINKING=1)
endif()
if(MSVC)
  target_compile_options(AeroGameChartTool PRIVATE /utf-8 /MP)
  target_compile_options(ChartToolUI PRIVATE /utf-8)
endif()

target_link_libraries(AeroGameChartTool
  PRIVATE
    ChartToolUI
    juce::juce_gui_extra
  PUBLIC
    juce::juce_recommended_config_flags
    juce::juce_recommended_lto_flags
    juce::juce_recommended_warning_flags)
