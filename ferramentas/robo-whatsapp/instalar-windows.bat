@echo off
rem Instala o robo do WhatsApp do Wise Partners neste computador: copia para %USERPROFILE%\RoboWhatsAppWise, instala o que
rem precisa e deixa rodando escondido, abrindo sozinho sempre que o Windows ligar. O codigo QR aparece no portal.
title Instalar o robo do WhatsApp, Wise Partners
set "DESTINO=%USERPROFILE%\RoboWhatsAppWise"
set "INICIO=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
where node >nul 2>nul
if errorlevel 1 (
  echo Nao achei o Node.js. Instale pelo nodejs.org ^(Windows Installer^) e abra este arquivo de novo.
  pause
  exit /b 1
)
rem Na atualizacao o config.json ja esta na pasta instalada
set "TEMCONFIG="
if exist "%~dp0config.json" set "TEMCONFIG=1"
if exist "%DESTINO%\config.json" set "TEMCONFIG=1"
if not defined TEMCONFIG (
  echo Falta o arquivo config.json nesta pasta.
  pause
  exit /b 1
)
rem Se ja estava instalado, para antes de atualizar (a sessao do WhatsApp e mantida)
call "%~dp0remover-windows.bat" silencioso
if not exist "%DESTINO%" mkdir "%DESTINO%"
for %%f in (index.mjs acoes.mjs package.json config.json LEIAME.md rodar-windows.bat remover-windows.bat) do if exist "%~dp0%%f" copy /y "%~dp0%%f" "%DESTINO%\" >nul
cd /d "%DESTINO%"
echo Instalando o que o robo precisa. Leva um ou dois minutos...
call npm install --omit=dev --no-audit --no-fund
if errorlevel 1 (
  echo A instalacao falhou. Mande um print desta janela.
  pause
  exit /b 1
)
> "%INICIO%\RoboWhatsAppWise.vbs" echo CreateObject("WScript.Shell").Run """%DESTINO%\rodar-windows.bat""", 0, False
wscript "%INICIO%\RoboWhatsAppWise.vbs"
echo.
echo Pronto. O robo esta rodando e vai abrir sozinho sempre que o Windows ligar.
echo Agora abra o portal em Mensagens, Conexao e leia o codigo QR com o celular.
start "" "https://partners.wisemakers.com.br/app/mensagens?conexao=1"
pause
