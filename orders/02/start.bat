@echo off
setlocal
cd /d "%~dp0"
echo.
echo   TRAFFIC EYE  -  vehicle detection demo (local, offline)
echo.
if not exist serve.js goto :nofile
where node > NUL 2> NUL
if errorlevel 1 goto :nonode
node serve.js
echo.
echo   Server stopped.
pause
exit /b 0

:nofile
echo   [ERROR] serve.js is missing in this folder.
echo   Fix: right-click the zip, choose Extract All, then run start.bat.
echo.
pause
exit /b 1

:nonode
echo   [ERROR] Node.js not found on this computer.
echo   Install the LTS version from https://nodejs.org then run start.bat again.
echo.
pause
exit /b 1
