@echo off
title Inicializador Fullstack - Associacao Julieta Barros
start "Backend Django" cmd /k "cd /d "%~dp0BACKEND" && "%~dp0BACKEND\venv\Scripts\python.exe" manage.py runserver 0.0.0.0:8000"
start "Frontend React" cmd /k "cd /d "%~dp0FRONTEND" && npm run dev -- --host localhost"
