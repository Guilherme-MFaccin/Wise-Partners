# Robô do WhatsApp do Portal Wise Partners

O robô liga o WhatsApp da Wise ao portal. Ele roda escondido no computador da Wise; a conexão com o WhatsApp (o código QR) é
feita pelo portal, em **Conversas, Mensagens, Conexão**. Ele guarda no portal as mensagens, fotos, vídeos, áudios, documentos e
figurinhas dos grupos do programa e das conversas com os contatos das empresas, que a Gestão lê e responde em **Mensagens**.
Quando uma conversa ligada a uma empresa para por 15 minutos, a IA lê o que foi conversado e deixa o registro em
**Conversas, Para conferir**.

**O que ele faz e o que não faz**

* Só envia o que alguém da Gestão pede no portal, em **Mensagens**: texto, foto, vídeo, áudio ou documento numa conversa
  ligada, criar um grupo, buscar o link de convite ou trocar a foto do grupo. Sozinho, ele não responde ninguém, não marca como lida e não aparece
  como "online".
* Para diminuir o risco de bloqueio do número, o grupo é criado só com o número da Wise (e, se pedido, pessoas do time da
  Wise). As empresas entram pelo **link de convite**, que a Gestão manda a elas. O portal também limita o ritmo: no máximo 20
  mensagens por minuto e 300 por dia, 5 grupos novos e 20 trocas de foto por dia.
* Ele manda ao portal a foto e a lista de pessoas de cada grupo ligado, para a Gestão ver quem está em cada um.
* De grupo, só passam os do programa: com "| Wise Partners" no nome, criados pelo portal ou ligados a uma empresa. Os outros
  grupos ficam no computador.
* De conversa particular (versão 1.4), só passam: a de um **contato cadastrado** de uma empresa e, para a triagem, a de quem
  conversou com a Wise **desde 10/11/2026** (véspera da Expo Paraguay Brasil). As outras nunca saem do computador. A conversa
  que a Gestão marcar como **pessoal** é apagada do portal e não sai mais do computador.
* Arquivo acima de 25 MB fica só no celular.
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
4. No portal, em **Mensagens, Conexão**, aparece o **código QR**. No celular: **WhatsApp, Aparelhos conectados, Conectar um
   aparelho**, e aponte a câmera para o código na tela.
5. O portal passa a mostrar **Conectado** e, em alguns minutos, as conversas.
6. Em **Mensagens**, ligue cada conversa à empresa certa e resolva a **Triagem** (ligar a uma empresa, possível parceiro ou
   pessoal).

Depois disso, ninguém precisa mexer no computador: o robô abre sozinho sempre que ele liga. Pode apagar o zip e a pasta
descompactada.

## No dia a dia

* O computador precisa ficar ligado e com internet. Se o robô parar, o portal mostra "Robô parado".
* Se o WhatsApp for desconectado no celular, um código novo aparece no portal para conectar de novo.
* A IA lê a conversa ligada a uma empresa quando ela para por 15 minutos (ou juntou 40 mensagens). Para ler na hora:
  **Mensagens, Conexão, Ler conversas novas com a IA**.
* As mensagens novas entram sozinhas, inclusive as que chegarem com o computador desligado (entram quando
  ele voltar).
* **Mensagens anteriores** (versão 1.3): na conversa do grupo, **Carregar mensagens anteriores** pede ao celular as 50 de antes
  da mais antiga que o portal tem; o celular precisa estar com internet. Grupo ainda sem nenhuma mensagem no portal: use
  **Reconectar e trazer o histórico** (em Mensagens, Conexão). O robô desconecta o aparelho, um código QR novo aparece e, ao
  ler, o celular manda as conversas recentes. O portal guarda até 120 dias e só o que interessa; o resto é descartado no
  próprio computador. A IA não lê mensagens anteriores a quando a conversa foi ligada.
* Enquanto alguém está com **Mensagens** aberta, o robô fala com o portal a cada 3 segundos, para a conversa andar quase ao
  vivo. Fora disso, a cada 30 segundos.
* O que o robô faz fica anotado em `robo.log`, na pasta `RoboWhatsAppWise`. Se algo der errado, é esse arquivo que ajuda.

## Atualizar o robô

Descompacte o zip novo e rode o instalador de novo, como na primeira vez. Ele para o robô, troca os arquivos e liga de novo.
A conexão com o WhatsApp é mantida: não precisa ler o código QR outra vez.
O zip de atualização vem sem o `config.json`: o instalador usa o que já está neste computador.

**Da 1.3 para a 1.4:** depois de atualizar, use uma vez **Mensagens, Conexão, Reconectar e trazer o histórico**. As versões
anteriores descartavam as conversas particulares; ao reconectar, o celular manda de novo as conversas recentes e entram as dos
contatos das empresas e as da triagem, com os arquivos.

**Da 1.4 para a 1.5:** depois de atualizar, use uma vez **Mensagens, Conexão, Reconectar e trazer o histórico**. Com a 1.5,
as conversas que não estão no portal ficam guardadas neste computador (arquivo `estado.json`, até 120 dias) em vez de
descartadas. Quando a Gestão liga uma delas a uma empresa (na ficha da empresa ou em Mensagens, inclusive pelo botão
**Procurar no celular**), o robô manda as mensagens guardadas e a conversa vira contexto da empresa.

**Da 1.5 para a 1.6:** nada a fazer depois de atualizar. O robô passa a buscar a foto do perfil do WhatsApp de quem tem conta
no portal e ainda não escolheu uma foto. Quem escondeu a foto no WhatsApp continua com as iniciais.

## Desligar ou trocar de número

* Para parar e tirar do início do computador: dois cliques em `remover-mac.command` ou `remover-windows.bat`, na pasta
  `RoboWhatsAppWise`. Para voltar, rode o instalador de novo.
* Para desconectar de vez: no celular, **WhatsApp, Aparelhos conectados**, toque no aparelho "Wise Partners" e em Desconectar.
  Um código QR novo aparece no portal.
* A pasta `sessao` guarda o login do WhatsApp neste computador. Não copie nem envie essa pasta.
* O arquivo `estado.json` (1.5) guarda os nomes do celular e as mensagens das conversas que não estão no portal, para mandar
  quando uma delas for ligada. Não copie nem envie esse arquivo. Apagar o arquivo só faz o robô esquecer o que guardava.
