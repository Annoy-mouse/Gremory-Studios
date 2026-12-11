@echo off
setlocal
rem Soul Fall: one double-click to get the game and its math and start it.
rem   1. finds the gremory-engine folder (this file's folder, or asks for it)
rem   2. switches to the game/soul-fall branch and pulls it
rem   3. downloads the math (Git LFS, about 800 MB the first time) and checks it arrived
rem   4. installs the packages (pnpm) and starts the game, then opens it in the browser
rem Safe to run again any time: it only downloads what changed.

title Soul Fall setup
set "URL=http://localhost:3002/?sessionID=local&rgs_url=localhost:7081&lang=en&device=desktop"

rem ---- tools -------------------------------------------------------------
where git >nul 2>nul || (
  echo Git is not installed. Get it from https://git-scm.com/download/win and run this again.
  start "" "https://git-scm.com/download/win"
  goto :fail
)
git lfs version >nul 2>nul || (
  echo Git LFS is not installed. It downloads the game's math.
  echo Get it from https://git-lfs.com, install it, then run this again.
  start "" "https://git-lfs.com"
  goto :fail
)
where node >nul 2>nul || (
  echo Node.js is not installed. Get the LTS version from https://nodejs.org and run this again.
  start "" "https://nodejs.org"
  goto :fail
)

rem ---- the repo ----------------------------------------------------------
set "REPO="
for /f "delims=" %%R in ('git -C "%~dp0." rev-parse --show-toplevel 2^>nul') do set "REPO=%%R"
if not defined REPO if exist "%USERPROFILE%\gremory-engine\.git" set "REPO=%USERPROFILE%\gremory-engine"
if not defined REPO (
  echo Could not find your gremory-engine folder.
  set /p "REPO=Drag the gremory-engine folder into this window and press Enter: "
)
set "REPO=%REPO:"=%"
if not exist "%REPO%\.git" (
  echo "%REPO%" is not a Git folder.
  goto :fail
)
cd /d "%REPO%"
echo Using %CD%
echo.

rem ---- the branch --------------------------------------------------------
echo [1/4] Getting the game/soul-fall branch ...
git fetch origin game/soul-fall || goto :gitfail
for /f "delims=" %%B in ('git branch --show-current') do set "BRANCH=%%B"
if /i not "%BRANCH%"=="game/soul-fall" (
  git checkout game/soul-fall || (
    echo.
    echo Could not switch to game/soul-fall, usually because of unsaved changes on %BRANCH%.
    echo Commit or stash them ^(git stash^), then run this again.
    goto :fail
  )
)
git pull --ff-only origin game/soul-fall || goto :gitfail
echo.

rem ---- the math ----------------------------------------------------------
echo [2/4] Downloading the math (about 800 MB the first time, please wait) ...
git lfs install >nul
git lfs pull --include="apps/soul-fall/math/publish_files/*" || goto :gitfail
set "BOOK=apps\soul-fall\math\publish_files\books_base.jsonl.zst"
if not exist "%BOOK%" (
  echo The math is missing: %BOOK% was not found.
  goto :fail
)
for %%F in ("%BOOK%") do set "SIZE=%%~zF"
if %SIZE% LSS 1000000 (
  echo The math did not download: %BOOK% is only %SIZE% bytes, a Git LFS placeholder.
  echo Check your internet connection and run this again.
  goto :fail
)
echo The math is here.
echo.

rem ---- packages ----------------------------------------------------------
echo [3/4] Installing packages ...
where pnpm >nul 2>nul || call npm install -g pnpm || goto :fail
call pnpm install || goto :fail
echo.

rem ---- start -------------------------------------------------------------
echo [4/4] Starting Soul Fall. Three windows will open; the browser opens in about 45 seconds.
echo If the page is blank at first, wait for the game window to say ready and refresh.
start "" /min powershell -NoProfile -Command "Start-Sleep 45; Start-Process '%URL%'"
call "apps\soul-fall\start-dev.bat"
exit /b 0

:gitfail
echo.
echo A Git step failed (see the message above). Send a screenshot of this window to Jessica.
:fail
echo.
pause
exit /b 1
