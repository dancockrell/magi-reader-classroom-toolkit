@echo off
title Audition narrator voices
cd /d "%~dp0"
echo.
echo   Recording the same two lines in ten different voices.
echo   Takes about a minute.
echo.
where python >nul 2>nul
if errorlevel 1 (
  echo   ERROR: Python not found on PATH.
  echo   Open Anaconda Prompt and run:  python "%~dp0try_voices.py"
  pause & exit /b 1
)
python "%~dp0try_voices.py"
