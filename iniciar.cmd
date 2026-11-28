@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instala Node.js 24 o superior antes de iniciar El Valle.
  pause
  exit /b 1
)
echo Abre http://127.0.0.1:3000 en tu navegador.
node server/index.js
pause
