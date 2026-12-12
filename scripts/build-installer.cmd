@echo off
rem Builds ReWear-complete-project.mjs from the current project tree.
rem
rem Double-click it, or run it from a Command Prompt:
rem     scripts\build-installer.cmd
rem     scripts\build-installer.cmd --keep-zip payload.zip
rem
rem Safe to run from any directory: it works from the folder it lives in.

setlocal
cd /d "%~dp0.."

where node >nul 2>&1
if errorlevel 1 (
  echo.
  echo   Node.js was not found on PATH.
  echo   Install Node.js 20 or newer from https://nodejs.org and run this again.
  echo.
  pause
  exit /b 1
)

for /f "tokens=*" %%v in ('node --version') do set NODE_VERSION=%%v
echo.
echo   ReWear - building the single-file installer
echo   Node %NODE_VERSION%  ^|  %CD%
echo.

node scripts\build-installer.mjs %*
set BUILD_EXIT=%ERRORLEVEL%

if not "%BUILD_EXIT%"=="0" (
  echo.
  echo   Build failed with exit code %BUILD_EXIT%.
  echo.
  pause
  exit /b %BUILD_EXIT%
)

echo.
echo   Done. Send ReWear-complete-project.mjs to whoever needs it.
echo   They run:  node ReWear-complete-project.mjs
echo.
pause
exit /b 0
