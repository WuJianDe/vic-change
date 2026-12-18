@echo off
setlocal
cd /d "%~dp0"
if not exist "dist\index.html" (
  call npm.cmd run build
  if errorlevel 1 goto failed
)
call npm.cmd run preview -- --open
if not errorlevel 1 exit /b 0
:failed
pause
exit /b 1
