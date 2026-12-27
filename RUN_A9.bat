@echo off
title A9 Voice Agent - Run
cd /d "%~dp0"
echo ========================================
echo          A9 VOICE AGENT
echo ========================================
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js nahi mila. Node.js LTS install karo: https://nodejs.org/
  pause
  exit /b 1
)
if not exist node_modules (
  echo First run: dependencies install ho rahi hain...
  call npm install
  if errorlevel 1 (echo Install failed. Internet aur Node.js check karo.&pause&exit /b 1)
)
echo A9 Voice Agent start ho raha hai...
call npm start
pause