@echo off
start "Backend Django" cmd /k "cd /d "%~dp0BACKEND" && venv\Scripts\activate && python manage.py migrate --noinput && python manage.py runserver"
start "Frontend React" cmd /k "cd /d "%~dp0FRONTEND" && npm run dev"
