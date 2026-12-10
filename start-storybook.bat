@echo off
cd /d "%~dp0"
title Soul Collector Storybook
echo Getting the latest game from GitHub...
git pull
netstat -ano | findstr /r /c:":6013 .*LISTENING" >nul
if not errorlevel 1 (
  echo.
  echo Storybook is ALREADY RUNNING. Opening it in your browser.
  echo It picks up the latest changes by itself. Press Ctrl+F5 in the browser if it looks stale.
  start "" http://localhost:6013
  timeout /t 6 >nul
  exit /b
)
call pnpm.cmd install
echo.
echo Starting Storybook. Keep this window open. Your browser will open in about a minute.
start "" /min cmd /c "timeout /t 60 >/dev/null & start http://localhost:6013"
cd /d "%~dp0apps\soul-collector"
call pnpm.cmd exec storybook dev -p 6013 --no-open
pause
