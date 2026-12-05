@echo off
title NEXUS ADMIN - Desktop setup
cd /d "%~dp0.."
echo.
echo   NEXUS ADMIN - Desktop app setup
echo   ================================
echo.
if not exist ".next" (
  echo   Run install.bat first, then run this file again.
  pause
  exit /b
)
choice /C YN /M "  Start NEXUS ADMIN automatically when Windows starts"
if errorlevel 2 (set AUTO=N) else (set AUTO=Y)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0create-shortcuts.ps1" -Root "%CD%" -AutoStart %AUTO%
echo.
echo   Done! Open "NEXUS ADMIN" from your desktop.
echo   To stop the bot and panel use "Stop NEXUS ADMIN".
echo.
pause
