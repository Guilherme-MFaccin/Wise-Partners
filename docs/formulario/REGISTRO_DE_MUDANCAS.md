# Formulário do cliente do parceiro: registro de mudanças (18/12/2026)

Execução do plano `docs/formulario/PLANO_MELHORIAS.md`, com as 8 recomendações aceitas. Tudo publicado em produção
(banco, funções e site). Os links `/c/<parceiro>` e `/c/<parceiro>/plano?id=...&chave=...` continuam abrindo.

## Fase 1, ajustes rápidos

Commit 2fb23c2 e migração 84.

- Cadastro com 5 campos, faixas novas e roteamento só pela faixa (a regra dos 2 vendedores saiu).
- E-mail único no portal. O primeiro parceiro fica como origem; quem chega por outro link cai na retomada e o segundo
  link vira um "toque" registrado.
- Limite de envios por IP e por e-mail; o segundo clique devolve o mesmo cadastro.
- Página do link: "+225" uma vez só, consentimento novo, armadilha contra robô, explicação da faixa, "Continuar de onde
  parei".
- Tela de quem passa de R$ 300 mil: o lead é criado na hora, com a etiqueta do parceiro, e a empresa pode adiantar o
  diagnóstico.
- Lembretes de 24 h e 72 h para quem parou no meio, por e-mail e pelo robô do WhatsApp, uma vez cada, com descadastro
  (rotina `wise-formulario-lembretes`, de hora em hora).
- Acessibilidade: seletor nativo no celular, alvos de 44 px, foco visível, cópia local sem conexão, eventos de análise.

## Fase 2, estrutura do Diagnóstico 360

Commits 2fb23c2 e 994823e.

- Questionário versão 2 guardado no banco (`questionarios`), lido pela página e pelas funções.
- Combinados, empresa em números em duas partes, os 5 pilares com as 5 frases no fim de cada um, envio de dados,
  fechamento e acesso. Pilares, descrições e frases iguais aos do Diagnóstico 360.
- Essenciais primeiro; "Quero contar mais" abre o resto. "Não sei" nas frases fica fora das médias.
- Radar que se forma pilar a pilar e grade 5 x 5 no fim; barra de etapas clicável com o que falta.
- Respostas da versão 1 migradas para o formato novo.

## Fase 3, valor durante o preenchimento

Commit 994823e.

- Formatos novos: opções com "Outro", faixas, 12 meses, lista de produtos, lista do time, ditado por voz e anexos.
- Mini-retrato ao fim de "Sua empresa em números" e alertas de coerência que não bloqueiam.
- "Copiar respostas" ao fim de cada etapa.
- Prévia (retrato e 3 pontos) antes do acesso; acesso por código de 6 dígitos ou link, com senha opcional.

## Fase 4, dados e plano

Commits 979307c, c35eba4 e ca68042, migração 85.

- Envio de dados com o guia de exportação e os cálculos do relatório de pedidos. Arquivos apagados em 30 dias só no
  caminho gratuito.
- Plano na forma da devolutiva: 3 pontos, grade do plano, meta em escada, hipóteses, PDF e resumo para WhatsApp.
- Reavaliação a partir de 80 dias: números de hoje, os 5 pilares de novo e o "Antes e depois" (radar com as duas
  séries e a grade com a diferença em cada célula).
- Links antigos do caminho "autodiagnóstico" voltaram a abrir (migração 85).
- Tela de diagnóstico concluído para quem volta pelo link: manda entrar com o e-mail para ver o plano.

## Fase 5, painéis

Commit 4c83bd6, migrações 86, 87 e 88.

- Parceiro, em Indicações, aba "Pelo seu link": empresa, data, situação, etapa e última atividade. Sem o consentimento
  do cliente, só o nome e a data.
- Wise, em Cadastros, aba "Formulário": funil por parceiro, onde param, tempo por etapa, diagnósticos concluídos
  (menor média primeiro, com o pilar mais fraco e o botão Roteiro, que baixa as respostas no formato do roteiro),
  acima de R$ 300 mil, pesquisa e toques. Parceiros de demonstração ficam fora.
- Editor dos textos do questionário, na mesma aba: títulos, perguntas, explicações, rótulos e exemplos. Pilares,
  frases, escala e estrutura ficam travados na tela e no banco (migração 87). Travessão é recusado.
- Comparação com empresas parecidas: pronta, aparece quando houver 20 diagnósticos concluídos no recorte.

## Verificação

- Ponta a ponta com empresa fictícia (8 pessoas, R$ 180 mil por mês): cadastro, questionário inteiro, criação do
  acesso, plano gerado e publicado com 3 pontos e meta em escada. Capturas do plano em 375, 768 e 1440 px sem
  rolagem lateral e sem erro no console.
- Retomada: salvamento automático, aviso "Sem conexão. Salvamos quando voltar.", valor salvo ao reconectar, valores
  mantidos ao abrir de novo em outro navegador.
- Links antigos: as duas páginas de parceiro abrem; os 3 cadastros antigos abriram (o concluído na tela de concluído,
  os outros na retomada); chave errada mostra "Este link não abre mais"; link sem id mostra "Este link está incompleto".
- Caminho acima de R$ 300 mil: 11 etapas, sem a etapa de acesso, botão final "Enviar para a Wise Makers"; sem as 25
  frases a conclusão é recusada; com elas vira lead sem criar empresa (testado em transação desfeita, sem avisos reais).
- Reavaliação pela tela: concluída, com antes e depois.
- Painéis: capturas em 375, 768 e 1440 px sem rolagem lateral nem erros; o Roteiro baixa 5.399 caracteres sem
  travessão; o editor recusa travessão; o banco recusa mudança em frase de pilar e em formato de campo.
- Testes: 66 passam, 1 pulado (11 arquivos), checagem de tipos e lint limpos.

## Dados de teste apagados

Cópia em JSON guardada antes (fora do repositório). Saíram: os cadastros de teste (Valee, os dois "Teste", Ferragens
Horizonte e Distribuidora Alfa), as empresas Valee e Ferragens Horizonte com planos, 27 tarefas, 2 reavaliações,
avaliações, histórico, 119 eventos do formulário, 4 avisos ligados a eles e a conta de teste do ponta a ponta. Por isso
os 3 links antigos de teste agora mostram "Este link não abre mais", que é o comportamento certo para cadastro apagado.

## O que falta do lado da Wise

- **E-mails não saem**: a chave do serviço de e-mail (`RESEND_API_KEY`) não está configurada nas funções. Lembretes,
  retomada por e-mail e código de acesso por e-mail ficam parados até ela ser cadastrada no Supabase. O WhatsApp pelo
  robô funciona quando o computador da Wise estiver ligado.
- **Agenda**: sem link de agenda cadastrado, a tela de quem passa de R$ 300 mil promete contato pelo WhatsApp em até 24
  horas úteis.

## Botão "i" de cada pergunta (19/12/2026)

O "i" no canto de cada pergunta abria uma linha só ("por que perguntamos"). Agora abre um painel: de baixo para cima no
celular, na lateral direita no computador. Em cada uma das 61 perguntas ele traz:

- um exemplo desenhado com a empresa fictícia Ferragens Horizonte (conta, passo a passo, escada do jeito mais simples ao
  ideal, divisão em partes, meses do ano ou ficha);
- três parágrafos: o que a pergunta mede e por que entra no plano, como responder, onde achar a informação e qual é o
  ideal;
- "Onde buscar", com ícone para cada fonte (sistema, planilha, banco, contador, WhatsApp, equipe e outras);
- uma resposta vaga lado a lado com uma resposta que ajuda.

Nos 5 blocos de frases dos pilares, o "i" (Como dar a nota) explica a escala, quando marcar Não sei e o que precisa
existir para dar 4 ou 5 em cada uma das 5 frases. As frases e as escalas não mudaram.

O conteúdo fica no questionário (`supabase/questionarios/v2.json` e tabela `questionarios`, versão 2), nos campos
`guia` e `guia_frases`. Os textos podem ser editados em Cadastros, Formulário, Textos do questionário; o desenho e as
fontes mudam pelo Claude. Componente: `src/components/formulario/Guia.tsx`.

Também corrigido: no painel Formulário da Wise, a tabela "Onde param" fazia a página rolar para o lado no celular.
