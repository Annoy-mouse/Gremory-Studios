@echo off
cd /d "%~dp0"
start "Santa Paws RGS (7080)" cmd /k ".\math-sdk\env\Scripts\python.exe scripts\local_rgs.py"
start "Santa Paws game (6002)" cmd /k "pnpm exec vite dev --host --port 6002 --strictPort"
start "Santa Paws Storybook (6001)" cmd /k "pnpm exec storybook dev -p 6001 --no-open"
