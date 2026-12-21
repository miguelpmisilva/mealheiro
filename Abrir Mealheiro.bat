@echo off
cd /d "%~dp0"
title Mealheiro (deixa esta janela aberta enquanto usas a app)
where npm >nul 2>nul || (echo Falta instalar o Node.js: https://nodejs.org & pause & exit /b)
if not exist node_modules (echo A preparar a app pela primeira vez, pode demorar 1 ou 2 minutos... & call npm install)
call npm run dev -- --open
