# Graph Report - wise-partners  (2026-12-05)

## Corpus Check
- 405 files · ~488,328 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 3, .bat 3, .command 2)

## Summary
- 3531 nodes · 13927 edges · 153 communities (121 shown, 32 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 307 edges (avg confidence: 0.85)
- Token cost: 751,460 input · 0 output

## Graph Freshness
- Built from commit: `73fcf847`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Comissoes.tsx
- Label
- FormularioCadastro.tsx
- Resultados.tsx
- react
- public.parceiros
- public.cadastros_landing
- rotulos.ts
- Seções, tarefas e visões
- AbaDesligamento.tsx
- 20261023000004_regras.sql
- Testes e ajuda
- NavegacaoSecoes.tsx
- Rotas do App
- Comunidade.tsx
- Membros.tsx
- toastErro
- Funil, atividades e comprovações (banco)
- parceiros/dados.ts
- lib/formato.ts
- Componentes.tsx
- public.perfis
- Capacitação e menus
- AbaOnboarding.tsx
- Vazio
- dependencies
- Entrar.tsx
- landing.ts
- Seções das landings
- Diagnóstico de UX por tela
- Mensagens.tsx
- Campos do editor de páginas
- pdf.ts
- Ferramentas de desenvolvimento
- LeituraIA.tsx
- Trilha.tsx
- package.json
- index.mjs
- dadosV2.ts
- Certificado em PDF
- Briefing técnico da v1
- Tabelas de configuração e PDF
- Playbook do programa
- ok
- relatorio-semanal/index.ts
- public.perfis
- Blocos da landing e vídeo
- contrato.test.ts
- public.cadastros_cliente
- cadastro-parceiro/index.ts
- Cruzamento e maturidade (banco)
- whatsapp-robo/index.ts
- Configuração do TypeScript (app)
- lib/formato.ts
- 20261023000005_rfp_painel_rotinas.sql
- public.empresas_grupo
- leitura.ts
- Configuração do shadcn
- Scripts Python
- Tema claro e escuro
- Autodiagnóstico
- Instruções do projeto e contratos
- Catalogo.tsx
- Constituição e princípios
- Categorias de parceiros
- useAuth
- cruzamento.ts
- IA e categorias na RFP
- Spec da v1 e referências
- ai-gateway/index.ts
- AppLayout.tsx
- Deploy e dados de demonstração
- public.cadastros_landing
- Configuração do TypeScript (node)
- Regras de interface do CLAUDE.md
- Níveis e ICP (instruções)
- DialogContent
- Configuração do TypeScript (base)
- Sistema de design e tokens
- Tarefas da v1 e alertas
- Nível, ranking e regras (RPC)
- Princípios de acesso e login
- Landings e textos legais
- Diagnóstico de UX e divergências
- Convenções da v2
- moeda
- portal/dados.ts
- Scripts do package.json
- tailwindcss
- navegacao.ts
- vite
- Indicação protegida (RPC)
- Resultado do canal e custos (RPC)
- Checklists e briefing da v2
- Servidores MCP
- PaginaRfp.tsx
- 20261128000041_paginas_campanhas.sql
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
- recharts
- contrato.ts
- oggOpus.ts
- Script de testes do banco
- Bolha.tsx
- 20261024000011_recrutamento_nivel_entrada.sql
- public.leituras_ia
- Membros.tsx
- Documentos internos
- Robô do WhatsApp do Portal Wise Partners
- ParceiroLayout.tsx
- Campanhas.tsx
- eslint.config.js
- fotoPadrao.ts
- CalendarioReunioes.tsx
- SemAcesso.tsx
- programa/VerComo.tsx
- cors.ts
- RegistroContatoDialog
- FormAndamento
- @pdf-lib/fontkit
- @radix-ui/react-avatar
- @radix-ui/react-checkbox
- @radix-ui/react-dropdown-menu
- @radix-ui/react-slot
- @radix-ui/react-switch
- @radix-ui/react-tabs
- react-dom
- FaixaVerComo
- AuthProvider

## God Nodes (most connected - your core abstractions)
1. `Button` - 280 edges
2. `cn()` - 267 edges
3. `public.parceiros` - 227 edges
4. `toastErro()` - 203 edges
5. `useAuth()` - 165 edges
6. `react` - 150 edges
7. `public.perfis` - 140 edges
8. `lucide-react` - 135 edges
9. `Input` - 123 edges
10. `Carregando()` - 119 edges

## Surprising Connections (you probably didn't know these)
- `Trecho de CLAUDE.md sobre interface (versao inicial)` --semantically_similar_to--> `CLAUDE.md (instrucoes do projeto)`  [INFERRED] [semantically similar]
  docs/ux/CLAUDE_md_trecho.md → CLAUDE.md
- `Cores dos niveis Elite, Premium, Select (so em selos)` --references--> `Constituicao do Portal Wise Partners`  [INFERRED]
  DESIGN.md → .specify/memory/constitution.md
- `Rascunho de contexto do produto para o init do Impeccable` --semantically_similar_to--> `Cinco principios do produto (pergunta por tela, numero com contexto, registrar rapido)`  [INFERRED] [semantically similar]
  docs/ux/PRODUCT_rascunho.md → PRODUCT.md
- `enviar()` --indirect_call--> `respostas()`  [INFERRED]
  src/pages/parceiro/Trilha.tsx → tests/db/landing_clientes.test.ts
- `enviar()` --indirect_call--> `icp()`  [INFERRED]
  src/pages/publico/IndicacaoLink.tsx → supabase/functions/_shared/paginas.ts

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

## Communities (153 total, 32 thin omitted)

### Community 0 - "Comissoes.tsx"
Cohesion: 0.09
Nodes (28): Certificado, Tentativa, GrupoParceiro, Pessoa, ComissaoItem(), Dado(), Comissao, ESTADOS_TODOS (+20 more)

### Community 1 - "Label"
Cohesion: 0.11
Nodes (30): enviar(), Opcao(), Campo(), SeletorPapeis(), Opcao(), useApagarTarefa(), useAtualizarTarefa(), useComentar() (+22 more)

### Community 2 - "FormularioCadastro.tsx"
Cohesion: 0.18
Nodes (20): Campo(), COMO_CONHECEU, ETAPAS, Etapas(), Form, FormularioCadastro(), avancar(), enviar() (+12 more)

### Community 3 - "Resultados.tsx"
Cohesion: 0.08
Nodes (31): ChartConfig, ChartContainer, ChartContext, ChartContextProps, ChartLegendContent, ChartStyle(), ChartTooltipContent, getPayloadConfigFromPayload() (+23 more)

### Community 4 - "react"
Cohesion: 0.09
Nodes (66): lucide-react, react, react-router-dom, sonner, @tanstack/react-query, Encontro, EncontroLinha(), MOTIVOS_NAO_REALIZADO (+58 more)

### Community 5 - "public.parceiros"
Cohesion: 0.05
Nodes (81): public.catalogo_contrapartidas, public.pacotes, ciclo_ativo_por_parceiro, parceiros_cnpj_unico, public.base_ativa_encontros, public.ciclos_base_ativa, public.contratos_gerados, public.documentos (+73 more)

### Community 6 - "public.cadastros_landing"
Cohesion: 0.05
Nodes (63): campos_categoria_chave, public.campos_categoria, public.categorias, public.convites, parceiro_uma_principal, public.aprovacoes, public.contatos, public.parceiro_categorias (+55 more)

### Community 7 - "rotulos.ts"
Cohesion: 0.07
Nodes (31): Leitura, nomeNivelRecorte(), Recorte, recorteVazio(), resumoRecorte(), TIPOS_COMUNICADO, Etapa, ParceiroLista (+23 more)

### Community 8 - "Seções, tarefas e visões"
Cohesion: 0.09
Nodes (43): aberta(), Comentario, diasAte(), faixaPrazo(), FAIXAS_PRAZO, GRUPOS_REGRA, iniciais(), ItemChecklist (+35 more)

### Community 9 - "AbaDesligamento.tsx"
Cohesion: 0.06
Nodes (65): SeloNivel(), AbaContrato(), calcularNivelSugerido(), invalidarParceiro(), leInterno(), perfisInternos(), useConfigValor(), useParceiro() (+57 more)

### Community 10 - "20261023000004_regras.sql"
Cohesion: 0.04
Nodes (52): public.criterios_icp, on_auth_user_created, public.calcular_status(), public.is_etapa_perda(), public.nivel_sugerido(), public.notificar_parceiro(), public.notificar_responsavel(), public.parceiro_assinado() (+44 more)

### Community 11 - "Testes e ajuda"
Cohesion: 0.07
Nodes (38): vitest, P, pool, prepararDados(), Q, transacao(), U, visita() (+30 more)

### Community 12 - "NavegacaoSecoes.tsx"
Cohesion: 0.16
Nodes (28): BotaoSecao(), casaBusca(), emGrupos(), ListaLateral(), NavegacaoSecoes(), normalizarBusca(), ordenarSecoes(), Secao (+20 more)

### Community 13 - "Rotas do App"
Cohesion: 0.08
Nodes (46): App(), BaseAtiva, Capacitacao, ClientesGrupo, Comissoes, Comunicados, Conta, Conversas (+38 more)

### Community 14 - "Comunidade.tsx"
Cohesion: 0.25
Nodes (8): CartaoEmpresaGrupo(), LINHAS_ACESSO, Marca(), NumerosCatalogo(), PERFIS_ACESSO, QuadroAcessos(), EmpresaGrupo, ResumoComunidade

### Community 15 - "Membros.tsx"
Cohesion: 0.24
Nodes (16): FichaEmpresa(), CadastroCompleto, dataHora(), DetalheCadastro(), foneWhats(), Grupo(), INTERESSE, Linha() (+8 more)

### Community 16 - "toastErro"
Cohesion: 0.05
Nodes (59): contatoDoPedido(), useMarcarPedido(), copiar(), data(), FilaParceiros(), abrirAprovacao(), confirmarAprovacao(), mudar() (+51 more)

### Community 17 - "Funil, atividades e comprovações (banco)"
Cohesion: 0.14
Nodes (64): public.etapas_funil, public.comprovacoes, public.contrapartidas, public.propostas_ficha, public.proximos_passos, public.tarefas_onboarding, public.clientes, public.comissoes (+56 more)

### Community 18 - "parceiros/dados.ts"
Cohesion: 0.09
Nodes (58): CampoDef, CampoInput(), CampoValor(), valorCampoTexto(), Categoria, CFG, etapaPerda(), lista() (+50 more)

### Community 19 - "lib/formato.ts"
Cohesion: 0.06
Nodes (72): SeloEstado(), dadosIniciais(), CriterioIcp, DIAS_PARADA, EmpresaGrupo, Indicacao, PerfilResumo, PrazoSla (+64 more)

### Community 20 - "Componentes.tsx"
Cohesion: 0.10
Nodes (33): AvatarEmpresa(), CartaoEmpresa(), CartaoOferta(), Condicao(), DialogoParceria(), EmpresaCatalogo, local(), VAZIA (+25 more)

### Community 21 - "public.perfis"
Cohesion: 0.06
Nodes (44): public.config(), public.config_int(), public.configuracoes, public.notificar(), public.registrar_indicacao(), public.ativar_parceiro(), public.certificados, public.concluir_modulo() (+36 more)

### Community 22 - "Capacitação e menus"
Cohesion: 0.08
Nodes (33): FiltroCategorias(), Bloco(), Avatar, AvatarFallback, AvatarImage, Badge(), BadgeProps, badgeVariants (+25 more)

### Community 23 - "AbaOnboarding.tsx"
Cohesion: 0.10
Nodes (48): abrirArquivoTrilha(), Pergunta, useGabarito(), usePerguntas(), DetalheTrilha(), semConteudo(), useEmpresasGrupo(), CodigoQr() (+40 more)

### Community 24 - "Vazio"
Cohesion: 0.13
Nodes (35): useCertificados(), ListaCertificados(), CORES_NIVEL, Pilula(), SeloStatus(), Tom, TOM_ESTADO, TOM_STATUS (+27 more)

### Community 25 - "dependencies"
Cohesion: 0.06
Nodes (34): dependencies, class-variance-authority@^0.7.1, clsx@^2.1.1, date-fns@^4.4.0, @dnd-kit/core@6.3.1, docxtemplater@^3.71.1, lucide-react@^1.61.0, papaparse@^5.7.0 (+26 more)

### Community 26 - "Entrar.tsx"
Cohesion: 0.27
Nodes (14): CampoSenha(), CamposNovaSenha(), FormTrocarSenha(), salvar(), TrocarSenha(), mensagemErroAcesso(), problemaSenhaPessoal(), Entrar() (+6 more)

### Community 27 - "landing.ts"
Cohesion: 0.09
Nodes (23): CABECALHOS, capturarOrigem(), carregarTexto(), CHAVE, CHAVES_ORIGEM, ConfigComunidade, ConfigLanding, cookie() (+15 more)

### Community 28 - "Seções das landings"
Cohesion: 0.13
Nodes (41): Logo(), FaixaEvento(), FaixaLogos(), QuadroCases(), QuadroValorHub(), Secao(), SecaoDepoimentos(), BarraFixa() (+33 more)

### Community 29 - "Diagnóstico de UX por tela"
Cohesion: 0.06
Nodes (14): A1 Avaliacao de design: Painel, Parceiros e Ficha do parceiro, Botao flutuante Registrar contato cobre conteudo no celular, Cinco camadas de painel (skill wise-dashboards), Metodo: heuristicas de Nielsen, carga cognitiva e personas (Impeccable critique A), A2 Avaliacao A: Indicacoes, Comissoes, Base Ativa, Atividades e Configuracoes, Problemas comuns C1 a C8 (kit nao usado, estados genericos, rotulos, color-scheme, botao flutuante, URL, calculo no componente), A3 Portal do parceiro (Inicio, Indicacoes) e pagina publica de RFP, Persona: dono da empresa parceira no celular (Casey, Jordan, Sam, Riley) (+6 more)

### Community 30 - "Mensagens.tsx"
Cohesion: 0.05
Nodes (94): Segmentado(), Compositor(), formatoGravacao(), prepararAudio(), useGravador(), SeloRobo(), ConvidarContatos(), Convite() (+86 more)

### Community 31 - "Campos do editor de páginas"
Cohesion: 0.07
Nodes (36): Bloco, BlocoCliente, BlocoParceiros, BlocoPronto, BLOCOS_CLIENTE, BLOCOS_PARCEIROS, CampoLista, CAMPOS_LISTA (+28 more)

### Community 32 - "pdf.ts"
Cohesion: 0.22
Nodes (8): A4, buscar(), CINZA, ESCURO, LINHA, MENTA, OpcoesPdf, TEXTO

### Community 33 - "Ferramentas de desenvolvimento"
Cohesion: 0.08
Nodes (26): devDependencies, autoprefixer@^10.6.1, eslint@^9.39.5, jsdom@^29.1.1, pg@^8.23.1, postcss@^8.5.31, @types/node@^22.20.5, @types/papaparse@^5.5.2 (+18 more)

### Community 34 - "LeituraIA.tsx"
Cohesion: 0.12
Nodes (19): ACEITOS_IA, ehDocx(), ehTexto(), LeituraContato, lerContatoComIA(), Lista(), RespostaLeitura, RevisaoLeitura() (+11 more)

### Community 35 - "Trilha.tsx"
Cohesion: 0.14
Nodes (24): baixarCertificadoPdf(), Certificado, HORAS_NOVA_TENTATIVA, liberaNovaTentativaEm(), Modulo, Pergunta, Progresso, Tentativa (+16 more)

### Community 36 - "package.json"
Cohesion: 0.09
Nodes (22): cmdk@^1.1.1, pdf-lib@^1.17.1, @radix-ui/react-alert-dialog@^1.2.1, @radix-ui/react-dialog@^1.3.1, @radix-ui/react-popover@^1.3.1, @radix-ui/react-scroll-area@^1.4.0, read-excel-file@^5.8.8, @supabase/supabase-js@^2.118.0 (+14 more)

### Community 37 - "index.mjs"
Cohesion: 0.05
Nodes (70): baixar(), conteudoDaMidia(), dadosArquivo(), ehGrupo(), ehParticular(), executar(), jidDaConversa(), jidDoNumero() (+62 more)

### Community 38 - "dadosV2.ts"
Cohesion: 0.10
Nodes (18): ACAO_MARCOS, AcaoWise, CumpreNivel, DESCRICAO_MARCOS, GrupoNivel, Leitura, Marco, MarcoConfig (+10 more)

### Community 39 - "Certificado em PDF"
Cohesion: 0.13
Nodes (21): baixarCertificado(), BORDA, buscar(), CINZA, DadosCertificado, desenhar(), ESCURO, FontesCertificado (+13 more)

### Community 40 - "Briefing técnico da v1"
Cohesion: 0.13
Nodes (17): Automacoes e agendamentos pg_cron, Modelos de e-mail editaveis, Matriz de permissoes aplicada por RLS, Modelo de dados ponto de partida, Pagina publica /r/:token, Dados iniciais (seed), Pilha Vite React TypeScript Supabase, Testes obrigatorios RLS e regras (+9 more)

### Community 42 - "Playbook do programa"
Cohesion: 0.13
Nodes (23): Capacidade 12 horas por mes, Dois pilares prateleira RFP e Base Ativa, Pacotes C B A (instrucoes), Atribuicao de lead primeiro contato registrado, Base Ativa 12 semanas 6 encontros, Capacidade e agenda de terca, Carteira atual e classificacao preliminar, Certificados e materiais (+15 more)

### Community 43 - "ok"
Cohesion: 0.15
Nodes (16): PessoaInterna, trimestreDe(), trimestresProximos(), useConfiguracao(), usePessoasInternas(), Categoria, EventoRfp, OpcaoComNome (+8 more)

### Community 44 - "relatorio-semanal/index.ts"
Cohesion: 0.21
Nodes (17): TABELAS, PAPEIS, BENEF, GRUPOS, enviarEmail(), layoutEmail(), listaHtml(), modeloEmail() (+9 more)

### Community 45 - "public.perfis"
Cohesion: 0.06
Nodes (45): public.feriados, public.is_admin(), public.is_consultor(), public.is_dia_util(), public.is_diretor(), public.is_financeiro(), public.is_interno(), public.is_interno_leitura() (+37 more)

### Community 46 - "Blocos da landing e vídeo"
Cohesion: 0.10
Nodes (20): ApiYT, CAPA_VIDEO, carregarApiYT(), CartaoDepoimento(), CASOS, CLIENTES, Depoimento, DEPOIMENTOS (+12 more)

### Community 47 - "contrato.test.ts"
Cohesion: 0.16
Nodes (16): carregarModelo(), Quadro(), gerar(), salvarQuadro(), Secao(), camposVisiveis(), docxParaPdf(), elementos() (+8 more)

### Community 48 - "public.cadastros_cliente"
Cohesion: 0.16
Nodes (11): public.definir_acesso_usuario_parceiro(), public.abrir_desligamento_inadequacao(), public.cadastrar_cliente_parceiro(), public.config_landing_cliente, public.definir_logo_parceiro(), public.garantir_link_cliente(), public.links_cliente, public.registrar_diagnostico_cliente() (+3 more)

### Community 49 - "cadastro-parceiro/index.ts"
Cohesion: 0.13
Nodes (20): enviar(), lista(), SEM_CACHE, texto(), eventoMeta(), SEM_CACHE, sha256(), texto() (+12 more)

### Community 50 - "Cruzamento e maturidade (banco)"
Cohesion: 0.15
Nodes (12): public.concluir_acao_wise(), public.sugerir_maturidade(), public.aceitar_termo_cruzamento(), public.aceites_cruzamento, public.base_wise_cruzamento, public.coincidencias_cruzamento, public.cruzamentos, public.decidir_coincidencia() (+4 more)

### Community 51 - "whatsapp-robo/index.ts"
Cohesion: 0.18
Nodes (9): arquivoDaFoto(), Corpo, EXT, Grupo, limpo(), Membro, Mensagem, Midia (+1 more)

### Community 52 - "Configuração do TypeScript (app)"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, baseUrl, isolatedModules, jsx, lib, module, moduleDetection (+12 more)

### Community 53 - "lib/formato.ts"
Cohesion: 0.36
Nodes (11): ConversaPendente, haQuanto(), Conversas(), participantesDe(), Pendente, Pendentes(), ReadAi(), Solicitacoes() (+3 more)

### Community 54 - "20261023000005_rfp_painel_rotinas.sql"
Cohesion: 0.11
Nodes (26): public.eventos_rfp, public.notificacoes, public.paginas_rfp, public.pedido_rfp_opcoes, public.pedidos_rfp, t_upd, public.assinados_na_categoria(), public.meus_rfps() (+18 more)

### Community 55 - "public.empresas_grupo"
Cohesion: 0.06
Nodes (48): public.empresas_grupo, public.niveis, public.atualizar_estado_comissao(), public.regua_atendimento, public.requisitos_nivel, public.trg_comprovacao_prazo(), public.avaliacoes_maturidade, public.comunicado_leituras (+40 more)

### Community 56 - "leitura.ts"
Cohesion: 0.09
Nodes (24): PAPEIS, b64(), conferirAssinatura(), hex(), hmac(), processar(), Reuniao, Arquivo (+16 more)

### Community 57 - "Configuração do shadcn"
Cohesion: 0.12
Nodes (16): aliases, components, hooks, lib, ui, utils, rsc, $schema (+8 more)

### Community 58 - "Scripts Python"
Cohesion: 0.14
Nodes (5): q(), slug(), js(), lit(), main()

### Community 59 - "Tema claro e escuro"
Cohesion: 0.21
Nodes (14): OPCOES, SeletorAparencia(), Toaster(), ToasterProps, aplicarTema(), areaComTema(), definirPreferencia(), lerPreferencia() (+6 more)

### Community 60 - "Autodiagnóstico"
Cohesion: 0.18
Nodes (14): Autodiagnostico(), Resultado(), AFIRMACOES, ChaveCriterio, ChavePilar, chaveResposta(), CRITERIOS, ESCALA (+6 more)

### Community 61 - "Instruções do projeto e contratos"
Cohesion: 0.16
Nodes (12): Geracao de contratos docxtemplater e PDF, Abordagem e mensagens, Comissao 40 por cento primeira mensalidade, Entregas tipicas por parceiro, Identidade visual verde menta, Papel do assistente do programa por parceiro, Funil Wise Partners etapas e campos, Mensagens padrao e regras de abordagem (+4 more)

### Community 62 - "Catalogo.tsx"
Cohesion: 0.25
Nodes (10): ParceiroComunidade, useComunidadeParceiros(), AvisoAcesso(), Catalogo(), DORES, EsqueletoCatalogo(), Faceta, Filtros() (+2 more)

### Community 63 - "Constituição e princípios"
Cohesion: 0.18
Nodes (10): Constituicao do Portal Wise Partners, Cruzamento de carteiras (so CNPJ, sem guardar lista do parceiro), IV.9 Desligamento nunca automatico (aprovacao do Diretor), IV.2 Minimo de 3 opcoes por categoria na pagina de RFP, IV.10 Protecao da indicacao por 180 dias, Fluxos principais (registrar contato, reuniao semanal, RFP, indicar, subir de nivel), LEIA-ME.md (pacote de especificacao 2.0), Contrato de Parceria Comercial versao 2 (clausula 10.4) (+2 more)

### Community 64 - "Categorias de parceiros"
Cohesion: 0.18
Nodes (12): Categoria Consultoria de gestao (fronteira com a Wise), Categoria CRM e forca de vendas, Categoria Design e tecnologia digital (exclui marketing da Triade), Categoria ERP, 22 categorias comerciais com campos especificos, Perfis e categorias institucionais, Marcacao [RFP] de campos, Perfil comum a todos os parceiros comerciais (+4 more)

### Community 65 - "useAuth"
Cohesion: 0.06
Nodes (89): Ciclo, CicloCard(), ItemFila, PropostasBaseAtiva(), usePropostasBaseAtiva(), useTrilhas(), useTrilhas(), ProgressoTrilha() (+81 more)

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

### Community 70 - "AppLayout.tsx"
Cohesion: 0.23
Nodes (14): AvisoSenhaProvisoria(), AbasDaSecao(), AppLayout(), BarraUsuario(), BotaoRegistro(), Estrutura(), Navegacao(), Sino() (+6 more)

### Community 71 - "Deploy e dados de demonstração"
Cohesion: 0.22
Nodes (13): Dados de demonstracao so por seed_demo.sql (excecao: contas Ver como), Deploy provisorio e historico de publicacoes, Beneficios por nivel (migracao 40, fim da hierarquia de pacotes), Contas de demonstracao do Ver como (marca demonstracao, migracao 39), Proposta comercial: comissao da Wise por tipo de venda (pontual 6%, continuo 40%), Infraestrutura: Supabase (banco, auth, functions) e Netlify (site estatico), Comissao de 40% da primeira mensalidade, sem repasse minimo, Arquitetura de informacao do portal (+5 more)

### Community 72 - "public.cadastros_landing"
Cohesion: 0.05
Nodes (72): public.chamar_rotina(), public.config_num(), public.indicacao_publica(), public._registrar_indicacao_core(), public.registrar_atividade_auto(), public.relatorio_semanal_v2(), public.clientes_do_link(), public.cadastrar_cliente_grupo() (+64 more)

### Community 73 - "Configuração do TypeScript (node)"
Cohesion: 0.15
Nodes (12): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleDetection, moduleResolution, noEmit (+4 more)

### Community 74 - "Regras de interface do CLAUDE.md"
Cohesion: 0.23
Nodes (12): CLAUDE.md (instrucoes do projeto), Kit de componentes e vitrine (src/components/kit, /app/vitrine), PageHeader com pergunta e cinco estados de dados, Regra: nunca usar travessao nem meia-risca, Skills wise-design-system e wise-dashboards (marca, paineis), Cinco camadas de tela (heroi, apoio, explicacao, acao, detalhe), Funcoes SQL para series e resumos por tela (indicador_serie, minhas_pendencias), Trecho de CLAUDE.md sobre interface (versao inicial) (+4 more)

### Community 75 - "Níveis e ICP (instruções)"
Cohesion: 0.27
Nodes (11): ICP da Wise Makers (instrucoes), Niveis Elite Premium Select (instrucoes), Status de atividade por nivel, Parceiro estrategico, Regua da Parceria Comercial Elite Premium Select, Resgate escalonado, Status de atividade, ICP da Wise Makers (+3 more)

### Community 76 - "DialogContent"
Cohesion: 0.17
Nodes (59): EventoFinalDialog(), FilaItem(), AdicionarBaseAtiva(), PublicarDialog(), ModuloDialog(), nomeDoCaminho(), PerguntaDialog(), TrilhaDialog() (+51 more)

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

### Community 85 - "moeda"
Cohesion: 0.13
Nodes (27): CHAVES_LISTA, COLUNAS_CSV, dias(), exportarPlanilhaCsv(), horas(), LinhaPlanilha, meses(), NUM (+19 more)

### Community 86 - "portal/dados.ts"
Cohesion: 0.18
Nodes (7): CAMPOS_META_CONTRAPARTIDA, MetaDaContrapartida, Contrapartida, MeuParceiro, MeuRfp, useMeusRfps(), useMinhasContrapartidas()

### Community 87 - "Scripts do package.json"
Cohesion: 0.22
Nodes (9): scripts, build, build:dev, dev, lint, preview, test, test:db (+1 more)

### Community 88 - "tailwindcss"
Cohesion: 0.29
Nodes (6): tailwindcss-animate@^1.0.7, tailwindcss@^3.4.19, @tailwindcss/typography@^0.5.20, tailwindcss, tailwindcss-animate, @tailwindcss/typography

### Community 89 - "navegacao.ts"
Cohesion: 0.16
Nodes (16): BarraAbas(), MenuSecoes(), Secao, Aba, AbaParceiro, casaAba(), FINANCEIRO, GESTAO (+8 more)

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

### Community 96 - "20261128000041_paginas_campanhas.sql"
Cohesion: 0.27
Nodes (10): public.atualizar_visita(), public.entrar_fila_pagina(), public.metricas_campanhas(), public.metricas_paginas(), public.paginas_publicas, public.registrar_visita(), public.visitas_pagina, public._parceiro_do_grupo() (+2 more)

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
Cohesion: 0.16
Nodes (20): rotuloTrimestre(), numero(), BarraMeta(), BlocoMetas(), CartaoMeta(), textoValor(), EtapaFunilReverso, fracaoDoTrimestre() (+12 more)

### Community 109 - "contrato.ts"
Cohesion: 0.15
Nodes (14): Bloco, Campo, CAMPOS_QUADRO, cx(), DadosQuadro, dataBr(), decodificar(), marcadores() (+6 more)

### Community 110 - "oggOpus.ts"
Cohesion: 0.26
Nodes (11): RFC-6716, amostrasOpus(), cabecalhoOpus(), CONTEINERES, crcOgg(), ID, lerVint(), lerWebm() (+3 more)

### Community 112 - "Bolha.tsx"
Cohesion: 0.30
Nodes (11): Arquivo(), Bolha(), duracao(), hora(), Item, legenda(), soEmoji(), tamanho() (+3 more)

### Community 113 - "20261024000011_recrutamento_nivel_entrada.sql"
Cohesion: 0.27
Nodes (9): public.criterios_scorecard, public.scorecard_vigente(), public.scorecards, public.trg_scorecard(), public.trg_scorecard_depois(), t_hist, t_hist2, t_scorecard (+1 more)

### Community 114 - "public.leituras_ia"
Cohesion: 0.07
Nodes (28): public.sincronizar_tarefas(), public.tarefa_comentarios, public.tarefas, public.tarefas_sync, public.trg_tarefa(), t_tarefa, tarefas_regra_aberta, public.leituras_ia (+20 more)

### Community 115 - "Membros.tsx"
Cohesion: 0.22
Nodes (14): Visoes(), FAIXAS_FATURAMENTO, faixa(), FILA_ABERTA, Filtro, INTERESSE, Membro, MembrosComunidade() (+6 more)

### Community 130 - "Robô do WhatsApp do Portal Wise Partners"
Cohesion: 0.33
Nodes (5): Atualizar o robô, Desligar ou trocar de número, Instalar (uma vez), No dia a dia, Robô do WhatsApp do Portal Wise Partners

### Community 131 - "ParceiroLayout.tsx"
Cohesion: 0.31
Nodes (11): useAcessoHub(), usePedidosAbertos(), PainelAvisos(), AbasDaSecao(), Contador(), Navegacao(), ParceiroLayout(), useContadores() (+3 more)

### Community 132 - "Campanhas.tsx"
Cohesion: 0.26
Nodes (13): Campanhas, Anuncio, BotaoCopiar(), Campanhas(), CartaoPagina(), fracao(), num(), Numero() (+5 more)

### Community 133 - "eslint.config.js"
Cohesion: 0.18
Nodes (10): @eslint/js@^9.39.5, eslint-plugin-react-hooks@^5.2.0, eslint-plugin-react-refresh@^0.5.7, globals@^17.13.0, typescript-eslint@^8.72.0, @eslint/js, eslint-plugin-react-hooks, eslint-plugin-react-refresh (+2 more)

### Community 134 - "fotoPadrao.ts"
Cohesion: 0.53
Nodes (5): carregar(), gerarFotoPadrao(), iniciaisDe(), MARCA, retangulo()

### Community 135 - "CalendarioReunioes.tsx"
Cohesion: 0.38
Nodes (6): CalendarioReunioes(), chaveDia(), DIAS, hora(), MESES, Reuniao

### Community 136 - "SemAcesso.tsx"
Cohesion: 0.40
Nodes (4): Inicio(), PrimeiroAcesso, Protegida(), SemAcesso()

### Community 138 - "programa/VerComo.tsx"
Cohesion: 0.27
Nodes (9): useLinkExemplo(), abrirComo(), Conta, Grupo, GRUPOS, PaginasPublicas(), tipoDe(), TIPOS (+1 more)

### Community 140 - "cors.ts"
Cohesion: 0.49
Nodes (5): cors, erro(), json(), doUsuario(), perfilDaRequisicao()

### Community 141 - "RegistroContatoDialog"
Cohesion: 0.33
Nodes (7): ImportarArquivo(), agoraLocal(), localDe(), RegistroContatoDialog(), aplicarLeitura(), ler(), salvar()

### Community 142 - "FormAndamento"
Cohesion: 0.29
Nodes (7): AtualizacaoPendente(), Linha(), useConfirmarAtualizacao(), rotuloValorBase(), Campo(), doRegistro(), FormAndamento()

## Ambiguous Edges - Review These
- `Fluxo de desligamento (inatividade e inadequacao)` → `Protecao da indicacao por 180 dias`  [AMBIGUOUS]
  specs/002-evolucao-metodo-octo/spec.md · relation: conceptually_related_to

## Knowledge Gaps
- **60 isolated node(s):** `RFC-6716`, `DATABASE_URL`, `@playwright/mcp`, `@upstash/context7-mcp`, `Fluxo do parceiro no cruzamento (aceite, extrairDaPlanilha, Edge Function)` (+55 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 806 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **32 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Button` connect `DialogContent` to `Comissoes.tsx`, `Label`, `FormularioCadastro.tsx`, `ParceiroLayout.tsx`, `react`, `Campanhas.tsx`, `CalendarioReunioes.tsx`, `Seções, tarefas e visões`, `AbaDesligamento.tsx`, `programa/VerComo.tsx`, `SemAcesso.tsx`, `NavegacaoSecoes.tsx`, `RegistroContatoDialog`, `FormAndamento`, `Membros.tsx`, `toastErro`, `parceiros/dados.ts`, `lib/formato.ts`, `Componentes.tsx`, `Capacitação e menus`, `AbaOnboarding.tsx`, `Vazio`, `FaixaVerComo`, `Entrar.tsx`, `landing.ts`, `Seções das landings`, `Mensagens.tsx`, `LeituraIA.tsx`, `Trilha.tsx`, `Blocos da landing e vídeo`, `contrato.test.ts`, `lib/formato.ts`, `Autodiagnóstico`, `Catalogo.tsx`, `useAuth`, `AppLayout.tsx`, `PaginaRfp.tsx`, `Membros.tsx`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **Are the 50 inferred relationships involving `toastErro()` (e.g. with `CicloCard()` and `EventoFinalDialog()`) actually correct?**
  _`toastErro()` has 50 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-6716`, `DATABASE_URL`, `@playwright/mcp` to the rest of the system?**
  _60 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Comissoes.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08888888888888889 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `Testes e ajuda` to `Ferramentas de desenvolvimento`, `cruzamento.ts`, `FormularioCadastro.tsx`, `package.json`, `Certificado em PDF`, `NavegacaoSecoes.tsx`, `contrato.test.ts`, `toastErro`, `vite`, `Campos do editor de páginas`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `Label` be split into smaller, more focused modules?**
  _Cohesion score 0.11290322580645161 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Fluxo de desligamento (inatividade e inadequacao)` and `Protecao da indicacao por 180 dias`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._