@echo off
cd /d "%~dp0service"
echo Starting Remote YT Music Node Service on http://127.0.0.1:47831 ...
node server.mjs --port=47831
pause
