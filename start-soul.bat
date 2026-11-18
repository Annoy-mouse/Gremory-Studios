@echo off
rem Starts Soul's local UI (http://127.0.0.1:4747) from the newest engine/soul-tooling on GitHub.
rem It uses its own folder next to this repo (..\gremory-soul-ui), so your checkout here is never touched.
setlocal
cd /d "%~dp0"
title soul (Gremory Studios)

where node >nul 2>nul || (echo Node.js was not found. Install Node 22 or newer, then run this again. & goto :end)

echo Getting the newest soul from GitHub...
git fetch origin engine/soul-tooling || (echo Could not fetch from GitHub. Check your connection and sign-in, then run this again. & goto :end)

set "SOUL_DIR=%~dp0..\gremory-soul-ui"
if exist "%SOUL_DIR%\soul\cli.mjs" (
	git -C "%SOUL_DIR%" checkout -q --detach origin/engine/soul-tooling || goto :end
) else (
	git worktree add -q --detach "%SOUL_DIR%" origin/engine/soul-tooling || (echo Could not make the folder %SOUL_DIR%. & goto :end)
)

echo.
echo Soul is starting at http://127.0.0.1:4747  (close this window to stop it)
echo Edits made in this UI are saved in %SOUL_DIR%, not in your main checkout.
echo.
start "" "http://127.0.0.1:4747/"
node "%SOUL_DIR%\soul\ui\server.mjs"

:end
echo.
pause
