# Graph Report - wise-partners  (2026-12-06)

## Corpus Check
- 420 files · ~503,431 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 3, .bat 3, .command 2)

## Summary
- 3639 nodes · 14376 edges · 157 communities (127 shown, 30 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 312 edges (avg confidence: 0.85)
- Token cost: 751,460 input · 0 output

## Graph Freshness
- Built from commit: `a9d3b180`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- WhatsAppEmpresa.tsx
- 20261024000012_onboarding_capacitacao.sql
- FormularioCadastro.tsx
- Resultados.tsx
- Trilha.tsx
- public.parceiros
- AssinarContrato.tsx
- mensagens/dados.ts
- Seções, tarefas e visões
- useAuth
- 20261023000004_regras.sql
- Testes e ajuda
- react
- Rotas do App
- rotulos.ts
- AppLayout.tsx
- landing.ts
- public.indicacoes
- tema.ts
- Pilula
- package.json
- public.perfis
- AbaLinhaTempo.tsx
- AbaOnboarding.tsx
- sheet.tsx
- dependencies
- Entrar.tsx
- ok
- LandingParceiros.tsx
- Diagnóstico de UX por tela
- Mensagens.tsx
- Campos do editor de páginas
- PorEmpresa.tsx
- Ferramentas de desenvolvimento
- RegistroContatoDialog.tsx
- ContratoPadrao
- Indicadores.tsx
- index.mjs
- dadosV2.ts
- Certificado em PDF
- Briefing técnico da v1
- Tabelas de configuração e PDF
- Playbook do programa
- ConhecerWise.tsx
- relatorio-semanal/index.ts
- 20261024000010_custos_esforco.sql
- Blocos da landing e vídeo
- gestao/formato.ts
- public.cadastros_cliente
- cadastro-parceiro/index.ts
- Cruzamento e maturidade (banco)
- whatsapp-robo/index.ts
- Configuração do TypeScript (app)
- Quadro
- 20261023000005_rfp_painel_rotinas.sql
- public.empresas_grupo
- leitura.ts
- Configuração do shadcn
- Scripts Python
- cn
- Autodiagnóstico
- Instruções do projeto e contratos
- catalogo/dados.ts
- Constituição e princípios
- Categorias de parceiros
- useAuth
- cruzamento.ts
- IA e categorias na RFP
- Spec da v1 e referências
- ai-gateway/index.ts
- Catalogo.tsx
- Deploy e dados de demonstração
- public.whatsapp_grupos
- Configuração do TypeScript (node)
- Regras de interface do CLAUDE.md
- Níveis e ICP (instruções)
- Button
- Configuração do TypeScript (base)
- Sistema de design e tokens
- Tarefas da v1 e alertas
- Nível, ranking e regras (RPC)
- Princípios de acesso e login
- Landings e textos legais
- Diagnóstico de UX e divergências
- Convenções da v2
- Membros.tsx
- Inicio.tsx
- Scripts do package.json
- tailwindcss
- badge.tsx
- vite
- Indicação protegida (RPC)
- Resultado do canal e custos (RPC)
- Checklists e briefing da v2
- Servidores MCP
- PaginaRfp.tsx
- Procurar.tsx
- AuthCtx
- seed_demo.sql
- API do banco e migrações v2
- Cruzamento e banco local
- Nível híbrido e coleta de parcerias
- Metas e ICP
- public.resultados_interacao
- Parceria institucional (playbook)
- Desligamento e rotinas
- Painel, fases e carteira por pessoa
- BlocoMetas.tsx
- 20261204000052_whatsapp_grupos_wise_partners.sql
- contrato.ts
- oggOpus.ts
- Script de testes do banco
- Bolha.tsx
- 20261024000011_recrutamento_nivel_entrada.sql
- public.leituras_ia
- Leitor.tsx
- Documentos internos
- Robô do WhatsApp do Portal Wise Partners
- 20261122000033_catalogo_parceiros.sql
- Campanhas.tsx
- pdf.ts
- eslint.config.js
- ParceiroLayout.tsx
- Comunidade.tsx
- ia.ts
- urlImagemEmpresa
- cors.ts
- portal/dados.ts
- CalendarioReunioes.tsx
- AvatarEmpresa
- MetaContrapartida.tsx
- SemAcesso.tsx
- 20261120000029_paginas_editaveis.sql
- ajustes_20261206.sql
- pdf-lib
- @radix-ui/react-alert-dialog
- @radix-ui/react-checkbox
- @radix-ui/react-dialog
- @radix-ui/react-separator
- @radix-ui/react-slot
- @radix-ui/react-switch
- read-excel-file@^5.8.8
- @supabase/supabase-js

## God Nodes (most connected - your core abstractions)
1. `Button` - 286 edges
2. `cn()` - 278 edges
3. `public.parceiros` - 233 edges
4. `toastErro()` - 207 edges
5. `useAuth()` - 169 edges
6. `react` - 153 edges
7. `public.perfis` - 143 edges
8. `lucide-react` - 137 edges
9. `Carregando()` - 126 edges
10. `Input` - 125 edges

## Surprising Connections (you probably didn't know these)
- `Trecho de CLAUDE.md sobre interface (versao inicial)` --semantically_similar_to--> `CLAUDE.md (instrucoes do projeto)`  [INFERRED] [semantically similar]
  docs/ux/CLAUDE_md_trecho.md → CLAUDE.md
- `Cores dos niveis Elite, Premium, Select (so em selos)` --references--> `Constituicao do Portal Wise Partners`  [INFERRED]
  DESIGN.md → .specify/memory/constitution.md
- `Rascunho de contexto do produto para o init do Impeccable` --semantically_similar_to--> `Cinco principios do produto (pergunta por tela, numero com contexto, registrar rapido)`  [INFERRED] [semantically similar]
  docs/ux/PRODUCT_rascunho.md → PRODUCT.md
- `enviar()` --indirect_call--> `icp()`  [INFERRED]
  src/pages/publico/IndicacaoLink.tsx → supabase/functions/_shared/paginas.ts
- `Edge Functions (ai-gateway, rfp-publica, indicacao-publica, cruzamento-carteiras, backup)` --implements--> `Cruzamento de carteiras (so CNPJ, sem guardar lista do parceiro)`  [INFERRED]
  README.md → .specify/memory/constitution.md

## Import Cycles
- 2-file cycle: `src/components/catalogo/Componentes.tsx -> src/components/catalogo/PaginaEmpresa.tsx -> src/components/catalogo/Componentes.tsx`

## Hyperedges (group relationships)
- **Paginas publicas de entrada e seus textos legais** — docs_landing_parceiros, docs_landing_clientes, docs_textos_legais_termo_adesao_2026_11_07, docs_textos_legais_politica_privacidade_2026_11_07 [EXTRACTED 0.90]
- **Principios da constituicao que governam o programa** — _specify_memory_constitution_fonte_unica_da_verdade, _specify_memory_constitution_cada_publico_ve_so_o_seu, _specify_memory_constitution_regras_configuraveis, _specify_memory_constitution_regras_sao_lei, _specify_memory_constitution_canal_se_mede_pelo_resultado [EXTRACTED 0.95]
- **Regras do programa: nivel, pacote e status de atividade** — specs_001_portal_wise_partners_spec_niveis, specs_001_portal_wise_partners_spec_pacotes, specs_001_portal_wise_partners_spec_status_atividade, specs_001_portal_wise_partners_referencias_programa_playbook_wise_partners_v3_1_regua_comercial, specs_001_portal_wise_partners_referencias_programa_playbook_wise_partners_v3_1_pacotes, specs_001_portal_wise_partners_referencias_programa_instrucoes_projeto_wise_partners_niveis [EXTRACTED 0.95]
- **Cadeia de calculo do ROI do canal** — specs_002_evolucao_metodo_octo_spec_custo_hora, specs_002_evolucao_metodo_octo_spec_catalogo_atividades_esforco, specs_002_evolucao_metodo_octo_spec_custos_esforco, specs_002_evolucao_metodo_octo_spec_resultado_canal_roi, specs_002_evolucao_metodo_octo_api_banco_resultado_canal_fn [EXTRACTED 1.00]
- **Fluxo de indicacao protegida (link, nucleo, protecao, SLA, qualidade)** — specs_002_evolucao_metodo_octo_spec_link_indicacao, specs_002_evolucao_metodo_octo_briefing_tecnico_edge_indicacao_publica, specs_002_evolucao_metodo_octo_briefing_tecnico_registrar_indicacao_core, specs_002_evolucao_metodo_octo_spec_protecao_180_dias, specs_002_evolucao_metodo_octo_spec_sla_indicacoes, specs_002_evolucao_metodo_octo_spec_nota_qualidade_indicacao [EXTRACTED 1.00]
- **Defeitos de acessibilidade repetidos por copia: rotulo, foco e teclado** — docs_ux_diagnostico_partes_b_detector_auditoria_campos_sem_rotulo, docs_ux_diagnostico_partes_b_detector_auditoria_foco_quase_invisivel, docs_ux_diagnostico_partes_b_detector_auditoria_indicacoes_teclado_p0, docs_ux_diagnostico_partes_a2_indicacoes_comissoes_baseativa_atividades_config_problemas_comuns_c1_c8 [INFERRED 0.85]
- **Fluxo de assinatura: Quadro, minuta, aprovacao do Diretor, assinatura e onboarding** — specs_001_portal_wise_partners_spec_quadro_identificacao, specs_001_portal_wise_partners_spec_geracao_contrato, specs_001_portal_wise_partners_spec_aprovacao_diretor, specs_001_portal_wise_partners_referencias_programa_playbook_wise_partners_v3_1_minuta_aprovacao, specs_001_portal_wise_partners_referencias_programa_playbook_wise_partners_v3_1_onboarding, specs_001_portal_wise_partners_plan_contrato_navegador [INFERRED 0.85]
- **Fluxo de RFP: pedido, recomendacao por IA, selecao de 3 opcoes e pagina publica** — specs_001_portal_wise_partners_spec_pedido_rfp, specs_001_portal_wise_partners_spec_regra_tres_opcoes, specs_001_portal_wise_partners_spec_pagina_publica_rfp, specs_001_portal_wise_partners_briefing_tecnico_recomendacao_rfp_filtro, specs_001_portal_wise_partners_plan_pagina_publica_edge, specs_001_portal_wise_partners_briefing_tecnico_ai_gateway [INFERRED 0.85]
- **Regras de design que valem para todo o portal** — claude_regra_apple_design, claude_wise_design_system_skill, claude_cores_so_por_tokens, design_regra_do_sinal_menta, design_regra_do_par_e_do_material [INFERRED 0.85]
- **Falhas da pagina publica de RFP vistas pelo cliente final** — docs_ux_diagnostico_partes_a3_portal_rfp_rfp_erro_rede_vira_link_indisponivel, docs_ux_diagnostico_partes_a3_portal_rfp_rfp_sem_open_graph, docs_ux_diagnostico_partes_a3_portal_rfp_rfp_fichas_nao_comparaveis, docs_ux_diagnostico_partes_c_break_ui_rfp_cortada_375, docs_ux_diagnostico_partes_b_detector_auditoria_rfp_lcp_e_main [INFERRED 0.85]
- **Ciclo de vida do nivel do parceiro** — specs_002_evolucao_metodo_octo_spec_scorecard_entrada, specs_002_evolucao_metodo_octo_spec_nivel_por_resultado, specs_002_evolucao_metodo_octo_spec_revisao_trimestral, specs_002_evolucao_metodo_octo_spec_rebaixamento_nunca_automatico, specs_002_evolucao_metodo_octo_spec_desligamento [INFERRED 0.85]
- **Telas que abrem como lista ou grade sem as camadas de painel (heroi, apoio, grafico, acao)** — docs_ux_diagnostico_partes_a1_painel_parceiros_ficha_painel_sem_hierarquia, docs_ux_diagnostico_partes_a1_painel_parceiros_ficha_funil_sem_grafico, docs_ux_diagnostico_partes_a2_indicacoes_comissoes_baseativa_atividades_config_indicacoes_sem_camadas, docs_ux_diagnostico_partes_a2_indicacoes_comissoes_baseativa_atividades_config_atividades_sem_graficos, docs_ux_diagnostico_partes_a1_painel_parceiros_ficha_cinco_camadas_wise_dashboards [INFERRED 0.85]

## Communities (157 total, 30 thin omitted)

### Community 0 - "WhatsAppEmpresa.tsx"
Cohesion: 0.16
Nodes (26): BotaoSecao(), casaBusca(), emGrupos(), ListaLateral(), NavegacaoSecoes(), normalizarBusca(), ordenarSecoes(), Secao (+18 more)

### Community 1 - "20261024000012_onboarding_capacitacao.sql"
Cohesion: 0.07
Nodes (36): on_auth_user_created, public.certificados, public.concluir_modulo(), public.corrigir_teste(), public.pessoas_certificadas(), public.publicar_trilha(), public.responsavel_certificado(), public.trg_perfil_certificados() (+28 more)

### Community 2 - "FormularioCadastro.tsx"
Cohesion: 0.14
Nodes (24): Campo(), COMO_CONHECEU, ETAPAS, Etapas(), Form, FormularioCadastro(), avancar(), enviar() (+16 more)

### Community 3 - "Resultados.tsx"
Cohesion: 0.09
Nodes (33): ChartConfig, ChartContainer, ChartContext, ChartContextProps, ChartLegendContent, ChartStyle(), ChartTooltipContent, getPayloadConfigFromPayload() (+25 more)

### Community 4 - "Trilha.tsx"
Cohesion: 0.11
Nodes (32): baixarCertificadoPdf(), Certificado, HORAS_NOVA_TENTATIVA, liberaNovaTentativaEm(), Modulo, Pergunta, Progresso, Tentativa (+24 more)

### Community 5 - "public.parceiros"
Cohesion: 0.03
Nodes (97): public.catalogo_contrapartidas, public.niveis, public.pacotes, ciclo_ativo_por_parceiro, parceiro_uma_principal, parceiros_cnpj_unico, public.base_ativa_encontros, public.ciclos_base_ativa (+89 more)

### Community 6 - "AssinarContrato.tsx"
Cohesion: 0.16
Nodes (13): FormularioDados(), enviar(), AceiteContrato, CampoParceiro, CAMPOS_PARCEIRO, camposDoParceiro(), CHAVE_CONTRATO, ContratoDoParceiro (+5 more)

### Community 7 - "mensagens/dados.ts"
Cohesion: 0.10
Nodes (26): ConvidarContatos(), ContatoConvite, ConversaDaEmpresa, Envio, GrupoMensagens, guardarFotoGerada(), linkAssinado(), linkWhatsApp() (+18 more)

### Community 8 - "Seções, tarefas e visões"
Cohesion: 0.08
Nodes (45): aberta(), Comentario, diasAte(), faixaPrazo(), FAIXAS_PRAZO, GRUPOS_REGRA, iniciais(), ItemChecklist (+37 more)

### Community 9 - "useAuth"
Cohesion: 0.04
Nodes (167): ComissaoItem(), Dado(), Comissao, ESTADOS_TODOS, estadosPermitidosFinanceiro(), ROTULO_PARCELA, SELECT_COMISSAO, CampoDef (+159 more)

### Community 10 - "20261023000004_regras.sql"
Cohesion: 0.04
Nodes (53): public.criterios_icp, public.atualizar_estado_comissao(), public.calcular_status(), public.definir_acesso_usuario_parceiro(), public.is_etapa_perda(), public.notificar(), public.notificar_parceiro(), public.notificar_responsavel() (+45 more)

### Community 11 - "Testes e ajuda"
Cohesion: 0.07
Nodes (39): vitest, P, pool, prepararDados(), Q, transacao(), U, visita() (+31 more)

### Community 12 - "react"
Cohesion: 0.11
Nodes (46): lucide-react, react, sonner, @tanstack/react-query, Encontro, MOTIVOS_NAO_REALIZADO, Situacao, Proposta (+38 more)

### Community 13 - "Rotas do App"
Cohesion: 0.07
Nodes (47): App(), BaseAtiva, Capacitacao, ClientesGrupo, Comissoes, Comunicados, Conta, ContratoPadrao (+39 more)

### Community 14 - "rotulos.ts"
Cohesion: 0.11
Nodes (18): AGRUPAMENTOS_RESULTADO, EIXOS_MATURIDADE, ESTADOS_ACAO_WISE, ESTADOS_BASE_ATIVA, ESTADOS_DESLIGAMENTO, ESTADOS_PEDIDO_RFP, ETAPAS_PAINEL, FASES_PROGRAMA (+10 more)

### Community 15 - "AppLayout.tsx"
Cohesion: 0.11
Nodes (29): AbasDaSecao(), AppLayout(), BarraUsuario(), BotaoRegistro(), Estrutura(), Navegacao(), Sino(), useSecoes() (+21 more)

### Community 16 - "landing.ts"
Cohesion: 0.10
Nodes (21): CABECALHOS, capturarOrigem(), carregarTexto(), CHAVE, CHAVES_ORIGEM, ConfigComunidade, DadosPagina, enviarCliente() (+13 more)

### Community 17 - "public.indicacoes"
Cohesion: 0.14
Nodes (65): public.empresas_grupo, public.etapas_funil, public.tipos_atividade, public.comprovacoes, public.contrapartidas, public.propostas_ficha, public.proximos_passos, public.tarefas_onboarding (+57 more)

### Community 18 - "tema.ts"
Cohesion: 0.21
Nodes (14): OPCOES, SeletorAparencia(), Toaster(), ToasterProps, aplicarTema(), areaComTema(), definirPreferencia(), lerPreferencia() (+6 more)

### Community 19 - "Pilula"
Cohesion: 0.06
Nodes (87): EncontroLinha(), situacaoDe(), SituacaoSelo(), useCertificados(), ListaCertificados(), CampoInput(), Pilula(), SeloEstado() (+79 more)

### Community 20 - "package.json"
Cohesion: 0.09
Nodes (22): @dnd-kit/core@6.3.1, docxtemplater@^3.71.1, ogg-opus-decoder@^1.7.5, papaparse@^5.7.0, @radix-ui/react-dropdown-menu@^2.2.1, @radix-ui/react-tooltip@^1.4.1, recharts@^2.15.4, tailwind-merge@^3.7.0 (+14 more)

### Community 21 - "public.perfis"
Cohesion: 0.07
Nodes (36): public.config(), public.config_int(), public.feriados, public.is_admin(), public.is_consultor(), public.is_dia_util(), public.is_diretor(), public.is_financeiro() (+28 more)

### Community 22 - "AbaLinhaTempo.tsx"
Cohesion: 0.10
Nodes (21): Anexo, CAMPOS, DadosTimeline, dataOrdenavel(), descreverItem(), DocumentoLinha, Historico, IndicacaoLinha (+13 more)

### Community 23 - "AbaOnboarding.tsx"
Cohesion: 0.08
Nodes (60): abrirArquivoTrilha(), BUCKET_TRILHAS, Certificado, Modulo, Pergunta, Progresso, Tentativa, Trilha (+52 more)

### Community 24 - "sheet.tsx"
Cohesion: 0.19
Nodes (17): PainelAvisos(), CadastroCompleto, dataHora(), DetalheCadastro(), foneWhats(), Grupo(), INTERESSE, Linha() (+9 more)

### Community 25 - "dependencies"
Cohesion: 0.06
Nodes (34): dependencies, class-variance-authority@^0.7.1, clsx@^2.1.1, cmdk@^1.1.1, date-fns@^4.4.0, lucide-react@^1.61.0, @pdf-lib/fontkit@^1.1.1, pizzip@^3.3.0 (+26 more)

### Community 26 - "Entrar.tsx"
Cohesion: 0.26
Nodes (15): CampoSenha(), CamposNovaSenha(), FormTrocarSenha(), salvar(), TrocarSenha(), mensagemErroAcesso(), MINIMO_SENHA_PESSOAL, problemaSenhaPessoal() (+7 more)

### Community 27 - "ok"
Cohesion: 0.15
Nodes (16): PessoaInterna, trimestreDe(), trimestresProximos(), useConfiguracao(), usePessoasInternas(), Categoria, EventoRfp, OpcaoComNome (+8 more)

### Community 28 - "LandingParceiros.tsx"
Cohesion: 0.11
Nodes (43): Logo(), FaixaEvento(), FaixaLogos(), QuadroValorHub(), Secao(), SecaoDepoimentos(), BarraFixa(), EsqueletoPagina() (+35 more)

### Community 29 - "Diagnóstico de UX por tela"
Cohesion: 0.06
Nodes (14): A1 Avaliacao de design: Painel, Parceiros e Ficha do parceiro, Botao flutuante Registrar contato cobre conteudo no celular, Cinco camadas de painel (skill wise-dashboards), Metodo: heuristicas de Nielsen, carga cognitiva e personas (Impeccable critique A), A2 Avaliacao A: Indicacoes, Comissoes, Base Ativa, Atividades e Configuracoes, Problemas comuns C1 a C8 (kit nao usado, estados genericos, rotulos, color-scheme, botao flutuante, URL, calculo no componente), A3 Portal do parceiro (Inicio, Indicacoes) e pagina publica de RFP, Persona: dono da empresa parceira no celular (Casey, Jordan, Sam, Riley) (+6 more)

### Community 30 - "Mensagens.tsx"
Cohesion: 0.10
Nodes (34): Segmentado(), Item, SeloRobo(), situacaoRobo(), useConversas(), useEnviosRecentes(), useMensagensDoGrupo(), useModoRapido() (+26 more)

### Community 31 - "Campos do editor de páginas"
Cohesion: 0.07
Nodes (36): Bloco, BlocoCliente, BlocoParceiros, BlocoPronto, BLOCOS_CLIENTE, BLOCOS_PARCEIROS, CampoLista, CAMPOS_LISTA (+28 more)

### Community 32 - "PorEmpresa.tsx"
Cohesion: 0.23
Nodes (13): ContatoDaEmpresa, EmpresaMensagens, useEmpresasMensagens(), FotoGrupo(), iniciais(), Empresa(), Linha(), ListaEmpresas() (+5 more)

### Community 33 - "Ferramentas de desenvolvimento"
Cohesion: 0.08
Nodes (26): devDependencies, autoprefixer@^10.6.1, eslint@^9.39.5, jsdom@^29.1.1, pg@^8.23.1, postcss@^8.5.31, @types/node@^22.20.5, @types/papaparse@^5.5.2 (+18 more)

### Community 34 - "RegistroContatoDialog.tsx"
Cohesion: 0.21
Nodes (11): ACEITOS_IA, ehDocx(), ehTexto(), LeituraContato, lerContatoComIA(), Lista(), RespostaLeitura, TarefaNova (+3 more)

### Community 35 - "ContratoPadrao"
Cohesion: 0.60
Nodes (6): marcadoresDoModelo(), minutaPadrao(), rotuloMarcador(), baixarBlob(), ContratoPadrao(), baixar()

### Community 36 - "Indicadores.tsx"
Cohesion: 0.28
Nodes (16): dias(), horas(), meses(), numero(), pct(), roiPct(), rotuloChave(), CartaoIndicador() (+8 more)

### Community 37 - "index.mjs"
Cohesion: 0.05
Nodes (70): baixar(), conteudoDaMidia(), dadosArquivo(), ehGrupo(), ehParticular(), executar(), jidDaConversa(), jidDoNumero() (+62 more)

### Community 38 - "dadosV2.ts"
Cohesion: 0.10
Nodes (18): ACAO_MARCOS, AcaoWise, CumpreNivel, DESCRICAO_MARCOS, GrupoNivel, Leitura, Marco, MarcoConfig (+10 more)

### Community 39 - "Certificado em PDF"
Cohesion: 0.13
Nodes (20): BORDA, buscar(), CINZA, DadosCertificado, desenhar(), ESCURO, FontesCertificado, gerarCertificado() (+12 more)

### Community 40 - "Briefing técnico da v1"
Cohesion: 0.13
Nodes (17): Automacoes e agendamentos pg_cron, Modelos de e-mail editaveis, Matriz de permissoes aplicada por RLS, Modelo de dados ponto de partida, Pagina publica /r/:token, Dados iniciais (seed), Pilha Vite React TypeScript Supabase, Testes obrigatorios RLS e regras (+9 more)

### Community 42 - "Playbook do programa"
Cohesion: 0.13
Nodes (23): Capacidade 12 horas por mes, Dois pilares prateleira RFP e Base Ativa, Pacotes C B A (instrucoes), Atribuicao de lead primeiro contato registrado, Base Ativa 12 semanas 6 encontros, Capacidade e agenda de terca, Carteira atual e classificacao preliminar, Certificados e materiais (+15 more)

### Community 43 - "ConhecerWise.tsx"
Cohesion: 0.17
Nodes (13): Formacao, PConhecer, AulasWise(), Modulo, useAulasWise(), Formacao(), CASES, ConhecerWise() (+5 more)

### Community 44 - "relatorio-semanal/index.ts"
Cohesion: 0.21
Nodes (17): TABELAS, PAPEIS, BENEF, GRUPOS, enviarEmail(), layoutEmail(), listaHtml(), modeloEmail() (+9 more)

### Community 45 - "20261024000010_custos_esforco.sql"
Cohesion: 0.13
Nodes (20): public.atividades_custo, public.config_int(), public.custo_hora_em(), public.custos_diretos, public.custos_diretos_expandidos(), public.remuneracoes, public.trg_atividade_custo(), public.trg_atividade_custo_depois() (+12 more)

### Community 46 - "Blocos da landing e vídeo"
Cohesion: 0.09
Nodes (21): ApiYT, CAPA_VIDEO, carregarApiYT(), CartaoDepoimento(), CASOS, CLIENTES, Depoimento, DEPOIMENTOS (+13 more)

### Community 47 - "gestao/formato.ts"
Cohesion: 0.14
Nodes (14): CHAVES_LISTA, COLUNAS_CSV, exportarPlanilhaCsv(), LinhaPlanilha, NUM, NUM1, numeroCsv(), rotuloCategoria() (+6 more)

### Community 48 - "public.cadastros_cliente"
Cohesion: 0.11
Nodes (22): public.cadastrar_cliente_parceiro(), public.cadastros_cliente, public.config_landing_cliente, public.definir_logo_parceiro(), public.garantir_link_cliente(), public.links_cliente, public.registrar_diagnostico_cliente(), public.resultado_matriz_5x5() (+14 more)

### Community 49 - "cadastro-parceiro/index.ts"
Cohesion: 0.13
Nodes (20): enviar(), lista(), SEM_CACHE, texto(), eventoMeta(), SEM_CACHE, sha256(), texto() (+12 more)

### Community 50 - "Cruzamento e maturidade (banco)"
Cohesion: 0.13
Nodes (12): public.cumpre_nivel(), public.sugerir_maturidade(), public.aceitar_termo_cruzamento(), public.aceites_cruzamento, public.base_wise_cruzamento, public.coincidencias_cruzamento, public.cruzamentos, public.decidir_coincidencia() (+4 more)

### Community 51 - "whatsapp-robo/index.ts"
Cohesion: 0.18
Nodes (9): arquivoDaFoto(), Corpo, EXT, Grupo, limpo(), Membro, Mensagem, Midia (+1 more)

### Community 52 - "Configuração do TypeScript (app)"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, baseUrl, isolatedModules, jsx, lib, module, moduleDetection (+12 more)

### Community 53 - "Quadro"
Cohesion: 0.32
Nodes (8): baixarDoStorage(), dadosIniciais(), Quadro(), gerar(), salvarQuadro(), Secao(), carregarModelo(), doPortal()

### Community 54 - "20261023000005_rfp_painel_rotinas.sql"
Cohesion: 0.12
Nodes (23): campos_categoria_chave, public.campos_categoria, public.parceiro_campos, public.eventos_rfp, public.paginas_rfp, public.pedido_rfp_opcoes, public.pedidos_rfp, t_upd (+15 more)

### Community 55 - "public.empresas_grupo"
Cohesion: 0.06
Nodes (50): public.configuracoes, public.atividades, public.pontos_contato, public.ativar_parceiro(), public.marcos_onboarding, public.registrar_encontro_onboarding(), public.faixas, public.avaliacoes_maturidade (+42 more)

### Community 56 - "leitura.ts"
Cohesion: 0.09
Nodes (24): PAPEIS, b64(), conferirAssinatura(), hex(), hmac(), processar(), Reuniao, Arquivo (+16 more)

### Community 57 - "Configuração do shadcn"
Cohesion: 0.12
Nodes (16): aliases, components, hooks, lib, ui, utils, rsc, $schema (+8 more)

### Community 58 - "Scripts Python"
Cohesion: 0.15
Nodes (5): q(), slug(), js(), lit(), main()

### Community 59 - "cn"
Cohesion: 0.07
Nodes (37): FiltroCategorias(), Chips(), CartaoArrastavel(), CartaoFunil(), QuadroFunil(), Zona(), AlertDialogOverlay, Avatar (+29 more)

### Community 60 - "Autodiagnóstico"
Cohesion: 0.19
Nodes (13): Autodiagnostico(), Resultado(), AFIRMACOES, ChaveCriterio, ChavePilar, chaveResposta(), CRITERIOS, ESCALA (+5 more)

### Community 61 - "Instruções do projeto e contratos"
Cohesion: 0.16
Nodes (12): Geracao de contratos docxtemplater e PDF, Abordagem e mensagens, Comissao 40 por cento primeira mensalidade, Entregas tipicas por parceiro, Identidade visual verde menta, Papel do assistente do programa por parceiro, Funil Wise Partners etapas e campos, Mensagens padrao e regras de abordagem (+4 more)

### Community 62 - "catalogo/dados.ts"
Cohesion: 0.12
Nodes (21): AcessoComunidade, contatoDoPedido(), ESTADOS_OFERTA, NivelComunidade, Oferta, OfertaCatalogo, OfertaPerfil, Pedido (+13 more)

### Community 63 - "Constituição e princípios"
Cohesion: 0.18
Nodes (10): Constituicao do Portal Wise Partners, Cruzamento de carteiras (so CNPJ, sem guardar lista do parceiro), IV.9 Desligamento nunca automatico (aprovacao do Diretor), IV.2 Minimo de 3 opcoes por categoria na pagina de RFP, IV.10 Protecao da indicacao por 180 dias, Fluxos principais (registrar contato, reuniao semanal, RFP, indicar, subir de nivel), LEIA-ME.md (pacote de especificacao 2.0), Contrato de Parceria Comercial versao 2 (clausula 10.4) (+2 more)

### Community 64 - "Categorias de parceiros"
Cohesion: 0.18
Nodes (12): Categoria Consultoria de gestao (fronteira com a Wise), Categoria CRM e forca de vendas, Categoria Design e tecnologia digital (exclui marketing da Triade), Categoria ERP, 22 categorias comerciais com campos especificos, Perfis e categorias institucionais, Marcacao [RFP] de campos, Perfil comum a todos os parceiros comerciais (+4 more)

### Community 65 - "useAuth"
Cohesion: 0.05
Nodes (109): react-router-dom, Ciclo, CicloCard(), ItemFila, PropostasBaseAtiva(), usePropostasBaseAtiva(), lista(), useModulos() (+101 more)

### Community 66 - "cruzamento.ts"
Cohesion: 0.24
Nodes (11): cnpjValido(), Coincidencia, compararCarteiras(), extrairDaPlanilha(), ItemParceiro, LinhaBase, normalizarItens(), Quadrante (+3 more)

### Community 67 - "IA e categorias na RFP"
Cohesion: 0.14
Nodes (8): Edge Function ai-gateway e funcoes de IA, ai-gateway com provedores e validacao zod, 22 categorias de RFP, Texto de consentimento LGPD para Hub, Objetivo clientes por indicacao e meta 4 parceiros, Prateleira de RFP, Categorias de prateleira e campos dinamicos, Importacao inicial, dossies e contexto do parceiro

### Community 68 - "Spec da v1 e referências"
Cohesion: 0.24
Nodes (11): Materiais de apoio: contratos, dossies, identidade, spec.md Portal Wise Partners, Base Ativa fila e ciclo de 12 semanas, Regras de comissao por empresa do grupo, Catalogo de contrapartidas (Apendice D), Empresas do grupo Wise Makers, Triade, Swallow, Ficha de apresentacao publicada e proposta, Indicacoes nos dois sentidos (+3 more)

### Community 69 - "ai-gateway/index.ts"
Cohesion: 0.18
Nodes (8): Anexo, chamarProvedor(), curto, ESQUEMAS, PAPEIS, Pedido, Tarefa, textoDoPdf()

### Community 70 - "Catalogo.tsx"
Cohesion: 0.20
Nodes (13): CapaEmpresa(), ParceiroComunidade, useComunidadeParceiros(), SeloNivelComunidade(), AvisoAcesso(), CartaoParceiro(), Catalogo(), DORES (+5 more)

### Community 71 - "Deploy e dados de demonstração"
Cohesion: 0.22
Nodes (13): Dados de demonstracao so por seed_demo.sql (excecao: contas Ver como), Deploy provisorio e historico de publicacoes, Beneficios por nivel (migracao 40, fim da hierarquia de pacotes), Contas de demonstracao do Ver como (marca demonstracao, migracao 39), Proposta comercial: comissao da Wise por tipo de venda (pontual 6%, continuo 40%), Infraestrutura: Supabase (banco, auth, functions) e Netlify (site estatico), Comissao de 40% da primeira mensalidade, sem repasse minimo, Arquitetura de informacao do portal (+5 more)

### Community 72 - "public.whatsapp_grupos"
Cohesion: 0.04
Nodes (107): public.categorias, public.convites, public.aprovacoes, public.contatos, public.parceiro_categorias, public.parceiro_contatos, public.registrar_indicacao(), public.trg_novo_usuario() (+99 more)

### Community 73 - "Configuração do TypeScript (node)"
Cohesion: 0.15
Nodes (12): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleDetection, moduleResolution, noEmit (+4 more)

### Community 74 - "Regras de interface do CLAUDE.md"
Cohesion: 0.23
Nodes (12): CLAUDE.md (instrucoes do projeto), Kit de componentes e vitrine (src/components/kit, /app/vitrine), PageHeader com pergunta e cinco estados de dados, Regra: nunca usar travessao nem meia-risca, Skills wise-design-system e wise-dashboards (marca, paineis), Cinco camadas de tela (heroi, apoio, explicacao, acao, detalhe), Funcoes SQL para series e resumos por tela (indicador_serie, minhas_pendencias), Trecho de CLAUDE.md sobre interface (versao inicial) (+4 more)

### Community 75 - "Níveis e ICP (instruções)"
Cohesion: 0.27
Nodes (11): ICP da Wise Makers (instrucoes), Niveis Elite Premium Select (instrucoes), Status de atividade por nivel, Parceiro estrategico, Regua da Parceria Comercial Elite Premium Select, Resgate escalonado, Status de atividade, ICP da Wise Makers (+3 more)

### Community 76 - "Button"
Cohesion: 0.06
Nodes (136): EventoFinalDialog(), FilaItem(), AdicionarBaseAtiva(), PublicarDialog(), ModuloDialog(), nomeDoCaminho(), PerguntaDialog(), TrilhaDialog() (+128 more)

### Community 77 - "Configuração do TypeScript (base)"
Cohesion: 0.17
Nodes (11): compilerOptions, allowJs, baseUrl, noImplicitAny, noUnusedLocals, noUnusedParameters, paths, skipLibCheck (+3 more)

### Community 78 - "Sistema de design e tokens"
Cohesion: 0.20
Nodes (7): Cores so por tokens (claro e escuro, puro em vez de white), DESIGN.md (sistema de design do portal), Cores dos niveis Elite, Premium, Select (so em selos), Movimento (ease-saida, ease-folha) e menos movimento/transparencia, Tokens de cor, tipografia e raios (menta #00e193, fonte do sistema), index.html (entrada do app Vite), Script de tema antes da primeira pintura (areas logadas seguem escolha, publicas escuro)

### Community 79 - "Tarefas da v1 e alertas"
Cohesion: 0.31
Nodes (10): Alertas e metricas do CRM, Alertas e resumo diario por e-mail, Painel semanal e pauta, Fase 6 Acabamento, Fase 2 Banco e acesso, Fase 1 Base, Fase 3 Historias P1, Fase 4 Historias P2 (+2 more)

### Community 80 - "Nível, ranking e regras (RPC)"
Cohesion: 0.18
Nodes (11): situacao_nivel(), meu_nivel(), decidir_rebaixamento() (RPC), ranking() e premiacoes_publicas() (anonimato), regras_publicadas(), publicar_regras(), enviar_comunicado() (RPC), concluir_modulo(), corrigir_teste(), publicar_trilha() (RPC), Ativacao do parceiro (primeira indicacao no ICP que virou reuniao), Nivel por resultado (requisitos em tres grupos), Nota de qualidade da indicacao e indicacao qualificada, Onboarding em 90 dias (+3 more)

### Community 81 - "Princípios de acesso e login"
Cohesion: 0.20
Nodes (9): Login por e-mail e senha (alteracao 2.1.0), Restricoes tecnicas (React, Vite, Tailwind, shadcn, Supabase, Resend, Autentique), Wise Hub (plataforma separada; trilhas de venda ficam no portal), README.md (pilha, estrutura e implantacao), Atualizacao da v1 para a v2 (migracoes 10 a 20), Edge Functions (ai-gateway, rfp-publica, indicacao-publica, cruzamento-carteiras, backup), Pilha: Vite, React, Tailwind, shadcn, Supabase, pg_cron, Resend, supabase/seed_demo.sql (dados ficticios so locais) (+1 more)

### Community 82 - "Landings e textos legais"
Cohesion: 0.27
Nodes (10): Landing page do cliente do parceiro (/c/:codigo), Autodiagnostico Matriz 5x5 (25 frases, nota 1 a 5), Landing page dos parceiros SaaS (/parceiros), Fila de espera de cadastros (aprovacao cria parceiro e acesso), Medicao de anuncios (UTM, pixel Meta, GA4, API de Conversoes), Politica de privacidade do Programa Wise Partners (2026-11-07), LGPD: compartilhamento com o parceiro so com autorizacao do cliente, Pesquisa academica com TCLE e Comite de Etica (dados anonimizados) (+2 more)

### Community 83 - "Diagnóstico de UX e divergências"
Cohesion: 0.22
Nodes (9): Divergencias D1 a D12 em relacao ao mapa de telas da skill, Diagnostico de UX do estado atual (24/10/2026), Avaliacao C break-ui com dados extremos, Os 10 problemas mais importantes (painel sem hierarquia, teclado, valores quebrados), Checklist do digno dos melhores (12 criterios), Rascunho de contexto do produto para o init do Impeccable, PRODUCT.md (contexto do produto), Acessibilidade WCAG 2.2 AA e celular como uso principal do parceiro (+1 more)

### Community 84 - "Convenções da v2"
Cohesion: 0.20
Nodes (7): acoes_wise separada de contrapartidas, Tabela atividades_custo (custo fora de atividades), Correcao de seguranca de config() e config_int, Plano de acoes conjuntas nos dois sentidos, Catalogo de atividades por esforco (Apendice N), Custo-hora (remuneracao / 220 x fator de encargos), Custos do canal e esforco por atividade

### Community 85 - "Membros.tsx"
Cohesion: 0.24
Nodes (13): Visoes(), faixa(), FILA_ABERTA, Filtro, INTERESSE, Membro, MembrosComunidade(), pendConfirmar() (+5 more)

### Community 86 - "Inicio.tsx"
Cohesion: 0.18
Nodes (19): SeloNivel(), AssinarContrato(), ContratoSalvo(), baixar(), linkAssinado(), Passos(), Registro(), useContratoParceiro() (+11 more)

### Community 87 - "Scripts do package.json"
Cohesion: 0.22
Nodes (9): scripts, build, build:dev, dev, lint, preview, test, test:db (+1 more)

### Community 88 - "tailwindcss"
Cohesion: 0.29
Nodes (6): tailwindcss-animate@^1.0.7, tailwindcss@^3.4.19, @tailwindcss/typography@^0.5.20, tailwindcss, tailwindcss-animate, @tailwindcss/typography

### Community 89 - "badge.tsx"
Cohesion: 0.67
Nodes (3): Badge(), BadgeProps, badgeVariants

### Community 90 - "vite"
Cohesion: 0.29
Nodes (4): vite@^5.4.21, @vitejs/plugin-react-swc@^3.11.0, vite, @vitejs/plugin-react-swc

### Community 91 - "Indicação protegida (RPC)"
Cohesion: 0.36
Nodes (8): registrar_indicacao(), validar_indicacao(), link e checagens (RPC), Edge Function indicacao-publica, registrar_indicacao casca e _registrar_indicacao_core, Checagens do cliente indicado aos 6 e 12 meses, Faixas de desempenho e regua de atendimento, Link exclusivo de indicacao e pagina publica /i/:token, Protecao da indicacao por 180 dias, SLA de indicacoes nos dois sentidos

### Community 92 - "Resultado do canal e custos (RPC)"
Cohesion: 0.29
Nodes (8): resultado_canal() e planilha_custos() (RPC, so admin), Seed v2 (dados iniciais e configuracoes), Matriz de maturidade por parceiro (8 eixos), Metodo Octo (8 eixos do livro), Modelo de atuacao e proposta de valor em 4 pontos, Etapa de nutricao (pausa do funil), Resultado do canal: ROI e numero principal, Scorecard de entrada e nivel de entrada

### Community 93 - "Checklists e briefing da v2"
Cohesion: 0.36
Nodes (8): Briefing tecnico da feature 002, Specification Quality Checklist 2.0, Incremental Feature Checks (constituicao 2.0.0, contrato v2), Implementation Plan Evolucao Metodo Octo, Feature Specification Portal Wise Partners 2.0, Alteracoes em requisitos da v1, Contrato comercial v2 (Apendice O), Cruzamento de carteiras (matriz de mapeamento de contas)

### Community 94 - "Servidores MCP"
Cohesion: 0.38
Nodes (6): npx, chrome-devtools, context7, playwright, @playwright/mcp, @upstash/context7-mcp

### Community 95 - "PaginaRfp.tsx"
Cohesion: 0.15
Nodes (16): Bloco(), BlocoConsultor(), CartaoParceiro(), ConteudoPaginaRfp(), AVISO_PADRAO, BlocoPublico, CAMPOS_FICHA, Candidato (+8 more)

### Community 96 - "Procurar.tsx"
Cohesion: 0.20
Nodes (13): qrcode@^1.5.4, qrcode, CodigoQr(), Estado(), Conversa, Encontrada, recente(), telefone() (+5 more)

### Community 99 - "API do banco e migrações v2"
Cohesion: 0.33
Nodes (6): API do banco para as telas da v2, Matriz de permissoes (acrescimos), Migracoes aditivas 0010 a 0019, Constitution Check (principios I a VII), Tasks Evolucao Metodo Octo, Pendente: testes de acesso no ambiente publicado antes de dados reais

### Community 100 - "Cruzamento e banco local"
Cohesion: 0.33
Nodes (6): Banco local PostgreSQL para conferir formatos, Fluxo do parceiro no cruzamento (aceite, extrairDaPlanilha, Edge Function), Edge Function cruzamento-carteiras, Testes obrigatorios da v2, Decisoes tecnicas do plano (alertas_rotina, rotina trimestral, relatorio_semanal_v2), Verificacao: 128 testes de banco, deno check, tsc

### Community 101 - "Nível híbrido e coleta de parcerias"
Cohesion: 0.40
Nodes (5): IV.4 Nivel hibrido (entrada por potencial, permanencia por resultado, carencia), Coleta das parcerias (prompt de extracao para IA), Modelo do bloco por parceiro (secoes A a M), Etapas da negociacao (Sem contato a Parceria encerrada), Niveis Elite, Premium, Select e scorecard de 7 criterios

### Community 102 - "Metas e ICP"
Cohesion: 0.40
Nodes (5): Regra do ICP decide o caminho (reuniao de diagnostico ou autodiagnostico), Metas do Portal Wise Partners (cascata), Cascata de metas: Programa, Representante, Parceiro, Funil ate a meta (funil_reverso, chance e prazo por etapa), Meta principal: clientes fechados no ICP via parceiros

### Community 104 - "Parceria institucional (playbook)"
Cohesion: 0.40
Nodes (4): Parceria Comercial e Parceria Institucional, IPP Ideal Partner Profile, Quatro perfis institucionais, Regua institucional A B C

### Community 105 - "Desligamento e rotinas"
Cohesion: 0.40
Nodes (4): Funcoes de desligamento (abrir, decidir, gerar_aviso), rotina_diaria e rotina trimestral (pg_cron), Fluxo de desligamento (inatividade e inadequacao), Revisao trimestral de nivel (observacao, proposta de rebaixamento)

### Community 106 - "Painel, fases e carteira por pessoa"
Cohesion: 0.50
Nodes (5): painel_v2(), sugerir_fase(), painel_pessoal() (RPC), Carteira e metas por pessoa, Fase do programa (experimentacao, tracao, crescimento, otimizacao), Painel por etapa da jornada e indicadores, Pesquisa trimestral de satisfacao e NPS

### Community 107 - "BlocoMetas.tsx"
Cohesion: 0.19
Nodes (16): rotuloTrimestre(), BlocoMetas(), CartaoMeta(), textoValor(), EtapaFunilReverso, fracaoDoTrimestre(), FunilReverso, INDICADORES_PESSOA (+8 more)

### Community 108 - "20261204000052_whatsapp_grupos_wise_partners.sql"
Cohesion: 0.50
Nodes (3): public._parceiro_do_grupo(), public.trg_whatsapp_grupo_auto(), t_whatsapp_grupo_auto

### Community 109 - "contrato.ts"
Cohesion: 0.09
Nodes (29): LerEAssinar(), assinar(), assinarContrato(), sha256(), Bloco, Campo, CAMPOS_QUADRO, camposVisiveis() (+21 more)

### Community 110 - "oggOpus.ts"
Cohesion: 0.15
Nodes (20): RFC-6716, Compositor(), formatoGravacao(), prepararAudio(), useGravador(), LIMITE_ARQUIVO, SituacaoRobo, tipoDoArquivo() (+12 more)

### Community 112 - "Bolha.tsx"
Cohesion: 0.20
Nodes (20): ehOgg(), EXT, linkBaixar(), metade(), nomeArquivo(), oggParaWav(), tocaOgg(), wav() (+12 more)

### Community 113 - "20261024000011_recrutamento_nivel_entrada.sql"
Cohesion: 0.27
Nodes (9): public.criterios_scorecard, public.scorecard_vigente(), public.scorecards, public.trg_scorecard(), public.trg_scorecard_depois(), t_hist, t_hist2, t_scorecard (+1 more)

### Community 114 - "public.leituras_ia"
Cohesion: 0.09
Nodes (24): public.sincronizar_tarefas(), public.tarefa_comentarios, public.tarefas, public.tarefas_sync, public.trg_tarefa(), t_tarefa, tarefas_regra_aberta, public.leituras_ia (+16 more)

### Community 115 - "Leitor.tsx"
Cohesion: 0.41
Nodes (11): ancora(), ComMarcadores(), ehTitulo(), inicioDoCorpo(), LeitorContrato(), limpar(), nomeClausula(), Paragrafo() (+3 more)

### Community 130 - "Robô do WhatsApp do Portal Wise Partners"
Cohesion: 0.33
Nodes (5): Atualizar o robô, Desligar ou trocar de número, Instalar (uma vez), No dia a dia, Robô do WhatsApp do Portal Wise Partners

### Community 131 - "20261122000033_catalogo_parceiros.sql"
Cohesion: 0.11
Nodes (15): public.contato_do_pedido(), public.marcar_pedido(), public.pedidos_hub, public.pedir_condicao(), public.pode_ofertar(), public.pode_ver_catalogo(), public.trg_nivel_por_diagnostico(), public.trg_nivel_por_indicacao() (+7 more)

### Community 132 - "Campanhas.tsx"
Cohesion: 0.26
Nodes (13): Campanhas, Anuncio, BotaoCopiar(), Campanhas(), CartaoPagina(), fracao(), num(), Numero() (+5 more)

### Community 133 - "pdf.ts"
Cohesion: 0.25
Nodes (7): A4, CINZA, ESCURO, LINHA, MENTA, OpcoesPdf, TEXTO

### Community 134 - "eslint.config.js"
Cohesion: 0.18
Nodes (10): @eslint/js@^9.39.5, eslint-plugin-react-hooks@^5.2.0, eslint-plugin-react-refresh@^0.5.7, globals@^17.13.0, typescript-eslint@^8.72.0, @eslint/js, eslint-plugin-react-hooks, eslint-plugin-react-refresh (+2 more)

### Community 135 - "ParceiroLayout.tsx"
Cohesion: 0.42
Nodes (10): useAcessoHub(), usePedidosAbertos(), AvisoSenhaProvisoria(), AbasDaSecao(), Contador(), Navegacao(), ParceiroLayout(), useContadores() (+2 more)

### Community 136 - "Comunidade.tsx"
Cohesion: 0.25
Nodes (8): CartaoEmpresaGrupo(), LINHAS_ACESSO, Marca(), NumerosCatalogo(), PERFIS_ACESSO, QuadroAcessos(), EmpresaGrupo, ResumoComunidade

### Community 138 - "ia.ts"
Cohesion: 0.20
Nodes (9): BlocoRfp, chamarIA(), ResultadoDossie, ResultadoPagina, ResultadoPauta, ResultadoPrint, ResultadoRecomendacao, ResultadoResumo (+1 more)

### Community 139 - "urlImagemEmpresa"
Cohesion: 0.39
Nodes (6): carregar(), gerarFotoPadrao(), iniciaisDe(), MARCA, retangulo(), urlImagemEmpresa()

### Community 140 - "cors.ts"
Cohesion: 0.49
Nodes (5): cors, erro(), json(), doUsuario(), perfilDaRequisicao()

### Community 141 - "portal/dados.ts"
Cohesion: 0.22
Nodes (5): Contrapartida, MeuParceiro, MeuRfp, useMeusRfps(), useMinhasContrapartidas()

### Community 142 - "CalendarioReunioes.tsx"
Cohesion: 0.38
Nodes (6): CalendarioReunioes(), chaveDia(), DIAS, hora(), MESES, Reuniao

### Community 143 - "AvatarEmpresa"
Cohesion: 0.53
Nodes (6): AvatarEmpresa(), CartaoEmpresa(), CartaoOferta(), Condicao(), FichaEmpresa(), local()

### Community 144 - "MetaContrapartida.tsx"
Cohesion: 0.40
Nodes (5): BarraMeta(), CAMPOS_META_CONTRAPARTIDA, MetaContrapartida(), MetaDaContrapartida, PERIODICAS

### Community 145 - "SemAcesso.tsx"
Cohesion: 0.40
Nodes (4): Inicio(), PrimeiroAcesso, Protegida(), SemAcesso()

### Community 146 - "20261120000029_paginas_editaveis.sql"
Cohesion: 0.83
Nodes (3): public.cases_resultado, public.resumo_cases(), t_upd

## Ambiguous Edges - Review These
- `Fluxo de desligamento (inatividade e inadequacao)` → `Protecao da indicacao por 180 dias`  [AMBIGUOUS]
  specs/002-evolucao-metodo-octo/spec.md · relation: conceptually_related_to

## Knowledge Gaps
- **60 isolated node(s):** `RFC-6716`, `DATABASE_URL`, `@playwright/mcp`, `@upstash/context7-mcp`, `Fluxo do parceiro no cruzamento (aceite, extrairDaPlanilha, Edge Function)` (+55 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 824 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **30 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `Testes e ajuda` to `WhatsAppEmpresa.tsx`, `Ferramentas de desenvolvimento`, `cruzamento.ts`, `FormularioCadastro.tsx`, `vite`, `Certificado em PDF`, `urlImagemEmpresa`, `contrato.ts`, `package.json`, `Entrar.tsx`, `Campos do editor de páginas`?**
  _High betweenness centrality (0.048) - this node is a cross-community bridge._
- **Are the 51 inferred relationships involving `toastErro()` (e.g. with `CicloCard()` and `EventoFinalDialog()`) actually correct?**
  _`toastErro()` has 51 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-6716`, `DATABASE_URL`, `@playwright/mcp` to the rest of the system?**
  _60 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `20261024000012_onboarding_capacitacao.sql` be split into smaller, more focused modules?**
  _Cohesion score 0.06818181818181818 - nodes in this community are weakly interconnected._
- **Why does `Button` connect `Button` to `WhatsAppEmpresa.tsx`, `FormularioCadastro.tsx`, `Campanhas.tsx`, `Trilha.tsx`, `AssinarContrato.tsx`, `ParceiroLayout.tsx`, `mensagens/dados.ts`, `useAuth`, `Seções, tarefas e visões`, `react`, `Rotas do App`, `CalendarioReunioes.tsx`, `AvatarEmpresa`, `AppLayout.tsx`, `landing.ts`, `SemAcesso.tsx`, `Pilula`, `AbaOnboarding.tsx`, `Entrar.tsx`, `LandingParceiros.tsx`, `Mensagens.tsx`, `PorEmpresa.tsx`, `RegistroContatoDialog.tsx`, `ContratoPadrao`, `ConhecerWise.tsx`, `Blocos da landing e vídeo`, `Quadro`, `cn`, `Autodiagnóstico`, `catalogo/dados.ts`, `useAuth`, `Catalogo.tsx`, `Membros.tsx`, `Inicio.tsx`, `PaginaRfp.tsx`, `Procurar.tsx`, `contrato.ts`, `oggOpus.ts`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `FormularioCadastro.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.13675213675213677 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Fluxo de desligamento (inatividade e inadequacao)` and `Protecao da indicacao por 180 dias`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._