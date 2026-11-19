@echo off
cd /d "%~dp0"
start "Soul Collector RGS (7081)" cmd /k ".\math-sdk\env\Scripts\python.exe scripts\local_rgs.py"
start "Soul Collector game (3002)" cmd /k "pnpm exec vite dev --host --port 3002 --strictPort"
start "Soul Collector Storybook (6013)" cmd /k "pnpm exec storybook dev -p 6013 --no-open"
