@echo off
setlocal
cd /d "%~dp0"
set "PORT=0"
set "host=build\OpenGame-Web-0.10.exe"
if not exist "%host%" set "host=%USERPROFILE%\GitHub\openGame\build\OpenGame-Web-0.10.exe"
if not exist "%host%" set "host=target\debug\opengame.exe"
echo Keep this window open during play. Press Ctrl+C to stop the room.
echo If your browser does not open, copy the private host URL below.
if exist "%host%" (
  "%host%" --open
) else (
  call npm.cmd ci && call npm.cmd run dev
)
if errorlevel 1 pause
