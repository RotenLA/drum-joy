@echo off
set "PATH=%SystemRoot%\System32;%SystemRoot%;%SystemRoot%\System32\WindowsPowerShell\v1.0;%SystemRoot%\System32\Wbem;%PATH%"
chcp 65001 >nul 2>nul
cd /d "%~dp0"

echo ==== 1/2 Configure + Build ====
if exist build\CMakeCache.txt del /f /q build\CMakeCache.txt
cmake -S . -B build -A x64 || goto :err
cmake --build build --config Release || goto :err

echo ==== 2/2 Copy result to dist ====
if not exist dist mkdir dist
copy /y "build\AeroGameChartTool_artefacts\Release\AeroGame Chart Tool.exe" "dist\" >nul || goto :err

echo.
echo DONE.
echo   App : %CD%\dist\AeroGame Chart Tool.exe
pause
exit /b 0

:err
echo.
echo BUILD FAILED. Please send the error text above.
pause
exit /b 1
