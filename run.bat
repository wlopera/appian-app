@echo off

REM ==========================================
REM   Appian-App - WLOPERA
REM   Iniciar Backend + Frontend
REM ==========================================

REM --- Backend ---
start "Appian-App-wlopera BACKEND" cmd /k "cd /d C:\2026\Appian-App\backend && npm start"

REM --- Frontend ---
start "Appian-App-wlopera FRONTEND" cmd /k "cd /d C:\2026\Appian-App\frontend && npm run dev"

REM --- Git Bash --- 
REM start "Appian-App-wlopera GIT BASH" "C:\Program Files\Git\git-bash.exe" --cd="C:\2026\Appian-App"

exit
