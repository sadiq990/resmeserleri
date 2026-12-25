@echo off
rem Double-click to open Tablo. Keep this window open while using it.
cd /d "%~dp0"
if not exist node_modules call npm install
start "" http://localhost:5200
node server.mjs
pause
