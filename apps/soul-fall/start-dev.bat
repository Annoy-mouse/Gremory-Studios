@echo off
rem Soul Fall: starts the local game server (7081), the game (3002) and Storybook (6013) in three windows.
rem Needs Node + pnpm, Python 3 and the math (git lfs install, then git lfs pull, once).
cd /d "%~dp0"

set "PY="
if exist ".\math-sdk\env\Scripts\python.exe" set "PY=.\math-sdk\env\Scripts\python.exe"
if not defined PY where py >nul 2>nul && set "PY=py -3"
if not defined PY where python >nul 2>nul && set "PY=python"
if not defined PY (
  echo Python 3 was not found. Install it from https://www.python.org/downloads/ and run this again.
  pause
  exit /b 1
)

%PY% -c "import zstandard" 2>nul || (
  echo Installing zstandard for the local game server ...
  %PY% -m pip install --user zstandard
)

start "Soul Fall RGS (7081)" cmd /k "%PY% scripts\local_rgs.py --tls-port 0"
start "Soul Fall game (3002)" cmd /k "pnpm exec vite dev --host --port 3002 --strictPort"
start "Soul Fall Storybook (6013)" cmd /k "pnpm exec storybook dev -p 6013 --no-open"

echo.
echo When the windows say they are ready, open:
echo   Game:      http://localhost:3002/?sessionID=local^&rgs_url=localhost:7081^&lang=en^&device=desktop
echo   Storybook: http://localhost:6013
echo.
pause
