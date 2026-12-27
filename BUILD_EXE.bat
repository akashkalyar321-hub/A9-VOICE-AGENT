@echo off
title A9 Voice Agent - Build EXE
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (echo Node.js LTS install karo: https://nodejs.org/&pause&exit /b 1)
if not exist node_modules (
  echo Dependencies install ho rahi hain...
  call npm install
  if errorlevel 1 (pause&exit /b 1)
)
echo Windows installer EXE build ho rahi hai...
call npm run dist
if errorlevel 1 (echo Build fail hui. Upar error check karo.&pause&exit /b 1)
echo.
echo Done. EXE release folder mein milegi.
pause