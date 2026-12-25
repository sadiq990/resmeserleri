@echo off
rem Double-click to open Tablo and let others on the same network look at it.
rem They cannot add or remove pictures. Close this window to stop sharing.
cd /d "%~dp0"
if not exist node_modules call npm install
start "" http://localhost:5200
node server.mjs --share
pause
