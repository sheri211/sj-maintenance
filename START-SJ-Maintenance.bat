@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
  echo Python 3 is required. Install it from https://www.python.org/downloads/
  pause
  exit /b 1
)
if not exist "data\vehicles.sqlite" (
  echo Vehicle database not found. Downloading and validating the offline catalog...
  py scripts\download_vehicle_db.py
  if errorlevel 1 (
    echo Database download or validation failed.
    pause
    exit /b 1
  )
)
echo Starting SJ Maintenance...
start "" cmd /c "timeout /t 2 /nobreak >nul ^& start http://127.0.0.1:4173"
py server.py
pause
