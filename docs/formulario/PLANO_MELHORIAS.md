# Formulário do cliente do parceiro: o que existe e plano por fases

18/12/2026. Resposta ao pedido "melhorias do formulário Wise Partners" (60 itens, A a J). Nada foi alterado ainda: este
documento lista o que já existe, o que falta em cada item e a ordem de entrega. Cada fase só começa depois de a anterior
ser mostrada e aprovada.

## 1. O que existe hoje

### Caminho do cliente

| Etapa | Onde está | Como funciona hoje |
|---|---|---|
| Página do link | `src/pages/publico/LandingCliente.tsx`, textos padrão em `src/lib/paginas.ts` (`PADRAO_CLIENTE`) | `/c/<parceiro>` aceita o nome do parceiro (apelido) e o código antigo. Marca do parceiro por tokens (`src/lib/marca.ts`). |
| Cadastro curto | mesmo arquivo, função de banco `cadastrar_cliente_parceiro` (migração 68), chamada pela função `cliente-parceiro` | 6 campos: nome, e-mail, WhatsApp (com máscara), empresa, pessoas que vendem, faixa de faturamento. Duas caixas: autorizo o parceiro (opcional) e privacidade (obrigatória). Campo oculto `website` como armadilha. |
| Roteamento | mesma função | Perfil da reunião (`config_landing_cliente`): faixa a partir de R$ 300 mil **e** 2 ou mais vendedores. No perfil vira lead da Wise (sem questionário). Fora do perfil vai ao questionário guiado. |
| Questionário guiado | `src/pages/publico/FormularioEmpresa.tsx`, perguntas em `src/lib/hub/formulario.ts` | `/c/<parceiro>/plano?id=&chave=`. 9 passos por blocos do Hub (empresa, números, mercado, time, demanda, dados, rotina, processo, pessoas), depois as 25 frases todas juntas, depois o acesso. Salva sozinho 1,5 s depois de cada mudança. |
| Matriz | mesmo arquivo, frases em `src/lib/diagnostico.ts` | As 25 frases e a escala 1 a 5 são idênticas às do pedido. O cliente não tem "Não sei" (o consultor tem, nota 0, migração 72). |
| Acesso | mesmo arquivo e função `concluir_formulario_cliente` (migração 83) | E-mail novo cria a conta; e-mail de outro tipo de conta pede outro e-mail; cliente do parceiro entra com a senha. |
| Plano | função `gerar-plano` (modo solo, prompt `planejamento_solo`, plano por regras como reserva) | Plano publicado na área da empresa (`/parceiro`), com tarefas e trilha. |

### Diagnóstico 360 já guardado no portal

A tabela `roteiros_diagnostico` tem o roteiro v3 ativo, que é exatamente o questionário descrito no pedido:

| Bloco do roteiro | Perguntas | Essenciais |
|---|---|---|
| 0 Abertura (combinados e pesquisa) | 4 | 2 |
| 1 Empresa e números | 10 | 7 |
| 2 Identidade e posicionamento, mais matriz | 7 | 4 |
| 3 Demanda e aquisição, mais matriz | 8 | 4 |
| 4 Conversão e experiência, mais matriz | 11 | 5 |
| 5 Expansão e retenção, mais matriz | 8 | 4 |
| 6 Governança e pessoas, mais matriz | 13 | 7 |
| 7 Fechamento | 6 | 3 |
| 8 Dados a enviar no grupo | 11 | 6 |

Cada pergunta do roteiro já tem id (1.1, 2.3...), texto, ajuda para o consultor e a marca de essencial. O questionário do
cliente vai apontar para esses ids. Assim o item 53 (exportar no formato do roteiro) sai quase de graça e o formulário
nunca se afasta do diagnóstico.

### Peças que já servem

- E-mail transacional (Resend), rotinas agendadas com `CRON_SECRET`, robô de WhatsApp da Wise (mensageria).
- Arquivos enviados pelo cliente (`dados_pedidos`, migração 71), hoje usados pelos leads da consultoria.
- Proteção de 180 dias para cliente já indicado, na criação do lead.
- Medição (Meta e GA4) só depois do consentimento, na página do link.

### Dados em produção

4 cadastros de cliente ao todo, 1 com respostas no questionário, 1 concluído, 2 planos. Três deles são testes da própria
Wise. A migração das respostas antigas é pequena, mas vai ser feita por função e testada do mesmo jeito.

## 2. Situação de cada item

Legenda: **existe** (só conferir), **parcial** (existe e precisa de ajuste), **novo**.

### A. Página e cadastro

| Item | Situação | Observação |
|---|---|---|
| 1. "+225" repetido | parcial | Na página do cliente o número aparece 5 vezes (faixa de número, um benefício, "quem está com você", faixa final e pergunta frequente). Fica um só, na faixa de número, editável em Páginas. |
| 2. Cadastro com 5 campos e retomada | parcial | Sai "pessoas que vendem". Hoje cada envio cria um cadastro novo, mesmo com o mesmo e-mail (há 3 do mesmo e-mail em produção). |
| 3. Faixas novas | novo | Faixas antigas continuam valendo nos cadastros antigos (rótulo e ordem). |
| 4. Roteamento | parcial | O corte de R$ 300 mil já existe. Falta a tela própria de quem passa do corte e tirar a regra dos 2 vendedores do roteamento. |
| 5. WhatsApp e e-mail | parcial | Máscara e validação existem. Código de confirmação entra junto com o acesso sem senha (fase 3). |
| 6. Armadilha anti-robô | parcial | O campo existe, mas tem rótulo e pode ser preenchido pelo autocompletar. Falta limite por IP e trava de duplo clique no servidor. |
| 7. Consentimento | parcial | Reescrever: o que o parceiro vê e o que não vê. |
| 8. Atribuição | parcial | Guarda parceiro e UTMs, mas cada envio é um cadastro novo, então não há "parceiro de origem" a proteger. Passa a haver com o e-mail único. |

### B. Estrutura

| Item | Situação | Observação |
|---|---|---|
| 9. Passos na ordem do diagnóstico | novo | Hoje são blocos do Hub. |
| 10. Pilar e ângulo por campo | novo | |
| 11. Essenciais e "Quero contar mais" | novo | A marca de essencial já existe no roteiro v3. |
| 12. Perguntas adaptativas | novo | |
| 13. Tempo por etapa e barra clicável | parcial | Existe barra de passos, sem tempo e sem pulo. |
| 14. Retomada e lembretes de 24 h e 72 h | novo | |

### C. Formatos de resposta (15 a 22)

Hoje há texto, texto longo, valor em R$, percentual, número, sim ou não e lista. Chips, faixas, grade de 12 meses, listas
repetíveis de produto e de time e ditado por voz são **novos**. O "Em parte" e "Não sei" (16) é **novo**. Os campos de
número usam "0" como exemplo (22), o que parece valor preenchido.

### D. Definições (23 a 28)

**Novo** em todas. Entram como texto de ajuda e, quando precisam, como pergunta complementar (vendas para o mesmo grupo,
tipo de margem, regra de cliente inativo).

### E. Fechamento (29 a 32)

**Novo**. O bloco 7 do roteiro já tem parte disso.

### F. Valor durante o preenchimento (33 a 41)

Tudo **novo**, exceto o contador (39), que é **parcial**: existe a contagem do passo, não a "X de 25". A comparação com
empresas parecidas (40) só aparece com 20 empresas no mesmo recorte; com a base de hoje não aparece.

### G. Envio de dados (42 a 44)

**Parcial**. O envio de arquivos existe para os leads da consultoria. O cálculo automático do relatório de pedidos (RFV,
curva ABC, concentração, recompra, carteira por vendedor) é **novo**.

### H. Acesso e plano (45 a 50)

Acesso com senha **existe**. Prévia antes do acesso, acesso sem senha, plano no formato da devolutiva, meta em escada,
PDF, resumo para WhatsApp e reavaliação em 90 dias são **novos** ou **parciais** (o plano por IA já existe com outra forma).

### I. Painéis (51 a 53)

**Parcial**. O parceiro recebe aviso de que o cliente se cadastrou; não vê etapa. A Wise vê o cadastro, sem funil por
etapa. Exportação no formato do roteiro é **nova**.

### J. Acessibilidade e qualidade (54 a 60)

| Item | Situação |
|---|---|
| 54. Grupo de opções com a pergunta | Sim e Não já usa `radiogroup` com a pergunta; a matriz usa `fieldset` e `legend`. Conferir no leitor de tela e padronizar. |
| 55. Lista suspensa | A lista do shadcn fecha ao rolar. Trocar por seletor nativo no celular. |
| 56. Contraste, foco, 44 px | Rótulos da escala com 11 px e alvos menores que 44 px na matriz. |
| 57. 375 px | Conferir em todos os passos. |
| 58. "Responsável" e "Quem vai executar" | Novo com o fechamento. |
| 59. Sem conexão | Novo: cópia local e reenvio. |
| 60. Eventos de análise | Novo: início, conclusão, abandono, campo mais pulado, sem conteúdo das respostas. |

## 3. Como as respostas antigas e os links continuam valendo

1. **Links.** `/c/<parceiro>` e `/c/<parceiro>/plano?id=&chave=` não mudam. A chave continua sendo o que abre o
   questionário. O link de retomada é o mesmo formato.
2. **Versão do questionário.** Cada cadastro ganha `questionario_versao`. Os atuais ficam na versão 1 (blocos do Hub).
   A versão 2 é a do Diagnóstico 360.
3. **Migração.** Uma função de banco converte cada resposta da versão 1 para o id da versão 2 por uma tabela de
   correspondência (por exemplo `numeros.faturamento_mensal` vira a pergunta 1.2 com origem "informado"). O que não tiver
   par fica guardado em "respostas antigas", visível para a Wise, e nada é apagado: a coluna `formulario` original fica
   como cópia.
4. **Sim ou não.** `true` vira "sim" e `false` vira "nao". A tela lê os dois formatos enquanto houver cadastro antigo.
5. **Faixas.** As antigas continuam no rótulo e na ordem (`faixa_faturamento_ordem`). Os cadastros antigos não são
   reclassificados.
6. **Matriz.** As 25 notas já usam a chave `pilar.angulo`, igual à versão 2. Só ganham a data da resposta.

## 4. Onde fica a configuração do questionário

O pedido diz que pilares, perguntas e frases devem vir de um arquivo de configuração, para a Wise mudar sem mexer no
código. Proposta:

- Uma tabela `questionarios` (versão, conteúdo, ativo), no mesmo molde de `roteiros_diagnostico`.
- Cada pergunta do cliente aponta para o id do roteiro (`roteiro: "1.3"`), com pilar, ângulo, essencial, formato,
  opções, ajuda ("por que perguntamos") e tempo estimado.
- A versão inicial vem de um arquivo no repositório e é carregada por migração. A tela para a Wise editar fica para a
  fase 5, ao lado de Roteiro.
- Mudou o diagnóstico: nova versão. Quem já começou termina na versão em que começou.

## 5. Fases

### Fase 1, ajustes rápidos (itens 1, 2, 3, 4, 6, 7, 8, 14, 16, 22, 39, D, J)

Banco (migração 84):
- E-mail único (ver decisão 2), `questionario_versao`, `iniciado_em`, `ultima_atividade_em`, `passo_atual`.
- Faixas novas e ordem; roteamento só pela faixa.
- Limite de envios por IP e por e-mail no cadastro; o segundo clique devolve o mesmo cadastro.
- Pedido de retomada: manda o link ao e-mail e ao WhatsApp cadastrados, sem dizer na tela se o e-mail existe.
- Rotina de lembretes de 24 h e 72 h para quem parou no meio, uma vez cada, com descadastro.

Telas:
- Página: "+225" uma vez só; cadastro com 5 campos; explicação da faixa; consentimento novo; armadilha de verdade.
- Tela de quem passa de R$ 300 mil, com o lead criado na hora com a etiqueta do parceiro.
- "Continuar de onde parei" na página e no link de retomada.
- Questionário (ainda nos passos atuais): Sim, Em parte, Não, Não sei em toda pergunta de sim ou não; definições e "por
  que perguntamos" nas perguntas de número; exemplos no lugar do "0" com a unidade dentro do campo; contador "X de 25";
  e-mail do acesso já preenchido.
- Acessibilidade: seletor nativo no celular, 44 px, rótulos da escala maiores, foco visível, cópia local sem conexão,
  eventos de análise.

Entrega: registro de mudanças, capturas em 375 e 1440, teste de ponta a ponta com empresa fictícia (8 pessoas, R$ 180
mil por mês), teste de retomada, links antigos abertos, lista curta de decisões.

### Fase 2, estrutura do Diagnóstico 360 (itens 9 a 13, 35, 36, 37)

- Questionário versão 2 vindo da configuração: combinados, empresa em números em duas partes, os 5 pilares com as
  frases no fim de cada um, envio de dados, fechamento, acesso.
- Essenciais primeiro; "Quero contar mais" abre as outras perguntas do pilar. Alvo de 25 a 35 minutos só com essenciais.
- Perguntas adaptativas (exemplos e formato pelo segmento e porte).
- "Não sei" nas frases, fora da média; nota 4 ou 5 abre o pedido de exemplo.
- Radar dos 5 pilares que se forma ao fechar cada pilar, e grade 5 x 5 ao fim.
- Tempo por etapa e barra clicável com o que está incompleto.
- Migração das respostas da versão 1.

### Fase 3, valor durante o preenchimento (itens 5, 15 a 21, 33, 34, 41, 45, 46)

- Formatos novos: chips com "Outro", faixas, grade de 12 meses, listas de produto e de time, ditado por voz e anexos.
- Mini-retrato ao fim de "Sua empresa em números" e alertas de coerência que não bloqueiam.
- "Copiar respostas" ao fim de cada etapa.
- Prévia (retrato e 3 pontos) antes do acesso; acesso por código de 6 dígitos ou link mágico, com senha opcional.

### Fase 4, dados e plano (itens 29 a 32, 38, 42 a 44, 47 a 50)

- Envio de dados com as 11 saídas e o guia de exportação; cálculos do relatório de pedidos; apagar os arquivos em até 30
  dias.
- Percepção x dados; plano no formato da devolutiva; meta em escada; PDF e resumo para WhatsApp; reavaliação em 90 dias.
- Fechamento: quem executa, ritmo, quanto pode investir, as 3 maiores dores.

### Fase 5, painéis (itens 40, 51 a 53 e o editor da configuração)

- Parceiro: situação do cliente, etapa e última atividade, só com o consentimento.
- Wise: funil por parceiro, abandono e tempo por etapa, leads acima de R$ 300 mil, fila por nota e pilar mais fraco,
  aceite da pesquisa.
- Exportação no formato do roteiro; comparação com empresas parecidas quando houver 20 no recorte; editor do
  questionário.

## 6. Conflitos com as regras do projeto

- **Fonte Inter.** O pedido fala em Inter. A regra número 1 de design do portal (`CLAUDE.md`, skill `apple-design`) usa a
  fonte do sistema. Proposta: manter a fonte do sistema. Trocar para Inter muda o portal inteiro e precisa de decisão.
- **Cores.** #101012 e #00e193 já são os tokens do tema escuro e do verde menta. Na página do link e na área do cliente que
  veio por ela, o destaque segue a cor do parceiro (exceção aprovada em 11/12/2026).
- **Travessão e emojis.** Já proibidos no projeto.
- **Termos em inglês.** CRM, ERP, ticket e funil ganham uma frase de explicação na primeira vez em que aparecem.

## 7. Decisões para a Wise

| # | Decisão | Recomendação |
|---|---|---|
| 1 | Quem passa de R$ 300 mil também pode preencher o questionário? | Sim, opcional: "Adiante o diagnóstico" encurta a reunião. O lead é criado de qualquer jeito. |
| 2 | E-mail único por parceiro ou no portal todo? | No portal todo. O primeiro parceiro fica como origem; quem chega por outro link cai na retomada e o segundo link fica registrado como contato, sem trocar a origem. |
| 3 | A regra dos 2 vendedores sai do roteamento? | Sai. O roteamento fica só pela faixa; o número de vendedores vem na pergunta 1.3 e informa o consultor. |
| 4 | "Agendar" na tela de quem passa de R$ 300 mil | Sem agenda online por enquanto: a Wise chama no WhatsApp em até 24 horas úteis, como hoje. Se houver link de agenda, entra no lugar. |
| 5 | Lembretes de retomada pelo WhatsApp | Pelo e-mail desde a fase 1. Pelo WhatsApp só pelo robô da Wise, que depende do computador ligado; a mensagem entra na fila e sai quando ele estiver ligado. |
| 6 | Aviso ao parceiro quando o cliente se cadastra | Hoje sai sempre, com o nome da empresa. Manter o aviso de cadastro (é o que dá a comissão) e mostrar etapa e situação só com o consentimento. |
| 7 | Fonte Inter | Manter a fonte do sistema (ver seção 6). |
| 8 | Arquivos apagados em 30 dias | Só no caminho gratuito. Na consultoria os arquivos seguem as regras atuais. |
