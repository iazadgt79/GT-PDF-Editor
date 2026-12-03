@echo off
cd /d "%~dp0"
if not exist "%~dp0dist\index.html" (
  echo Building GT PDF Editor frontend...
  call npm.cmd run build
)
start "" "%~dp0node_modules\electron\dist\electron.exe" .
