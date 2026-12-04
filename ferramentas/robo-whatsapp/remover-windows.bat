@echo off
rem Desliga o robo do WhatsApp e tira do inicio do Windows. A pasta RoboWhatsAppWise fica; apague se quiser.
del "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\RoboWhatsAppWise.vbs" 2>nul
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*RoboWhatsAppWise\rodar-windows.bat*' -or $_.CommandLine -like '*RoboWhatsAppWise\index.mjs*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"
if "%~1"=="silencioso" exit /b 0
echo O robo foi desligado e nao abre mais sozinho.
echo Para desconectar o WhatsApp de vez: no celular, Aparelhos conectados, Wise Partners, Desconectar.
pause
