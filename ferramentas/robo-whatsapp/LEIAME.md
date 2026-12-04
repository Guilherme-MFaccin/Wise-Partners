# Robô do WhatsApp do Portal Wise Partners

O robô lê as mensagens dos grupos de WhatsApp do programa e manda para o portal a cada 30 segundos. Quando a conversa de um
grupo para por 15 minutos, a IA lê o que foi conversado e deixa o registro em **Tarefas, Conversas** para a Gestão conferir.

**O que ele faz e o que não faz**

* Só lê. Não envia mensagem, não marca como lida e não aparece como "online".
* Conversas particulares são ignoradas no próprio computador. Nunca saem dele.
* De grupo, só passam os que a Gestão **ligou no portal** (Tarefas, Conversas, WhatsApp). Os outros grupos também ficam no computador.
* Ele fala só com o portal, com o segredo do `config.json`. Não guarda a chave do banco.

**Aviso:** robôs no WhatsApp Web vão contra os termos do WhatsApp. O número usado pode ser bloqueado. A escolha de usar o número
principal foi feita sabendo disso.

## Instalar (uma vez)

1. Instale o **Node.js 20 ou mais novo** (versão LTS) em [nodejs.org](https://nodejs.org).
2. Copie esta pasta (`robo-whatsapp`) para o computador da Wise, por exemplo em `Documentos`.
3. Na pasta, copie `config.exemplo.json` para `config.json` e cole o **segredo do robô** no lugar de
   `COLE AQUI O SEGREDO DO ROBÔ QUE O CLAUDE PASSOU`. Não mande esse arquivo para ninguém.
4. Abra o robô:
   * **Windows:** dois cliques em `iniciar-windows.bat`.
   * **Mac:** dois cliques em `iniciar-mac.command` (na primeira vez, clique com o botão direito e escolha Abrir).
   Na primeira vez ele instala o que precisa; leva um ou dois minutos.
5. Vai aparecer um **código QR** na janela. No celular: **WhatsApp, Aparelhos conectados, Conectar um aparelho**, e aponte a câmera.
6. A janela mostra "Conectado ao WhatsApp". Em alguns minutos os grupos aparecem no portal, em **Tarefas, Conversas, WhatsApp**.
7. No portal, **ligue só os grupos do programa** e, se quiser, escolha a empresa de cada grupo.

## No dia a dia

* Deixe a janela aberta e o computador ligado e com internet. Se a janela fechar, o portal mostra "Robô parado".
* Para o robô abrir sozinho ao ligar o computador:
  * **Windows:** aperte Windows + R, digite `shell:startup`, Enter, e coloque ali um atalho para `iniciar-windows.bat`.
  * **Mac:** Ajustes do Sistema, Geral, Itens de Início, e adicione `iniciar-mac.command`.
* A IA lê o grupo quando a conversa para por 15 minutos (ou juntou 40 mensagens). Para ler na hora: **Tarefas, Conversas, Ler mensagens novas agora**.
* O robô só pega mensagens que chegarem **depois** que ele estiver ligado e o grupo estiver ligado no portal. Mensagens antigas
  não entram.

## Desligar ou trocar de número

* Para parar: feche a janela (ou Ctrl + C).
* Para desconectar de vez: no celular, **WhatsApp, Aparelhos conectados**, toque no aparelho "Wise Partners" e em Desconectar.
  Na próxima vez que abrir, o robô mostra um código QR novo.
* A pasta `sessao` guarda o login do WhatsApp neste computador. Não copie nem envie essa pasta.
