#!/bin/bash
# Instala o robô do WhatsApp do Wise Partners neste Mac: copia para ~/RoboWhatsAppWise, instala o que precisa e deixa
# rodando escondido, abrindo sozinho sempre que o Mac ligar. O código QR para conectar aparece no portal (Mensagens, Conexão).
cd "$(dirname "$0")"
ORIGEM="$(pwd)"
DESTINO="$HOME/RoboWhatsAppWise"
ROTULO="br.com.wisemakers.robo-whatsapp"
PLIST="$HOME/Library/LaunchAgents/$ROTULO.plist"
fim() { echo; read -n 1 -s -r -p "Aperte qualquer tecla para fechar."; echo; exit "$1"; }

NODE="$(command -v node)"
[ -z "$NODE" ] && [ -x /usr/local/bin/node ] && NODE=/usr/local/bin/node
[ -z "$NODE" ] && [ -x /opt/homebrew/bin/node ] && NODE=/opt/homebrew/bin/node
if [ -z "$NODE" ]; then echo "Não achei o Node.js. Instale pelo nodejs.org (macOS Installer, .pkg) e abra este arquivo de novo."; fim 1; fi
# Na atualização o config.json já está na pasta instalada
if [ ! -f "$ORIGEM/config.json" ] && [ ! -f "$DESTINO/config.json" ]; then echo "Falta o arquivo config.json nesta pasta."; fim 1; fi
export PATH="$(dirname "$NODE"):$PATH"

# Se já estava instalado, para antes de atualizar (a sessão do WhatsApp é mantida)
launchctl bootout "gui/$(id -u)/$ROTULO" 2>/dev/null
mkdir -p "$DESTINO"
for f in index.mjs acoes.mjs package.json config.json LEIAME.md remover-mac.command; do [ -f "$ORIGEM/$f" ] && cp "$ORIGEM/$f" "$DESTINO/"; done
chmod +x "$DESTINO/remover-mac.command"
cd "$DESTINO"
echo "Instalando o que o robô precisa. Leva um ou dois minutos..."
if ! npm install --omit=dev --no-audit --no-fund; then echo "A instalação falhou. Mande um print desta janela."; fim 1; fi

mkdir -p "$HOME/Library/LaunchAgents"
cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$ROTULO</string>
  <key>ProgramArguments</key><array><string>$NODE</string><string>$DESTINO/index.mjs</string></array>
  <key>WorkingDirectory</key><string>$DESTINO</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>10</integer>
  <key>StandardOutPath</key><string>$DESTINO/robo.log</string>
  <key>StandardErrorPath</key><string>$DESTINO/robo.log</string>
</dict></plist>
PL
if ! launchctl bootstrap "gui/$(id -u)" "$PLIST"; then echo "Não consegui ligar o robô. Mande um print desta janela."; fim 1; fi

echo
echo "Pronto. O robô está rodando e vai abrir sozinho sempre que o Mac ligar."
echo "Agora abra o portal em Mensagens, Conexão e leia o código QR com o celular."
open "https://partners.wisemakers.com.br/app/mensagens?conexao=1"
fim 0
