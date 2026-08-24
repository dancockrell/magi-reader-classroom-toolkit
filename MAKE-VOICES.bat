@echo off
REM ============================================================
REM  Builds the narration for the reader.
REM  Double-click this file. It takes about five minutes.
REM ============================================================
title Building narration for The Raven
cd /d "%~dp0"

echo.
echo   Building narration
echo   ------------------
echo   This downloads Microsoft's neural voices and records every
echo   line of the poem, plus everything Wren says.
echo.
echo   It needs an internet connection and takes about 5 minutes.
echo.

where python >nul 2>nul
if errorlevel 1 (
  echo   ERROR: Python was not found on your PATH.
  echo   If you have Anaconda, open "Anaconda Prompt" and run:
  echo       python "%~dp0gen_tts.py"
  echo.
  pause
  exit /b 1
)

python "%~dp0gen_tts.py"

echo.
echo   ------------------
echo   Finished. The audio is in the raven-audio folder.
echo   Put that folder next to raven-reader.html and the voices
echo   will be used automatically.
echo.
pause
