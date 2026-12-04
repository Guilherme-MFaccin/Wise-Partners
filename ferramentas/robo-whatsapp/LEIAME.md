# Robô do WhatsApp do Portal Wise Partners

O robô liga os grupos de WhatsApp do programa ao portal. Ele roda escondido no computador da Wise; a conexão com o WhatsApp
(o código QR) é feita pelo portal. Ele guarda no portal as mensagens dos grupos ligados, que a Gestão lê e responde em
**Tarefas, Mensagens**. Quando a conversa de um grupo para por 15 minutos, a IA lê o que foi conversado e deixa o registro em
**Tarefas, Conversas** para a Gestão conferir.

**O que ele faz e o que não faz**

* Só envia o que alguém da Gestão pede no portal, em **Tarefas, Mensagens**: uma mensagem num grupo ligado, criar um grupo,
  buscar o link de convite ou trocar a foto do grupo. Sozinho, ele não responde ninguém, não marca como lida e não aparece
  como "online".
* Para diminuir o risco de bloqueio do número, o grupo é criado só com o número da Wise (e, se pedido, pessoas do time da
  Wise). As empresas entram pelo **link de convite**, que a Gestão manda a elas. O portal também limita o ritmo: no máximo 20
  mensagens por minuto e 300 por dia, 5 grupos novos e 20 trocas de foto por dia.
* Ele manda ao portal a foto de cada grupo ligado, para a Gestão ver.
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
* As mensagens novas dos grupos ligados entram sozinhas, inclusive as que chegarem com o computador desligado (entram quando
  ele voltar).
* **Mensagens anteriores** (versão 1.3): na conversa do grupo, **Carregar mensagens anteriores** pede ao celular as 50 de antes
  da mais antiga que o portal tem; o celular precisa estar com internet. Grupo ainda sem nenhuma mensagem no portal: use
  **Reconectar e trazer o histórico**. O robô desconecta o aparelho, um código QR novo aparece em Tarefas, Conversas e, ao ler,
  o celular manda as conversas recentes. O portal guarda até 120 dias e só dos grupos ligados; o resto é descartado no
  próprio computador. A IA não lê mensagens anteriores a quando o grupo foi ligado.
* Enquanto alguém está com **Mensagens** aberta, o robô fala com o portal a cada 3 segundos, para a conversa andar quase ao
  vivo. Fora disso, a cada 30 segundos.
* O que o robô faz fica anotado em `robo.log`, na pasta `RoboWhatsAppWise`. Se algo der errado, é esse arquivo que ajuda.

## Atualizar o robô

Descompacte o zip novo e rode o instalador de novo, como na primeira vez. Ele para o robô, troca os arquivos e liga de novo.
A conexão com o WhatsApp é mantida: não precisa ler o código QR outra vez.

## Desligar ou trocar de número

* Para parar e tirar do início do computador: dois cliques em `remover-mac.command` ou `remover-windows.bat`, na pasta
  `RoboWhatsAppWise`. Para voltar, rode o instalador de novo.
* Para desconectar de vez: no celular, **WhatsApp, Aparelhos conectados**, toque no aparelho "Wise Partners" e em Desconectar.
  Um código QR novo aparece no portal.
* A pasta `sessao` guarda o login do WhatsApp neste computador. Não copie nem envie essa pasta.
