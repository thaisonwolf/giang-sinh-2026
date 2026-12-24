@echo off
chcp 65001 >nul
title Render Bo Hoa Tulip Goc (Moi Truong Ao .venv)
if not exist ".venv\Scripts\python.exe" (
    echo Khong tim thay moi truong ao .venv trong thu muc du an!
    pause
    exit /b 1
)
".venv\Scripts\python.exe" render_tulip.py
echo.
pause
