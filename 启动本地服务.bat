@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1" -Port 8080
if %errorlevel% neq 0 pause
