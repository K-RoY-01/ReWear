@echo off
rem ---------------------------------------------------------------------------
rem  ReWear — full project backup
rem
rem  Writes three files to a folder on the Desktop:
rem    source.zip        the project (code, docs, .env) without node_modules/dist
rem    history.bundle    the git history, restorable with "git clone history.bundle"
rem    database.sql      a pg_dump of the PostgreSQL database
rem
rem  Usage:  backup-project.cmd [ReWearFolder] [BackupName]
rem  Run with no arguments if the project is in Downloads\ReWear.
rem ---------------------------------------------------------------------------
setlocal enabledelayedexpansion

set "REPO=%~1"
if "%REPO%"=="" set "REPO=%USERPROFILE%\Downloads\ReWear"
set "NAME=%~2"
if "%NAME%"=="" set "NAME=rewear-backup"
set "OUT=%USERPROFILE%\Desktop\%NAME%"

if not exist "%REPO%\rewear" (
  echo Cannot find "%REPO%\rewear".
  echo Tell the script where the project is:  backup-project.cmd C:\path\to\ReWear
  exit /b 1
)

if not exist "%OUT%" mkdir "%OUT%"

echo [1/3] Source code and docs ...
rem node_modules and dist are excluded on purpose: "npm install" and "npm run build"
rem recreate them, and together they are far larger than the source itself.
tar -a -c -f "%OUT%\source.zip" --exclude=*/node_modules/* --exclude=*/dist/* -C "%REPO%" rewear
if errorlevel 1 (
  echo     FAILED. Nothing else was written.
  exit /b 1
)

echo [2/3] Git history ...
if exist "%REPO%\rewear\.git" (
  git -C "%REPO%\rewear" bundle create "%OUT%\history.bundle" --all
) else (
  echo     No .git folder, skipped. ^(The project is not under version control here.^)
)

echo [3/3] Database ...
set "DUMPURL="
if exist "%REPO%\rewear\backend\.env" (
  for /f "usebackq tokens=1,* delims==" %%A in (`findstr /b "DATABASE_URL=" "%REPO%\rewear\backend\.env"`) do set "DUMPURL=%%B"
)
if "!DUMPURL!"=="" (
  echo     No DATABASE_URL in backend\.env, skipped.
) else (
  where pg_dump >nul 2>nul
  if errorlevel 1 (
    echo     pg_dump is not on PATH, skipped. Add PostgreSQL\bin to PATH to include the database.
  ) else (
    pg_dump --dbname="!DUMPURL!" --file="%OUT%\database.sql"
    if errorlevel 1 echo     pg_dump reported a problem. Check the password in backend\.env.
  )
)

echo.
echo Backup written to: %OUT%
echo ---------------------------------------------
dir /b "%OUT%"
echo ---------------------------------------------
echo Copy this folder somewhere off this computer ^(USB drive or cloud^).
exit /b 0
