@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Install Node.js 24 LTS, then run this launcher again.
 pause
 exit /b 1
)
set FF_DB=data/demo.db
echo FieldForce DA - open http://127.0.0.1:8787 in your browser.
echo This is synthetic demo data only.
node server/app.mjs --demo
pause
