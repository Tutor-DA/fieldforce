@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Install Node.js 24 before starting this local pilot.
 pause
 exit /b 1
)
echo FieldForce DA - open http://127.0.0.1:8787 - local development, not a production service.
node server/app.mjs
pause
