@echo off
setlocal
title Personal Finance Launcher (Internal)

echo ===================================================
echo   🚀 Starting Personal Finance v2 (Internal)
echo ===================================================
echo.

:: We use 'start /b' to run them in the background of the CURRENT terminal
:: This prevents external windows from popping up.

echo [1/2] Starting Backend in background...
start /b powershell -NoProfile -ExecutionPolicy Bypass -Command "Set-Location apps/backend; ./dev.ps1"

echo [2/2] Starting Frontend in background...
start /b powershell -NoProfile -ExecutionPolicy Bypass -Command "Set-Location apps/frontend; ./dev.ps1"

echo.
echo ✅ Services are launching! 
echo 📝 Logs will appear in this terminal. 
echo 💡 Tip: Press Ctrl+C to stop, but it might only stop the batch script. 
echo    Use 'Ctrl+Shift+B' for the full integrated IDE experience.
echo.
