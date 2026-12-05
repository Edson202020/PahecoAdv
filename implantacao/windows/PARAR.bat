@echo off
cd /d "%~dp0..\.."
docker compose stop
echo Sistema desligado. Os dados continuam guardados.
pause
