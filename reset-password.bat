@echo off
title NEXUS ADMIN - Reset panel password
cd /d "%~dp0"
echo.
echo   This will remove the panel password.
echo   After that, only the OWNER can log in and set a new one.
echo.
choice /C YN /M "  Continue"
if errorlevel 2 exit /b
node scripts\reset-password.cjs
echo.
pause
