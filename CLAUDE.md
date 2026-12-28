# Portal Wise Partners

Especificações em `specs/`, princípios em `.specify/memory/constitution.md`, plano de UX em `docs/ux/PLANO_UX.md`.

## Interface e experiência

- **Regra número 1 de design: skill `apple-design`.** Ela manda na forma de todo o portal: layout, hierarquia, tipografia (fonte do sistema, espaçamento e entrelinha por tamanho), espaçamento, materiais translúcidos, movimento (resposta ao toque, interrupção, molas), modo claro e escuro e acessibilidade (menos movimento, menos transparência, mais contraste).
- A marca vem da skill `wise-design-system`: logo, verde menta como destaque e tom de voz. Exceção controlada (white label, 11/12/2026): na página do link do parceiro e na área da empresa que veio por esse link, o destaque segue a cor do parceiro, com o logo dele ao lado do da Wise. A troca é só por tokens (`src/lib/marca.ts`, com ajuste de contraste); componente nenhum usa a cor do parceiro direto. O resto do portal fica no verde menta. O login (/login, 17/12/2026) é o mesmo para todos, sem a marca do parceiro. Painéis, gráficos e camada de dados: skill `wise-dashboards`. As três valem acima de qualquer sugestão de estilo de outras skills de design (Impeccable, UI/UX Pro Max, Emil, shadcn), que entram como método, crítica e técnica.
- Cliente da Wise (26/12/2026, migração 101): todo cliente da Wise entra como parceiro no nível Aspirante e usa o portal do parceiro, com o selo "Cliente da Wise" (`cliente_grupo`). Só o cliente que veio pelo link de um parceiro tem a área da empresa com a marca dele. Quem compra acompanha em Contratações; quem vende, em RFP.
- Cliente do parceiro também pode ser parceiro (27/12/2026, migração 104). Quem define a área da consultoria é `parceiro_origem_id`, nunca `tipo_parceria`: a empresa segue com tarefas, plano, levantamento e a marca de quem a indicou mesmo depois de virar parceira. Antes da prova, o menu ganha só a seção "Tornar-se parceiro"; com os termos aceitos e a prova feita (`parceiro_aberto`), ela dá lugar às abas de parceiro (`comParceria`, em `src/lib/navegacao.ts`).
- Portal do gestor sem IA paga (01/2027): a leitura e a escrita com IA acontecem no Claude, não dentro do portal. O portal só junta os dados com lógica fixa e monta um texto para copiar (`src/lib/preparar.ts`, `TextoPronto` e `TextoParaCopiar` no kit). Não ligue chamada de IA a botão, rotina ou webhook do lado da Wise. As leituras da área do cliente do parceiro seguem como estão.
- Menu da Wise: Conversas (Mensagens, Conferir reuniões), Tarefas, Cadastros (Funil, Base Ativa, Campanhas), Comunidade (Vitrine, Lista), Clientes (Clientes indicados, RFP, Consultoria, Comissões), Resultados e Usuários (lista única, com o Ver como na linha da pessoa).
- Base Ativa (migração 107): "o Base Ativa", no masculino. O ciclo muda só pelas funções `base_ativa_*`; a tela nunca grava direto nas tabelas. Passos, pautas, entregas e textos ficam em `src/lib/baseAtiva.ts`; o conceito, em `docs/base-ativa/CONCEITO.md`.
- Resultados (migração 108): os números vêm de `resultados_bi`, e a lista por trás de cada número, de `resultados_bi_lista`. Número novo nasce no banco, com a lista que o explica.
- Cores só por tokens (`src/index.css`): os mesmos papéis no claro (`:root`) e no escuro (`.dark`). As áreas logadas seguem a escolha da pessoa (Minha conta, Aparência) ou o sistema; as páginas públicas ficam no escuro (`src/lib/tema.ts`). Para branco literal sobre foto ou cor sólida, use `puro`, não `white` (que acompanha o tema).
- UI/UX Pro Max serve só para consulta de tipo de gráfico e checklist de UX. Não aplicar estilos, paletas nem fontes dela.
- Antes de criar componente, procurar em `src/components/kit/`, no shadcn e na vitrine `/app/vitrine`. Componente novo vai para o kit e para a vitrine.
- Toda tela das áreas logadas começa com o banner (01/2027), acima do título, das abas da seção e de qualquer recado. Quem desenha é o layout (`TopoDaTela`), com o texto de `src/lib/telas.ts`: tela nova precisa de uma entrada lá (banner com ação e o nome da explicação do "i", em `explica`) e `noMenu` se for aba do menu. A explicação do botão "Entenda esta tela" mora em `src/components/entenda/` e é exclusiva: cada tela tem a própria cena, o próprio texto e a própria composição. Nunca repita o desenho de outra tela nem volte a um molde único (foto, parágrafos e lista de ícones); os exemplos usam só rótulos genéricos e fatos do programa, sem empresa, nome ou valor inventado. Para trocar o banner pela situação da pessoa, use `BannerDaTela`; nunca ponha banner no meio da página. Depois do banner vêm o `Cabecalho` e a pergunta que a tela responde, no subtítulo.
- Na Comunidade ninguém fala direto com a empresa: os botões abrem o WhatsApp do gerente de parcerias da conta e, para cliente da Wise, também o do consultor (`FalarSobreEmpresa`, migração 103).
- Toda tela e componente de dados tem os estados: carregando, vazio, erro, parcial, sem permissão.
- Gráficos só com shadcn chart (Recharts) e tokens `--chart-*`. Componente não agrega dados: o banco entrega séries prontas.
- Antes de dizer que terminou uma tela: capturas em 375, 768 e 1440 px com o seed de demonstração, crítica e auditoria do Impeccable sem itens críticos ou altos, nenhum texto com travessão.
- Nunca usar travessão nem meia-risca em textos, dados de exemplo ou mensagens.
- Dados de demonstração só por `supabase/seed_demo.sql`, nunca em migração e nunca no projeto de produção. Única exceção, pedida pelo patrocinador em 26/11/2026: as dez contas do Ver como criadas por `scripts/contas-demonstracao/`, com a marca `demonstracao` (fora dos números, das listas, das rotinas e dos e-mails do time real). Nada além delas.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
