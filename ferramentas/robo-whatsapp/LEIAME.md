# Robô do WhatsApp do Portal Wise Partners

O robô lê as mensagens dos grupos de WhatsApp do programa e manda para o portal a cada 30 segundos. Ele roda escondido no
computador da Wise; a conexão com o WhatsApp (o código QR) é feita pelo portal. Quando a conversa de um
grupo para por 15 minutos, a IA lê o que foi conversado e deixa o registro em **Tarefas, Conversas** para a Gestão conferir.

**O que ele faz e o que não faz**

* Só lê. Não envia mensagem, não marca como lida e não aparece como "online".
* Conversas particulares são ignoradas no próprio computador. Nunca saem dele.
* De grupo, só passam os que a Gestão **ligou no portal** (Tarefas, Conversas, WhatsApp). Os outros grupos também ficam no computador.
* Ele fala só com o portal, com o segredo do `config.json`. Não guarda a chave do banco.

**Aviso:** robôs no WhatsApp Web vão contra os termos do WhatsApp. O número usado pode ser bloqueado. A escolha de usar o número
principal foi feita sabendo disso.

## Instalar (uma vez)

1. Instale o **Node.js** (versão LTS) em [nodejs.org](https://nodejs.org): no Mac, o **macOS Installer (.pkg)**; no Windows, o
   **Windows Installer (.msi)**. Use o instalador de dois cliques, não o nvm.
2. Descompacte o `robo-whatsapp.zip` que o Claude passou (ele já vem com o `config.json` e o segredo do robô). Não mande esse
   arquivo para ninguém.
3. Dois cliques no instalador:
   * **Mac:** `instalar-mac.command`. Na primeira vez o Mac pode bloquear; clique com o botão direito, escolha **Abrir** e
     confirme.
   * **Windows:** `instalar-windows.bat`.
   Ele copia o robô para a pasta `RoboWhatsAppWise` da sua pasta de usuário, instala o que precisa (um ou dois minutos),
   deixa o robô rodando escondido e abre o portal.
4. No portal, em **Tarefas, Conversas**, aparece o **código QR**. No celular: **WhatsApp, Aparelhos conectados, Conectar um
   aparelho**, e aponte a câmera para o código na tela.
5. O portal passa a mostrar **Conectado** e, em alguns minutos, os grupos.
6. **Ligue só os grupos do programa** e, se quiser, escolha a empresa de cada grupo.

Depois disso, ninguém precisa mexer no computador: o robô abre sozinho sempre que ele liga. Pode apagar o zip e a pasta
descompactada.

## No dia a dia

* O computador precisa ficar ligado e com internet. Se o robô parar, o portal mostra "Robô parado".
* Se o WhatsApp for desconectado no celular, um código novo aparece no portal para conectar de novo.
* A IA lê o grupo quando a conversa para por 15 minutos (ou juntou 40 mensagens). Para ler na hora: **Tarefas, Conversas,
  Ler mensagens novas agora**.
* O robô só pega mensagens que chegarem **depois** que ele estiver conectado e o grupo estiver ligado no portal. Mensagens
  antigas não entram.
* O que o robô faz fica anotado em `robo.log`, na pasta `RoboWhatsAppWise`. Se algo der errado, é esse arquivo que ajuda.

## Desligar ou trocar de número

* Para parar e tirar do início do computador: dois cliques em `remover-mac.command` ou `remover-windows.bat`, na pasta
  `RoboWhatsAppWise`. Para voltar, rode o instalador de novo.
* Para desconectar de vez: no celular, **WhatsApp, Aparelhos conectados**, toque no aparelho "Wise Partners" e em Desconectar.
  Um código QR novo aparece no portal.
* A pasta `sessao` guarda o login do WhatsApp neste computador. Não copie nem envie essa pasta.
