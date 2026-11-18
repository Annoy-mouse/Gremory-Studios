@echo off
cd /d "%~dp0"
title Soul Collector Storybook
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-storybook.ps1"
pause
