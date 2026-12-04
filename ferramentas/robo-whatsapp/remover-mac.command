#!/bin/bash
# Desliga o robô do WhatsApp e tira do início do Mac. A pasta ~/RoboWhatsAppWise fica; apague se quiser.
ROTULO="br.com.wisemakers.robo-whatsapp"
launchctl bootout "gui/$(id -u)/$ROTULO" 2>/dev/null
rm -f "$HOME/Library/LaunchAgents/$ROTULO.plist"
echo "O robô foi desligado e não abre mais sozinho."
echo "Para desconectar o WhatsApp de vez: no celular, Aparelhos conectados, Wise Partners, Desconectar."
read -n 1 -s -r -p "Aperte qualquer tecla para fechar."; echo
