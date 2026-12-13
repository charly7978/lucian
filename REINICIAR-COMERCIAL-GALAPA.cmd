@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Falta Node.js & pause & exit /b 1)
echo Cierra todas las ventanas del servidor Lucian antes de continuar.
node tools\reset-commercial.mjs --preview
if errorlevel 1 (pause & exit /b 1)
set /p "CONF=Escribe REINICIAR para archivar el historial y conservar el catalogo: "
if /i not "%CONF%"=="REINICIAR" exit /b 0
node tools\reset-commercial.mjs --apply
pause
