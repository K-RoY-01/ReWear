@echo off
setlocal EnableDelayedExpansion
title ReWear - create a handover bundle (no GitHub needed)

set "SRC=%~1"
if "%SRC%"=="" set "SRC=%CD%"

pushd "%SRC%" 2>nul
if errorlevel 1 (
  echo [X] Folder not found: "%SRC%"
  goto :fail
)
if not exist ".git" (
  echo [X] "%CD%" is not a git repository.
  echo     Run this from the ReWear project root, or pass the path:
  echo         make-sync-bundle.cmd "C:\Users\siman\Downloads\ReWear\rewear"
  goto :fail
)

echo [1/4] Project: %CD%
for /f "delims=" %%b in ('git rev-parse --abbrev-ref HEAD') do echo       branch: %%b
git status --porcelain | findstr /r "." >nul 2>&1
if not errorlevel 1 (
  echo.
  echo       WARNING: you have uncommitted changes.
  echo       A bundle only contains COMMITTED work - anything uncommitted
  echo       will NOT reach your teammate.
  choice /c YN /m "      Continue anyway"
  if errorlevel 2 goto :fail
)
echo.

echo [2/4] Writing the bundle to your Desktop ...
set "OUT=%USERPROFILE%\Desktop\rewear-sync.bundle"
if exist "%OUT%" del "%OUT%"
git bundle create "%OUT%" --all
if errorlevel 1 (
  echo [X] git bundle failed.
  goto :fail
)
echo.

echo [3/4] Checking the bundle ...
git bundle verify "%OUT%"
if errorlevel 1 (
  echo [X] The bundle did not verify - do not hand it over.
  goto :fail
)
echo.

echo [4/4] Done.
for %%F in ("%OUT%") do echo       file: %%~fF  (%%~zF bytes^)
echo.
echo ============================================================
echo  Give that ONE file to your teammate (USB, Google Drive, LAN).
echo.
echo  On HER computer, in a cmd window:
echo     git clone "C:\path\to\rewear-sync.bundle" C:\Users\%%USERNAME%%\Downloads\ReWear\rewear
echo     cd /d C:\Users\%%USERNAME%%\Downloads\ReWear\rewear
echo     npm ci
echo     cd backend ^&^& npm ci ^&^& copy .env.example .env ^&^& cd ..
echo     copy backend\.env.example backend\.env
echo     cd backend ^&^& .\node_modules\.bin\prisma.cmd generate ^&^& .\node_modules\.bin\prisma.cmd migrate deploy ^&^& npm run seed ^&^& cd ..
echo     npm run build
echo     cd backend ^&^& npm run dev
echo.
echo  Full details: SYNC-to-teammate.md
echo ============================================================
popd
if "%~2"=="/noPause" goto :eof
pause
goto :eof

:fail
echo.
echo Nothing was sent. Fix the problem above and run it again.
popd 2>nul
if "%~2"=="/noPause" exit /b 1
pause
exit /b 1
