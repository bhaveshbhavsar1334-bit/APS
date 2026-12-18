@echo off
title APS Techno Services - Website & APS Buddy AI Assistant
cd /d "%~dp0"

where node >nul 2>&1
if errorlevel 1 (
  echo Node.js is not installed or not in PATH.
  echo Please install Node.js 18 or newer from https://nodejs.org/
  pause
  exit /b 1
)

echo Starting APS Techno Services Website + APS Buddy AI Assistant...
node server.js --open
pause
