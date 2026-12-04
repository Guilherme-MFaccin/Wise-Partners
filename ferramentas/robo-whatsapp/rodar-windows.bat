@echo off
rem Mantem o robo rodando, escondido; se ele parar, volta em 10 segundos. Quem chama e o instalador e o inicio do Windows.
cd /d "%~dp0"
:volta
node "%~dp0index.mjs" >> "%~dp0robo.log" 2>&1
ping -n 11 127.0.0.1 >nul
goto volta
