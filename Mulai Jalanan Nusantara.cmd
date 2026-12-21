@echo off
setlocal
cd /d "%~dp0"
set "PYTHON=python"
if exist "%USERPROFILE%\anaconda3\python.exe" set "PYTHON=%USERPROFILE%\anaconda3\python.exe"
"%PYTHON%" -X utf8 "tools\telemetri\pelatih_web.py" --buka
if errorlevel 1 (
    echo Gagal memulai server. Periksa Python dan pesan di atas.
    pause
    exit /b 1
)
