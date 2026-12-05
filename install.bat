@echo off
chcp 65001 >nul
title NEXUS ADMIN - Setup
echo === تثبيت NEXUS ADMIN ===
if not exist .env (
  copy .env.example .env >nul
  echo تم إنشاء ملف .env - افتحه واملأ القيم ثم شغل هذا الملف مرة ثانية
  notepad .env
  pause
  exit /b
)
call npm install || goto :err
call npx prisma db push || goto :err
call npm run build || goto :err
echo.
echo تم التثبيت بنجاح. شغل start.bat
pause
exit /b
:err
echo حدث خطأ - راجع الرسائل بالأعلى
pause
