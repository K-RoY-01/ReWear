@echo off
setlocal EnableDelayedExpansion
title ReWear - apply outfit preview garment
echo ============================================================
echo  ReWear : outfit preview garment  (commit cd692db)
echo ============================================================
echo.

set "ZIP=%~1"
if "%ZIP%"=="" set "ZIP=rewear-outfit-preview-garment.zip"
set "DEST=%~2"
if "%DEST%"=="" set "DEST=%CD%"

if not exist "%ZIP%" (
  echo [X] Cannot find "%ZIP%".
  echo     Put this .cmd next to the zip, or run:
  echo         install-outfit-preview-garment.cmd "C:\path\to\zip" "C:\path\to\rewear"
  goto :fail
)

pushd "%DEST%" 2>nul
if errorlevel 1 (
  echo [X] Project folder "%DEST%" does not exist.
  goto :fail
)
if not exist "package.json" (
  echo [X] "%DEST%" does not look like the ReWear project root - no package.json.
  popd
  goto :fail
)
if not exist "backend\package.json" (
  echo [X] Missing backend\package.json in "%DEST%".
  popd
  goto :fail
)
echo [1/6] Project root : %CD%
echo.

if exist ".git" (
  git rev-parse --is-inside-work-tree >nul 2>&1 && (
    for /f "delims=" %%b in ('git rev-parse --abbrev-ref HEAD') do echo       branch : %%b
    git status --porcelain | findstr /r "." >nul 2>&1 && (
      echo       WARNING: working tree has uncommitted changes.
      echo       The zip replaces whole files and will overwrite them.
      choice /c YN /m "      Continue anyway"
      if errorlevel 2 goto :fail
    )
  )
) else (
  echo       Note: not a git repo - no easy rollback. Make a copy first.
)
echo.

echo [2/6] Extracting over the project root ...
tar -xf "%ZIP%" -C "%DEST%"
if errorlevel 1 (
  echo [X] Extraction failed. On Windows 10 1803+ 'tar' handles .zip.
  echo     Otherwise run: powershell -command "Expand-Archive '%ZIP%' -DestinationPath '%DEST%' -Force"
  popd
  goto :fail
)

set "MISSING=0"
for %%F in (
  "src\types\index.ts"
  "src\services\outfit.service.ts"
  "src\features\clothing-analysis\AnalyzerResultPage.tsx"
  "src\features\outfit-recommender\OutfitRecommenderPage.tsx"
  "src\features\outfit-recommender\OutfitDetailPage.tsx"
  "backend\src\types\api.ts"
  "backend\src\services\outfit.service.ts"
  "backend\src\validators\outfit.validators.ts"
  "tests\outfit-pending-item.test.ts"
  "docs\TESTING.md"
  "README.md"
) do (
  if not exist "%%~F" (
    echo [X] Missing after extraction: %%~F
    set "MISSING=1"
  )
)
if "!MISSING!"=="1" (
  popd
  goto :fail
)

findstr /c:"PENDING_ITEM_PREFIX" "src\types\index.ts" >nul || (echo [X] src\types\index.ts is not the new version. & popd & goto :fail)
findstr /c:"asWardrobeItem" "src\services\outfit.service.ts" >nul || (echo [X] src\services\outfit.service.ts is not the new version. & popd & goto :fail)
findstr /c:"Preview outfits with this item" "src\features\clothing-analysis\AnalyzerResultPage.tsx" >nul || (echo [X] AnalyzerResultPage.tsx is not the new version. & popd & goto :fail)
findstr /c:"selectableIds" "backend\src\services\outfit.service.ts" >nul || (echo [X] backend outfit.service.ts is not the new version. & popd & goto :fail)
echo       all 11 files present and every marker matched.
echo.

echo [3/6] Dependencies ...
if not exist "node_modules" (
  call npm ci
  if errorlevel 1 goto :fail
) else (
  echo       frontend node_modules already present - skipping npm ci
)
pushd backend
if not exist "node_modules" (
  call npm ci
  if errorlevel 1 (popd & goto :fail)
) else (
  echo       backend node_modules already present - skipping npm ci
)
echo.

echo [4/6] Prisma client ...
if exist "node_modules\.bin\prisma.cmd" (
  call "node_modules\.bin\prisma.cmd" generate
) else (
  call npx prisma generate
)
if errorlevel 1 (popd & goto :fail)
echo.

echo [5/6] Typecheck ...
call npm run typecheck
if errorlevel 1 (echo [X] Backend typecheck failed. & popd & goto :fail)
popd
call npm run typecheck
if errorlevel 1 (echo [X] Frontend typecheck failed. & goto :fail)
echo.

echo [6/6] Tests and builds ...
call npx vitest run tests/outfit-pending-item.test.ts
if errorlevel 1 (echo [X] The new tests failed. & goto :fail)
echo.
call npm test
echo.
echo       Expect: 21 test files / 104 tests. Anything less means a stale file.
echo.
call npm run build
if errorlevel 1 (echo [X] Frontend build failed. & goto :fail)
pushd backend
call npm run build
if errorlevel 1 (echo [X] Backend build failed. & popd & goto :fail)
popd
echo.

echo ============================================================
echo  DONE. Nothing to migrate - this feature touches no DB table.
echo.
echo  Start the app in two windows:
echo     start "ReWear API" cmd /k "cd /d %CD%\backend && npm run dev"
echo     start "ReWear Web" cmd /k "cd /d %CD% && npm run dev"
echo.
echo  Then open http://localhost:5173 , sign in rahim@rewear.app / rewear123 ,
echo  go to /app/analyzer , analyze a garment, and click
echo  "Preview outfits with this item" on the result page.
echo ============================================================
popd
if "%~3"=="/noPause" goto :eof
pause
goto :eof

:fail
echo.
echo FAILED - nothing else was changed. To roll back:
echo     git checkout -- .
popd 2>nul
if "%~3"=="/noPause" exit /b 1
pause
exit /b 1
