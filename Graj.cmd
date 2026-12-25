@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul || (echo Zainstaluj najpierw Node.js 22.18 lub nowszy ze strony https://nodejs.org & pause & exit /b 1)
if not exist node_modules call npm install || (pause & exit /b 1)
call npm start || pause
