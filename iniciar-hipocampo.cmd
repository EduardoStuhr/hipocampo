@echo off
cd /d "%~dp0hipocampo" || exit /b 1
start "" "http://127.0.0.1:8443"
node server.mjs
pause
