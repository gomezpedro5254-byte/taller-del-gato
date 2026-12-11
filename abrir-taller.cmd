@echo off
rem Abre el taller del gato. Si está la app de escritorio, abre la ventanita transparente
rem (ella misma levanta el servidor). Si no, servidor + ventana compacta de Edge.
cd /d "%~dp0"
if exist "dist\Taller del gato-win32-x64\Taller del gato.exe" (
  start "" "dist\Taller del gato-win32-x64\Taller del gato.exe"
  exit /b
)
if exist "app\node_modules\electron\dist\electron.exe" (
  start "" "app\node_modules\electron\dist\electron.exe" "app"
  exit /b
)
start "Taller del gato - servidor" /min python server.py
timeout /t 1 /nobreak >nul
start "" msedge --app=http://127.0.0.1:8791/?compacto=1 --window-size=760,470
