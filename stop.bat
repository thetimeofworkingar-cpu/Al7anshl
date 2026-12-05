@echo off
cd /d "%~dp0.."
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0stop.ps1" -Root "%CD%"
echo NEXUS ADMIN stopped.
timeout /t 2 >nul
