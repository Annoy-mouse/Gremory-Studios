@echo off
cd /d "%~dp0apps\soul-collector\math\soul\library\publish_files"
if not exist books_eternal_soul_collect.jsonl.zst.part00 (echo The two parts are not here. Nothing to do. & pause & exit /b)
echo Joining the Eternal rounds file...
copy /b /y books_eternal_soul_collect.jsonl.zst.part00 + books_eternal_soul_collect.jsonl.zst.part01 books_eternal_soul_collect.jsonl.zst >nul
for /f "skip=1 tokens=*" %%h in ('certutil -hashfile books_eternal_soul_collect.jsonl.zst SHA256') do (set HASH=%%h& goto :got)
:got
set HASH=%HASH: =%
if /i "%HASH%"=="17ffd7171a1771f7f42bdbe3878c77d3b03ac6317e52c809c42ebce49cb6773f" (
  echo Checksum matches. Removing the two parts.
  del books_eternal_soul_collect.jsonl.zst.part00 books_eternal_soul_collect.jsonl.zst.part01
  echo DONE: the final math files are complete.
) else (
  echo CHECKSUM DOES NOT MATCH: %HASH%
  echo The parts were kept. Tell Claude.
)
cd /d "%~dp0"
echo.
echo Getting the latest game from GitHub...
git pull
pause
