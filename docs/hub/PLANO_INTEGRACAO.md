# Wise Hub dentro do Portal Wise Partners: plano completo da integração

Escrito em 11/12/2026, a partir do inventário do Hub (`docs/hub/INVENTARIO.md`), do código do Hub (calculadoras, Planejador, Wise Score, diagnósticos), das conversas com o patrocinador e do que o portal já tem. Este é o documento de referência: cada módulo diz o que o Hub fazia, o que muda, como fica no portal (banco, telas, regras) e o que falta decidir.

O roteiro do diagnóstico de 2 horas e o prompt do planejamento são metodologia interna da Wise Makers. Ficam guardados no banco de produção (tabelas `roteiros_diagnostico` e `prompts_ia`), editáveis pela Gestão, e não entram neste repositório, que é público. O mesmo vale para os links das aulas e dos materiais.

## 1. Princípios

1. **Um portal só.** O que era o Wise Hub vira a área da empresa no portal. Não há segundo login, segunda marca nem segunda base de usuários.
2. **Confiança vem da reunião.** Quem está no perfil da consultoria não preenche formulário longo: passa por uma reunião de diagnóstico, manda os dados pelo grupo de WhatsApp e recebe o plano numa segunda reunião.
3. **Quem está fora do perfil se atende sozinho.** Formulário guiado, conta com confirmação por e-mail, plano automático e formação liberada.
4. **Tudo livre desde o início.** Nenhum conteúdo depende de nível, de etapa concluída ou de compra. O Método Wise vira ordem sugerida, sem cadeado.
5. **Menos PDF.** O plano, as tarefas e os resultados vivem em telas. Exportar em PDF existe, mas é secundário.
6. **Só a Wise Makers.** O plano nunca recomenda outras empresas da Comunidade. Clientes que chegam pelo link de um parceiro não veem a vitrine da Comunidade.
7. **Parceria visível.** Tudo que o cliente do parceiro vê leva a marca do parceiro ao lado da Wise Makers: página, login, área da empresa e plano.

## 2. A jornada nova, de ponta a ponta

| # | Etapa | Quem faz | Onde fica no portal |
|---|---|---|---|
| 1 | O parceiro manda o link (`/c/:codigo`) | Parceiro | Página do cliente com logo, cores e banner do parceiro |
| 2 | O lead preenche o formulário simples | Lead | Mesma página |
| 3a | **No perfil** (faturamento médio dos últimos 3 meses a partir de R$ 130 mil): vira lead no funil Leads Wise, etapa Nova, com tarefa de contato | Portal | Oportunidades, Leads Wise |
| 3b | **Fora do perfil**: segue para o formulário guiado | Lead | `/c/:codigo/plano` |
| 4a | A Wise chama no WhatsApp e confirma a reunião (o consultor manda o Google Forms de horários por conta própria, fora do portal); o parceiro reforça com o cliente | Consultor e parceiro | Cartão do lead (data da reunião, etapa Reunião) |
| 5a | Reunião 1: diagnóstico de 2 horas, online ou presencial, com o roteiro e a Matriz 5x5 registrados no cartão; valores apresentados | Consultor | Cartão do lead, aba Diagnóstico |
| 6a | Grupo de WhatsApp e coleta de dados em 5 dias úteis | Consultor e lead | Grupo criado pelo portal, arquivos no cartão |
| 7a | Planejamento por IA (conferência e plano) e revisão do consultor | Portal e consultor | Cartão do lead, aba Plano |
| 8a | Reunião 2: plano apresentado no portal, acessos criados, formação apresentada | Consultor | Área da empresa |
| 9a | Acompanhamento: mensagens curtas no grupo, no máximo uma por semana, aprovadas pelo consultor | Consultor | Tarefas do consultor com o texto pronto |
| 10a | Reavaliação no fim do mês 3 (Matriz 5x5 de novo e comparação) | Consultor e empresa | Área da empresa e cartão |
| 4b | Fim do formulário: cria login e senha e confirma pelo e-mail | Lead | Página de confirmação |
| 5b | Plano automático de 3 meses, tarefas, formação e ferramentas | Portal | Área da empresa |
| 6b | A empresa não vira lead nem entra em Nutrição: aparece só na lista de empresas da área do cliente | Portal | Empresas (Gestão e time) |

O que sai da jornada atual: a agenda externa que aparecia para quem estava no perfil, o autodiagnóstico curto na própria página e o link para o Wise Hub.

## 3. Módulos

### M1. Entrada e qualificação (página do cliente)

**Hoje:** formulário com nome, cargo, e-mail, WhatsApp, empresa, CNPJ, faixa de faturamento, vendedores, segmento e desafio; perfil por mínimo de 4 vendedores e faixa mínima; quem está no perfil vê uma agenda externa; quem está fora faz a Matriz 5x5 e recebe o link do Hub. O cadastro fica em `cadastros_cliente` e não entra no funil.

**Fica assim:**
- Pergunta de faturamento: "Faturamento médio por mês nos últimos 3 meses", com faixas novas que têm o corte em 130 mil: até 130 mil, 130 a 250 mil, 250 a 500 mil, 500 mil a 1 milhão, 1 a 5 milhões, acima de 5 milhões. As faixas antigas continuam válidas nos registros que já existem.
- Regra do perfil: faturamento a partir da faixa "130 a 250 mil". O mínimo de vendedores passa a 0 (a configuração continua existindo para a Gestão mudar).
- Formulário simples com 6 campos: empresa, responsável, e-mail, WhatsApp, quantas pessoas vendem e faturamento médio. CNPJ, cargo, segmento e desafio ficam opcionais (o formulário guiado e a reunião completam).
- No perfil: o cadastro cria um lead em `indicacoes` (Leads Wise, etapa Em contato) ligado ao cadastro e ao parceiro, com a tarefa de contato por WhatsApp para o responsável. A página mostra: "Recebemos. A Wise Makers vai te chamar no WhatsApp para marcar o diagnóstico." Não há botão de copiar mensagem nem link de agenda no portal: o consultor manda o Google Forms de horários pelo WhatsApp.
- O parceiro recebe o aviso no portal com um texto pronto para encaminhar ao cliente, pedindo que responda a Wise no WhatsApp.
- Fora do perfil: a página leva direto ao formulário guiado (M2), com o que já foi preenchido.
- A página mostra logo, banner e cores do parceiro (M9).

### M2. Formulário guiado (fora do perfil)

Adaptação do Planejador Comercial do Hub (66 campos em 8 blocos) mais a Matriz 5x5.

| Passo | Conteúdo | Origem |
|---|---|---|
| 1 | Empresa: nome, segmento, cidade, responsável (vem do cadastro) | Planejador, bloco geral |
| 2 | Números: faturamento, meta mensal e anual, ticket médio, margem, produtos principais, mais vendidos e mais rentáveis, ciclo de venda, sazonalidade, capacidade, regiões | Planejador, comercial |
| 3 | Estrutura e time: vendedores, gestores, pré-vendas, representantes, canais, papel do dono, papel dos vendedores, dificuldades | Planejador, estrutura |
| 4 | Geração de demanda: canais, leads por mês, verba, campanhas, qualificação, origem das melhores oportunidades, dependência de indicação | Planejador, marketing |
| 5 | CRM e indicadores: CRM usado, etapas do funil, indicadores, confiança nos dados, frequência de análise, conversão conhecida, previsão de vendas | Planejador, CRM |
| 6 | Gestão e rotina: reunião comercial, frequência, metas individuais, cobrança de atividades, plano por vendedor | Planejador, gestão |
| 7 | Processo: playbook, roteiros, follow-up, abordagem, materiais, padrão de proposta | Planejador, processo |
| 8 | Pessoas: contratação, perfil ideal, seleção, integração, treinamentos, dificuldades, maior gargalo | Planejador, pessoas |
| 9 | Matriz 5x5: as 25 afirmações de 1 a 5 | Pesquisa de iniciação científica |
| 10 | Revisão, criação de senha e aceite | Novo |

Regras:
- O progresso fica salvo no banco a cada passo (cadastro + chave), e o link de continuar chega por e-mail e fica na tela.
- Perguntas sim ou não viram botões; números aceitam "não sei", que vira dado ausente no plano.
- Ao terminar: o portal cria a conta (empresa cliente ligada ao parceiro de origem), manda o e-mail de confirmação e só libera o acesso depois do clique.
- A Matriz 5x5 é calculada no banco (`resultado_matriz_5x5`), como já acontece.

### M3. Plano de ação de 3 meses

Duas origens, um formato só.

| | Solo (fora do perfil) | Consultoria (no perfil) |
|---|---|---|
| Insumos | Respostas do formulário guiado e a Matriz 5x5 | Roteiro preenchido, transcrição da reunião (Read AI), arquivos do grupo, Matriz 5x5, cadastro |
| Chamadas de IA | Uma: plano | Duas: conferência dos insumos e plano |
| Revisão | Publicado direto, marcado como plano inicial | O consultor revisa, edita e publica |
| Mensagens de acompanhamento | Não | Sim, de 6 a 10, no máximo uma por semana |
| Se a IA falhar | Plano por regras (pontuação por pilar do Wise Score do Hub e ações padrão) | O consultor gera de novo ou monta à mão |

O plano tem: sumário executivo, tese, pilares com nota e radar, prioridades, roteiro mês a mês com frentes e ações, aulas ligadas, indicadores com meta do mês 3, rituais, alertas, dados ausentes e próximos passos. Ao publicar, cada ação vira uma tarefa da empresa com dono (cargo, depois nome), prazo, esforço, critério de pronto, aula ligada e a sugestão de como fazer gerada pela IA.

Tabelas: `planos_empresa` (versão, origem, situação rascunho, em revisão, publicado ou arquivado; conteúdo em JSON; quem gerou, revisou e publicou) e `tarefas_empresa` (ligadas ao plano e à ação).

### M4. Formação (antes: Treinamentos, Método Wise, Insights Rápidos)

- Catálogo único `conteudos` com tipo (aula, case, playbook, planilha, template, insight), tema, nível, minutos, capa, vídeo, arquivo e link.
- Trilha "Imersão Wise Makers" (5 aulas) em `trilhas` e `trilha_itens`.
- Método Wise (22 etapas em 4 fases) em `metodo_etapas`, como ordem sugerida, sem trava.
- Progresso por pessoa (`progresso_conteudo`): assistido, concluído, favorito, último acesso.
- Certificado da Imersão com código de verificação, página pública `/certificado/:codigo`.
- 26 vídeos curtos do Instagram como conteúdos do tipo insight.
- Capas copiadas para o armazenamento do portal (bucket `formacao`), para não depender do Hub.
- Abre para empresas e também para parceiros e para o time interno.

### M5. Ferramentas

- **Calculadoras** (as 6 do Hub, mesmas fórmulas, cenários e leitura): receita esquecida na base, meta e capacidade do time, custo da improdutividade, previsibilidade do funil, dependência do dono e capacidade de prospecção. Cada cálculo fica salvo (`calculos_empresa`) e pode virar insumo do plano.
- **Autoavaliações rápidas**: maturidade comercial (8 perguntas) e operação comercial (20 perguntas em 6 pilares). Perguntas, opções, pontos e níveis ficam em `diagnosticos_rapidos` no banco, editáveis pela Gestão. Resultado salvo em `respostas_diagnostico`, com nota por pilar, gráfico e aulas sugeridas.
- **Planilhas e templates**: abrem pelo catálogo de conteúdos.
- **Planejador**: deixa de ser um questionário separado; é o formulário guiado (M2), disponível também para empresas da consultoria que quiserem atualizar os números.

### M6. Minha empresa e equipe

- Dados da empresa (vem do cadastro e do formulário), logo opcional.
- A Wise cria os acessos da equipe na reunião 2; a empresa vê quem tem acesso. Cada pessoa da equipe pode ser dona de tarefas.

### M7. Consultoria (lado da Wise)

No cartão do lead (Leads Wise):
- **Diagnóstico**: o roteiro de 2 horas em blocos, com as perguntas essenciais marcadas, campo de resposta por pergunta, a Matriz 5x5 para preencher durante a reunião e a lista de dados a receber (com o que já chegou pelo grupo).
- **Transcrição**: ligação da reunião do Read AI ao lead.
- **Plano**: gerar conferência, gerar plano, editar, publicar. Ao publicar: tarefas da empresa, mensagens de acompanhamento agendadas e a tarefa "Criar acessos e apresentar o plano" para a reunião 2.
- **Acompanhamento**: cada mensagem vira uma tarefa do consultor na data, com o texto pronto para aprovar, editar e enviar pelo robô do WhatsApp no grupo do lead.
- **Reavaliação**: tarefa no fim do mês 3; a empresa responde a Matriz 5x5 de novo e o portal compara.

Na Gestão:
- **Conteúdos**: cadastro de aulas, cases, materiais, trilhas, etapas do Método e vídeos curtos.
- **Roteiro e prompts**: edição do roteiro do diagnóstico e dos prompts da IA, com versão.
- **Empresas**: lista das empresas da área do cliente, com origem (consultoria ou solo), parceiro, plano, tarefas feitas e último acesso.

### M8. Parceiro

- Vê os clientes que vieram pelo link: etapa (cadastrou, reunião marcada, diagnóstico feito, plano publicado, solo), e, se o cliente autorizou, o andamento das tarefas. Não vê o conteúdo do plano.
- Recebe o texto pronto para reforçar o comparecimento.

### M9. Marca do parceiro (white label)

- `parceiros`: cor principal e cor de destaque (validadas como #RRGGBB), banner da página e logo (o logo já existe). O responsável do parceiro escolhe a cor em Indicar, no cartão "A sua marca para os seus clientes".
- Página do cliente: logo e banner do parceiro, "Wise Makers em parceria com [Parceiro]", destaque na cor do parceiro.
- Login e área da empresa que veio pelo link: cor do parceiro aplicada por cima dos tokens `--primary`, `--ring` e da escala menta (`--m-200` a `--m-600`), com ajuste automático de contraste (texto escuro ou claro sobre a cor, e versão mais clara no modo escuro quando a cor original não tem contraste). O login lembra a marca da última visita. O próprio parceiro vê o portal nas cores da Wise.
- Plano e tarefas com a assinatura "Wise Makers em parceria com [Parceiro]".
- A regra de marca no `CLAUDE.md` passa a prever a cor do parceiro como exceção controlada ao verde menta.

### M10. Iscas (páginas de captura)

As 5 iscas do Hub viram entradas para o mesmo cadastro: página curta com o material oferecido e o formulário simples. Quem está no perfil vira lead; quem está fora segue para o formulário guiado e recebe o material na formação. Ficam para depois da primeira entrega.

### M11. Saída do Hub

1. Exportar usuários e respostas do Hub (pedido ao Igor) e convidar cada empresa para o portal.
2. Apontar o endereço do Hub para o portal (redirecionamento) e avisar os usuários.
3. Desligar o projeto do Hub depois de 30 dias sem acesso.

### M12. Textos públicos

- Página do cliente: seção "Como funciona" com a nova jornada (formulário, conversa no WhatsApp, diagnóstico, plano em 3 meses no portal, formação liberada).
- Página de parceiros: a jornada do cliente do parceiro e o papel do parceiro no comparecimento.
- Roteiros dos dois vídeos: trocar a parte do Hub pela área da empresa no portal.
- Política de privacidade: uso de IA para gerar o plano a partir das respostas.

## 4. Banco de dados (migração 68)

| Tabela ou mudança | Para quê |
|---|---|
| `faixa_faturamento_ordem` com faixas `ate_130k` e `130k_250k` | Corte do perfil em 130 mil |
| `config_landing_cliente`: mínimo de vendedores pode ser 0, faixa mínima `130k_250k`, texto para o parceiro encaminhar | Regra do perfil |
| `cadastros_cliente`: caminho `lead` ou `solo`, `formulario`, `formulario_passo`, `formulario_concluido_em`, `empresa_id` | Entrada |
| `indicacoes`: `cadastro_id` e `empresa_id` | Lead no funil e a empresa criada ao publicar o plano |
| `parceiros`: `cor_principal`, `cor_destaque`, `parceiro_origem_id` | Marca e origem do cliente |
| `formacao_conteudos`, `formacao_trilhas`, `formacao_trilha_itens`, `formacao_metodo`, `formacao_metodo_feito`, `formacao_progresso`, `formacao_certificados` | Formação |
| `diagnosticos_rapidos`, `respostas_diagnostico`, `calculos_empresa` | Ferramentas |
| `roteiros_diagnostico`, `prompts_ia`, `diagnosticos_lead` (com `modalidade` online ou presencial) | Consultoria; versão ativa trocada por `ativar_roteiro`, `ativar_prompt` e `nova_versao_prompt` |
| `planos_empresa`, `tarefas_empresa` (com `notas`), `acompanhamentos`, `avaliacoes_empresa` | Plano, tarefas, mensagens e a Matriz refeita pela empresa |

Todas com regras de acesso no banco: a empresa só vê o que é dela, o parceiro vê o resumo dos clientes do link, a Gestão e o time veem tudo.

## 5. Funções no servidor

| Função | O que faz |
|---|---|
| `cliente-parceiro` (atualizada) | Página com a marca do parceiro, cadastro com o novo perfil, salvar passo do formulário guiado, concluir e criar a conta |
| `gerar-plano` (nova) | Modos: `plano` (consultoria: conferência e plano em duas chamadas, para caber no limite de tempo da função), `conferencia`, `solo` (plano do formulário guiado; plano por regras se a IA falhar ou não houver chave), `continuar` (segunda etapa, chamada pela própria função) e `sugestao` (como fazer uma tarefa da empresa, de 2 a 4 passos). Lê o prompt ativo do banco, valida o JSON e tira travessões |
| `whatsapp-robo` (reuso) | Envia as mensagens de acompanhamento aprovadas no grupo |

## 6. Ordem de construção

1. Banco (migração 68) e testes no banco de desenvolvimento.
2. Página do cliente: formulário simples, perfil em 130 mil, lead no funil, marca do parceiro.
3. Formulário guiado, conta e confirmação por e-mail.
4. Plano por IA e por regras; área da empresa: Início, Plano, Tarefas, Formação, Ferramentas, Minha empresa.
5. Cartão do lead: diagnóstico, plano, acompanhamento; Gestão: conteúdos, roteiro e prompts, empresas.
6. Marca do parceiro no login, na área do parceiro e na área da empresa.
7. Conteúdo real, roteiro e prompt carregados em produção; capturas, auditoria e publicação.
8. Iscas, saída do Hub e textos públicos.

## 7. Pendências e dependências

| Item | Depende de |
|---|---|
| E-mail de confirmação e de continuar o formulário | Chave do Resend (`RESEND_API_KEY`) e remetente verificado (`EMAIL_FROM`) nas funções do Supabase. Sem a chave, a conta é criada já confirmada e o aviso fica para a Gestão. |
| Plano por IA | `ANTHROPIC_API_KEY` e `CRON_SECRET` nas funções do Supabase (opcional: `CLAUDE_MODEL_PLANO`). Sem a chave, o plano do formulário guiado sai por regras e o da consultoria não é gerado. |
| Usuários e respostas do Hub | Exportação pelo Igor |
| Link do Google Forms de horários | Fica com o consultor, fora do portal (sem botão nem configuração no portal) |
| Termo de consentimento da pesquisa | Aprovação do comitê de ética; até lá, a Matriz serve só ao diagnóstico |
| Reavaliação do mês 3 | Formato final da segunda aplicação da Matriz |
| Textos dos níveis Select, Premium e Elite nas páginas | Revisar para não sugerir liberação de cursos por nível |
