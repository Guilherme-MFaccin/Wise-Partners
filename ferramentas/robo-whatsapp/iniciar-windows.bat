@echo off
cd /d "%~dp0"
title Robo do WhatsApp - Wise Partners
if not exist node_modules (
  echo Instalando na primeira vez, aguarde...
  call npm install --omit=dev
)
node index.mjs
pause
