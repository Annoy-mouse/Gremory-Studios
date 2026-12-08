@echo off
rem Joins the two halves of the Eternal rounds file and checks it against FINAL.md.
cd /d "%~dp0apps\soul-collector\math\soul\library\publish_files"
if not exist books_eternal_soul_collect.jsonl.zst.partaa (
  echo The two part files are not here. Nothing to do.
  pause
  exit /b
)
copy /b /y books_eternal_soul_collect.jsonl.zst.partaa+books_eternal_soul_collect.jsonl.zst.partab books_eternal_soul_collect.jsonl.zst >nul
certutil -hashfile books_eternal_soul_collect.jsonl.zst SHA256 | findstr /i "fb280ae98a2a74e18ba83e65203503337815413fa50ec1386b79077bc2dd2344" >nul
if errorlevel 1 (
  echo.
  echo CHECKSUM DOES NOT MATCH. Keep the part files and tell Claude.
) else (
  del books_eternal_soul_collect.jsonl.zst.partaa
  del books_eternal_soul_collect.jsonl.zst.partab
  echo.
  echo OK: the Eternal file is joined and matches FINAL.md.
)
pause
