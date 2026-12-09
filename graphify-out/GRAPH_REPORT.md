# Graph Report - wise-partners  (2026-12-09)

## Corpus Check
- 461 files · ~569,859 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 12 file(s) not represented in the graph (top: (none) 4, .bat 3, .command 2)

## Summary
- 4047 nodes · 16105 edges · 175 communities (137 shown, 38 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 357 edges (avg confidence: 0.85)
- Token cost: 751,460 input · 0 output

## Graph Freshness
- Built from commit: `f13b9b03`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- react
- public.leituras_ia
- FormularioCadastro.tsx
- Resultados.tsx
- Carregando
- Comissoes.tsx
- useAuth
- AbaFichaApresentacao.tsx
- Tarefas.tsx
- DadosEmpresa.tsx
- public.parceiros
- Testes e ajuda
- Button
- Rotas do App
- ListaCertificados.tsx
- AppLayout.tsx
- Cabecalho
- public.indicacoes
- tema.ts
- funil.ts
- 20261023000004_regras.sql
- 20261024000012_onboarding_capacitacao.sql
- public.sugerir_maturidade
- AbaOnboarding.tsx
- Detalhe.tsx
- dependencies
- oportunidades/dados.ts
- public
- LandingParceiros.tsx
- Diagnóstico de UX por tela
- Mensagens.tsx
- Campos do editor de páginas
- PorEmpresa.tsx
- Ferramentas de desenvolvimento
- toastErro
- gestao/formato.ts
- catalogo/dados.ts
- index.mjs
- sheet.tsx
- Certificado em PDF
- Briefing técnico da v1
- Tabelas de configuração e PDF
- Playbook do programa
- rotulos.ts
- relatorio-semanal/index.ts
- 20261024000010_custos_esforco.sql
- Blocos da landing e vídeo
- ContratoPadrao.tsx
- 20261106000024_landing_clientes.sql
- cadastro-parceiro/index.ts
- Pilula
- whatsapp-robo/index.ts
- Configuração do TypeScript (app)
- Oportunidade.tsx
- public.pedidos_rfp
- 20261024000015_gestao_resultado.sql
- leitura.ts
- Configuração do shadcn
- Scripts Python
- cn
- Autodiagnóstico
- Instruções do projeto e contratos
- LandingCliente.tsx
- Constituição e princípios
- Categorias de parceiros
- Entrar.tsx
- cruzamento.ts
- IA e categorias na RFP
- Spec da v1 e referências
- ai-gateway/index.ts
- Catalogo.tsx
- Deploy e dados de demonstração
- public.categorias
- Configuração do TypeScript (node)
- Regras de interface do CLAUDE.md
- Níveis e ICP (instruções)
- programa/VerComo.tsx
- Configuração do TypeScript (base)
- Sistema de design e tokens
- Tarefas da v1 e alertas
- Nível, ranking e regras (RPC)
- Princípios de acesso e login
- Landings e textos legais
- Diagnóstico de UX e divergências
- Convenções da v2
- urlImagemEmpresa
- termos-servico-2026-12-07.md
- Scripts do package.json
- tailwindcss
- Campanhas.tsx
- vite
- Indicação protegida (RPC)
- Resultado do canal e custos (RPC)
- Checklists e briefing da v2
- Servidores MCP
- ParceiroBusca.tsx
- 20261128000041_paginas_campanhas.sql
- mensagens/dados.ts
- seed_demo.sql
- API do banco e migrações v2
- Cruzamento e banco local
- Nível híbrido e coleta de parcerias
- Metas e ICP
- public.resultados_interacao
- Parceria institucional (playbook)
- Desligamento e rotinas
- Painel, fases e carteira por pessoa
- PaginaRfp.tsx
- 20261204000052_whatsapp_grupos_wise_partners.sql
- contrato.ts
- oggOpus.ts
- Script de testes do banco
- Bolha.tsx
- AbaLinhaTempo.tsx
- ExtrairDossieDialog.tsx
- Leitor.tsx
- Documentos internos
- Robô do WhatsApp do Portal Wise Partners
- public.perfis
- 20261120000029_paginas_editaveis.sql
- pdf.ts
- CabecalhoFicha.tsx
- parceiros/dados.ts
- RegistroContatoDialog
- client.ts
- sugerir-tarefas/index.ts
- supabase.ts
- public.tarefas
- navegacao.ts
- FilaParceiros.tsx
- ajustes_20261206b.sql
- ajustes_20261206.sql
- niveis_etapas_20261206.sql
- FichaParceiro.tsx
- react-router-dom
- Conexao.tsx
- ParceiroLayout.tsx
- Selos.tsx
- Conversas.tsx
- indicacoes/dados.ts
- FichaCliente.tsx
- contrato.test.ts
- eslint.config.js
- papaparse
- package.json
- capturarOrigem
- pdf-lib
- @radix-ui/react-avatar
- @radix-ui/react-checkbox
- @radix-ui/react-dropdown-menu
- @radix-ui/react-slot
- @radix-ui/react-switch
- @radix-ui/react-tabs
- @radix-ui/react-tooltip
- tailwind-merge

## God Nodes (most connected - your core abstractions)
1. `Button` - 319 edges
2. `cn()` - 316 edges
3. `public.parceiros` - 253 edges
4. `toastErro()` - 230 edges
5. `useAuth()` - 182 edges
6. `react` - 161 edges
7. `public.perfis` - 152 edges
8. `lucide-react` - 147 edges
9. `Input` - 141 edges
10. `Carregando()` - 134 edges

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

## Communities (175 total, 38 thin omitted)

### Community 0 - "react"
Cohesion: 0.08
Nodes (74): lucide-react, react, sonner, @tanstack/react-query, Encontro, EncontroLinha(), MOTIVOS_NAO_REALIZADO, Situacao (+66 more)

### Community 1 - "public.leituras_ia"
Cohesion: 0.12
Nodes (16): public.leituras_ia, public.registrar_contato_lido(), public.trg_oferta_hub(), leituras_ia_externo, public.conversas_pendentes(), public.limpar_whatsapp_antigo(), public.trg_leitura_estado(), public.trg_leitura_tarefa() (+8 more)

### Community 2 - "FormularioCadastro.tsx"
Cohesion: 0.10
Nodes (29): Campo(), Etapas(), FormularioCadastro(), avancar(), enviar(), focarErro(), irPara(), Opcao() (+21 more)

### Community 3 - "Resultados.tsx"
Cohesion: 0.09
Nodes (33): ChartConfig, ChartContainer, ChartContext, ChartContextProps, ChartLegendContent, ChartStyle(), ChartTooltipContent, getPayloadConfigFromPayload() (+25 more)

### Community 4 - "Carregando"
Cohesion: 0.09
Nodes (49): Ciclo, CicloCard(), ItemFila, PropostasBaseAtiva(), usePropostasBaseAtiva(), useTrilhas(), contatoDoPedido(), useComunidadeParceiro() (+41 more)

### Community 5 - "Comissoes.tsx"
Cohesion: 0.07
Nodes (46): ComissaoItem(), Dado(), Comissao, ESTADOS_TODOS, estadosPermitidosFinanceiro(), ROTULO_PARCELA, SELECT_COMISSAO, somar() (+38 more)

### Community 6 - "useAuth"
Cohesion: 0.05
Nodes (71): baixarCertificadoPdf(), Certificado, HORAS_NOVA_TENTATIVA, liberaNovaTentativaEm(), Modulo, Pergunta, Progresso, Tentativa (+63 more)

### Community 7 - "AbaFichaApresentacao.tsx"
Cohesion: 0.25
Nodes (14): CampoDef, CampoValor(), valorCampoTexto(), Parceiro, useCampos(), useParceiroCampos(), AbaFichaApresentacao(), CAMPOS_PARCERIA (+6 more)

### Community 8 - "Tarefas.tsx"
Cohesion: 0.08
Nodes (47): aberta(), Comentario, diasAte(), faixaPrazo(), FAIXAS_PRAZO, GRUPOS_REGRA, iniciais(), ItemChecklist (+39 more)

### Community 9 - "DadosEmpresa.tsx"
Cohesion: 0.18
Nodes (19): invalidarParceiro(), perfisInternos(), revisar(), ProximosPassos(), concluir(), criar(), salvar(), CategoriasParceiro() (+11 more)

### Community 10 - "public.parceiros"
Cohesion: 0.04
Nodes (99): public.catalogo_contrapartidas, public.niveis, public.pacotes, ciclo_ativo_por_parceiro, parceiro_uma_principal, parceiros_cnpj_unico, public.ciclos_base_ativa, public.contratos_gerados (+91 more)

### Community 11 - "Testes e ajuda"
Cohesion: 0.06
Nodes (51): vitest, copiar(), enviar(), P, pool, prepararDados(), Q, transacao() (+43 more)

### Community 12 - "Button"
Cohesion: 0.10
Nodes (88): EventoFinalDialog(), FilaItem(), AdicionarBaseAtiva(), PublicarDialog(), ModuloDialog(), nomeDoCaminho(), PerguntaDialog(), TrilhaDialog() (+80 more)

### Community 13 - "Rotas do App"
Cohesion: 0.07
Nodes (55): App(), BaseAtiva, Campanhas, Capacitacao, ClientesGrupo, Comissoes, Comunicados, Conta (+47 more)

### Community 14 - "ListaCertificados.tsx"
Cohesion: 0.19
Nodes (22): useCertificados(), ListaCertificados(), copiar(), data(), FilaParceiros(), abrirAprovacao(), mudar(), linkWhats() (+14 more)

### Community 15 - "AppLayout.tsx"
Cohesion: 0.17
Nodes (15): PainelAvisos(), AbasDaSecao(), AppLayout(), BarraUsuario(), BotaoRegistro(), Estrutura(), Navegacao(), Sino() (+7 more)

### Community 16 - "Cabecalho"
Cohesion: 0.13
Nodes (33): TextoLegal(), AceitarTermos(), ContratoAnterior(), RegistroAceite(), AceiteTermos, CHAVE_TERMOS, FRASE_TERMOS, Termos (+25 more)

### Community 17 - "public.indicacoes"
Cohesion: 0.12
Nodes (71): public.empresas_grupo, public.etapas_funil, public.tipos_atividade, public.atividades, public.comprovacoes, public.contrapartidas, public.propostas_ficha, public.proximos_passos (+63 more)

### Community 18 - "tema.ts"
Cohesion: 0.15
Nodes (18): OPCOES, SeletorAparencia(), Toaster(), ToasterProps, aplicarTema(), areaComTema(), definirPreferencia(), lerPreferencia() (+10 more)

### Community 19 - "funil.ts"
Cohesion: 0.05
Nodes (111): AvatarEmpresa(), Chips(), vazio(), useGruposDasEmpresas(), AJUDA_ETAPA_RFP, Andamento, ContatoCliente, DadosParticipante (+103 more)

### Community 20 - "20261023000004_regras.sql"
Cohesion: 0.04
Nodes (64): public.criterios_icp, public.base_ativa_encontros, on_auth_user_created, public.atualizar_estado_comissao(), public.calcular_status(), public.definir_acesso_usuario_parceiro(), public.is_etapa_perda(), public.nivel_sugerido() (+56 more)

### Community 21 - "20261024000012_onboarding_capacitacao.sql"
Cohesion: 0.07
Nodes (36): public.certificados, public.concluir_modulo(), public.corrigir_teste(), public.pessoas_certificadas(), public.publicar_trilha(), public.responsavel_certificado(), public.trg_perfil_certificados(), public.trg_trilha_parceiro() (+28 more)

### Community 22 - "public.sugerir_maturidade"
Cohesion: 0.21
Nodes (11): public.concluir_acao_wise(), public.aceitar_termo_cruzamento(), public.aceites_cruzamento, public.base_wise_cruzamento, public.coincidencias_cruzamento, public.cruzamentos, public.decidir_coincidencia(), public.excluir_cruzamentos() (+3 more)

### Community 23 - "AbaOnboarding.tsx"
Cohesion: 0.09
Nodes (54): abrirArquivoTrilha(), BUCKET_TRILHAS, Certificado, lista(), Modulo, Pergunta, Progresso, Tentativa (+46 more)

### Community 24 - "Detalhe.tsx"
Cohesion: 0.17
Nodes (21): enviar(), Campo(), gravar(), useApagarTarefa(), useComentar(), useComentarios(), useCriarTarefa(), useNovaSugestao() (+13 more)

### Community 25 - "dependencies"
Cohesion: 0.06
Nodes (33): dependencies, class-variance-authority@^0.7.1, @dnd-kit/core@6.3.1, docxtemplater@^3.71.1, lucide-react@^1.61.0, ogg-opus-decoder@^1.7.5, @pdf-lib/fontkit@^1.1.1, qrcode@^1.5.4 (+25 more)

### Community 26 - "oportunidades/dados.ts"
Cohesion: 0.06
Nodes (48): GrupoAtalho, Anexo, CadastroLink, clienteEsperando(), ConversaLigada, DatasLead, diasNaEtapa(), Etapa (+40 more)

### Community 27 - "public"
Cohesion: 0.04
Nodes (102): public.convites, public.aprovacoes, public.contatos, public.parceiro_contatos, public.registrar_indicacao(), public.chamar_rotina(), public.config_num(), public._registrar_indicacao_core() (+94 more)

### Community 28 - "LandingParceiros.tsx"
Cohesion: 0.11
Nodes (35): FaixaEvento(), FaixaLogos(), QuadroCases(), QuadroValorHub(), Secao(), SecaoDepoimentos(), CartaoEmpresaGrupo(), LINHAS_ACESSO (+27 more)

### Community 29 - "Diagnóstico de UX por tela"
Cohesion: 0.06
Nodes (14): A1 Avaliacao de design: Painel, Parceiros e Ficha do parceiro, Botao flutuante Registrar contato cobre conteudo no celular, Cinco camadas de painel (skill wise-dashboards), Metodo: heuristicas de Nielsen, carga cognitiva e personas (Impeccable critique A), A2 Avaliacao A: Indicacoes, Comissoes, Base Ativa, Atividades e Configuracoes, Problemas comuns C1 a C8 (kit nao usado, estados genericos, rotulos, color-scheme, botao flutuante, URL, calculo no componente), A3 Portal do parceiro (Inicio, Indicacoes) e pagina publica de RFP, Persona: dono da empresa parceira no celular (Casey, Jordan, Sam, Riley) (+6 more)

### Community 30 - "Mensagens.tsx"
Cohesion: 0.10
Nodes (32): Item, linkAssinado(), useArquivos(), useConversas(), useFotos(), useMensagensDoGrupo(), useModoRapido(), useNomesDoTime() (+24 more)

### Community 31 - "Campos do editor de páginas"
Cohesion: 0.06
Nodes (40): Bloco, BlocoCliente, BlocoParceiros, BlocoPronto, BLOCOS_CLIENTE, BLOCOS_PARCEIROS, CampoLista, CAMPOS_LISTA (+32 more)

### Community 32 - "PorEmpresa.tsx"
Cohesion: 0.21
Nodes (14): ContatoDaEmpresa, Conversa, EmpresaMensagens, useEmpresasMensagens(), FotoGrupo(), iniciais(), Empresa(), Linha() (+6 more)

### Community 33 - "Ferramentas de desenvolvimento"
Cohesion: 0.08
Nodes (26): devDependencies, autoprefixer@^10.6.1, eslint@^9.39.5, jsdom@^29.1.1, pg@^8.23.1, postcss@^8.5.31, @types/node@^22.20.5, @types/papaparse@^5.5.2 (+18 more)

### Community 34 - "toastErro"
Cohesion: 0.07
Nodes (49): confirmarAprovacao(), senhaProvisoria(), baixarDoStorage(), ContratoAssinado(), anexar(), dadosIniciais(), Quadro(), gerar() (+41 more)

### Community 35 - "gestao/formato.ts"
Cohesion: 0.06
Nodes (56): PessoaInterna, rotuloTrimestre(), trimestreDe(), trimestresProximos(), useConfiguracao(), usePessoasInternas(), CHAVES_LISTA, COLUNAS_CSV (+48 more)

### Community 36 - "catalogo/dados.ts"
Cohesion: 0.15
Nodes (11): AcessoComunidade, ESTADOS_OFERTA, NivelComunidade, OfertaPerfil, Pedido, PerfilComunidade, RESULTADOS, Solucao (+3 more)

### Community 37 - "index.mjs"
Cohesion: 0.05
Nodes (70): baixar(), conteudoDaMidia(), dadosArquivo(), ehGrupo(), ehParticular(), executar(), jidDaConversa(), jidDoNumero() (+62 more)

### Community 38 - "sheet.tsx"
Cohesion: 0.15
Nodes (24): Condicao(), FichaEmpresa(), CadastroCompleto, dataHora(), DetalheCadastro(), foneWhats(), Grupo(), INTERESSE (+16 more)

### Community 39 - "Certificado em PDF"
Cohesion: 0.13
Nodes (20): baixarCertificado(), BORDA, buscar(), CINZA, DadosCertificado, desenhar(), ESCURO, FontesCertificado (+12 more)

### Community 40 - "Briefing técnico da v1"
Cohesion: 0.13
Nodes (17): Automacoes e agendamentos pg_cron, Modelos de e-mail editaveis, Matriz de permissoes aplicada por RLS, Modelo de dados ponto de partida, Pagina publica /r/:token, Dados iniciais (seed), Pilha Vite React TypeScript Supabase, Testes obrigatorios RLS e regras (+9 more)

### Community 42 - "Playbook do programa"
Cohesion: 0.13
Nodes (23): Capacidade 12 horas por mes, Dois pilares prateleira RFP e Base Ativa, Pacotes C B A (instrucoes), Atribuicao de lead primeiro contato registrado, Base Ativa 12 semanas 6 encontros, Capacidade e agenda de terca, Carteira atual e classificacao preliminar, Certificados e materiais (+15 more)

### Community 43 - "rotulos.ts"
Cohesion: 0.06
Nodes (42): Categoria, Etapa, ParceiroCategoria, ParceiroLista, PerfilResumo, ProximoPasso, CHAVES_APRESENTACAO, GrupoCampos (+34 more)

### Community 44 - "relatorio-semanal/index.ts"
Cohesion: 0.25
Nodes (15): TABELAS, BENEF, GRUPOS, enviarEmail(), layoutEmail(), listaHtml(), modeloEmail(), agoraBrasilia() (+7 more)

### Community 45 - "20261024000010_custos_esforco.sql"
Cohesion: 0.15
Nodes (18): public.atividades_custo, public.config_int(), public.custo_hora_em(), public.custos_diretos, public.custos_diretos_expandidos(), public.remuneracoes, public.trg_atividade_custo(), public.trg_atividade_custo_depois() (+10 more)

### Community 46 - "Blocos da landing e vídeo"
Cohesion: 0.10
Nodes (18): ApiYT, CAPA_VIDEO, carregarApiYT(), CartaoDepoimento(), CASOS, CLIENTES, Depoimento, DEPOIMENTOS (+10 more)

### Community 47 - "ContratoPadrao.tsx"
Cohesion: 0.21
Nodes (15): Segmentado(), carregarModelo(), doPortal(), ModeloCarregado, elementos(), extrairTexto(), lerDocx(), marcadoresDoModelo() (+7 more)

### Community 48 - "20261106000024_landing_clientes.sql"
Cohesion: 0.20
Nodes (9): public.cadastrar_cliente_parceiro(), public.config_landing_cliente, public.definir_logo_parceiro(), public.garantir_link_cliente(), public.links_cliente, public.registrar_diagnostico_cliente(), public.resultado_matriz_5x5(), t_upd (+1 more)

### Community 49 - "cadastro-parceiro/index.ts"
Cohesion: 0.14
Nodes (18): enviar(), lista(), SEM_CACHE, texto(), eventoMeta(), SEM_CACHE, sha256(), texto() (+10 more)

### Community 50 - "Pilula"
Cohesion: 0.24
Nodes (16): Pilula(), OportunidadeDialog(), useConfigValor(), AbaDesligamento(), FluxoAtual(), AbaNivel(), Faltantes(), Resumo() (+8 more)

### Community 51 - "whatsapp-robo/index.ts"
Cohesion: 0.18
Nodes (9): arquivoDaFoto(), Corpo, EXT, Grupo, limpo(), Membro, Mensagem, Midia (+1 more)

### Community 52 - "Configuração do TypeScript (app)"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, baseUrl, isolatedModules, jsx, lib, module, moduleDetection (+12 more)

### Community 53 - "Oportunidade.tsx"
Cohesion: 0.09
Nodes (36): ConteudoGrupoDoLead(), CriarGrupoLead(), GrupoDoLeadDialog(), LeadDoGrupo, LigarConversa(), linkConversa(), numeroBR(), useAposLigar() (+28 more)

### Community 54 - "public.pedidos_rfp"
Cohesion: 0.08
Nodes (41): public.eventos_rfp, public.paginas_rfp, public.pedido_rfp_opcoes, public.pedidos_rfp, t_upd, public.assinados_na_categoria(), public.meus_rfps(), public.pode_gerir_pedido() (+33 more)

### Community 55 - "20261024000015_gestao_resultado.sql"
Cohesion: 0.06
Nodes (40): public.config(), public.config_int(), public.configuracoes, public.avaliacoes_maturidade, public.comunicados, public.definir_fase(), public.enviar_pesquisa_trimestral(), public.fase_programa (+32 more)

### Community 56 - "leitura.ts"
Cohesion: 0.08
Nodes (24): PAPEIS, b64(), conferirAssinatura(), hex(), hmac(), processar(), Reuniao, Arquivo (+16 more)

### Community 57 - "Configuração do shadcn"
Cohesion: 0.12
Nodes (16): aliases, components, hooks, lib, ui, utils, rsc, $schema (+8 more)

### Community 58 - "Scripts Python"
Cohesion: 0.15
Nodes (5): q(), slug(), js(), lit(), main()

### Community 59 - "cn"
Cohesion: 0.09
Nodes (32): FiltroCategorias(), ETAPAS, BotaoGrupo(), Avatar, AvatarFallback, AvatarImage, Badge(), BadgeProps (+24 more)

### Community 60 - "Autodiagnóstico"
Cohesion: 0.18
Nodes (14): Autodiagnostico(), Resultado(), AFIRMACOES, ChaveCriterio, ChavePilar, chaveResposta(), CRITERIOS, ESCALA (+6 more)

### Community 61 - "Instruções do projeto e contratos"
Cohesion: 0.16
Nodes (12): Geracao de contratos docxtemplater e PDF, Abordagem e mensagens, Comissao 40 por cento primeira mensalidade, Entregas tipicas por parceiro, Identidade visual verde menta, Papel do assistente do programa por parceiro, Funil Wise Partners etapas e campos, Mensagens padrao e regras de abordagem (+4 more)

### Community 62 - "LandingCliente.tsx"
Cohesion: 0.14
Nodes (30): BlocosBeneficios(), Cabeca(), CAIXA, CampoCliente(), Depoimentos(), DesenhoBeneficio(), Formatos(), FOTOS (+22 more)

### Community 63 - "Constituição e princípios"
Cohesion: 0.18
Nodes (10): Constituicao do Portal Wise Partners, Cruzamento de carteiras (so CNPJ, sem guardar lista do parceiro), IV.9 Desligamento nunca automatico (aprovacao do Diretor), IV.2 Minimo de 3 opcoes por categoria na pagina de RFP, IV.10 Protecao da indicacao por 180 dias, Fluxos principais (registrar contato, reuniao semanal, RFP, indicar, subir de nivel), LEIA-ME.md (pacote de especificacao 2.0), Contrato de Parceria Comercial versao 2 (clausula 10.4) (+2 more)

### Community 64 - "Categorias de parceiros"
Cohesion: 0.18
Nodes (12): Categoria Consultoria de gestao (fronteira com a Wise), Categoria CRM e forca de vendas, Categoria Design e tecnologia digital (exclui marketing da Triade), Categoria ERP, 22 categorias comerciais com campos especificos, Perfis e categorias institucionais, Marcacao [RFP] de campos, Perfil comum a todos os parceiros comerciais (+4 more)

### Community 65 - "Entrar.tsx"
Cohesion: 0.23
Nodes (17): CampoSenha(), CamposNovaSenha(), FormTrocarSenha(), salvar(), TrocarSenha(), supabase, mensagemErroAcesso(), MINIMO_SENHA_PESSOAL (+9 more)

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
Cohesion: 0.15
Nodes (22): CapaEmpresa(), ParceiroComunidade, useComunidadeParceiros(), useMapaCategorias(), Fato(), PaginaEmpresa(), Secao(), SeloNivelComunidade() (+14 more)

### Community 71 - "Deploy e dados de demonstração"
Cohesion: 0.22
Nodes (13): Dados de demonstracao so por seed_demo.sql (excecao: contas Ver como), Deploy provisorio e historico de publicacoes, Beneficios por nivel (migracao 40, fim da hierarquia de pacotes), Contas de demonstracao do Ver como (marca demonstracao, migracao 39), Proposta comercial: comissao da Wise por tipo de venda (pontual 6%, continuo 40%), Infraestrutura: Supabase (banco, auth, functions) e Netlify (site estatico), Comissao de 40% da primeira mensalidade, sem repasse minimo, Arquitetura de informacao do portal (+5 more)

### Community 72 - "public.categorias"
Cohesion: 0.10
Nodes (28): campos_categoria_chave, public.campos_categoria, public.categorias, public.parceiro_campos, public.parceiro_categorias, public.revisar_proposta_ficha(), public.rfp_candidatos(), public.valor_campo() (+20 more)

### Community 73 - "Configuração do TypeScript (node)"
Cohesion: 0.15
Nodes (12): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleDetection, moduleResolution, noEmit (+4 more)

### Community 74 - "Regras de interface do CLAUDE.md"
Cohesion: 0.23
Nodes (12): CLAUDE.md (instrucoes do projeto), Kit de componentes e vitrine (src/components/kit, /app/vitrine), PageHeader com pergunta e cinco estados de dados, Regra: nunca usar travessao nem meia-risca, Skills wise-design-system e wise-dashboards (marca, paineis), Cinco camadas de tela (heroi, apoio, explicacao, acao, detalhe), Funcoes SQL para series e resumos por tela (indicador_serie, minhas_pendencias), Trecho de CLAUDE.md sobre interface (versao inicial) (+4 more)

### Community 75 - "Níveis e ICP (instruções)"
Cohesion: 0.27
Nodes (11): ICP da Wise Makers (instrucoes), Niveis Elite Premium Select (instrucoes), Status de atividade por nivel, Parceiro estrategico, Regua da Parceria Comercial Elite Premium Select, Resgate escalonado, Status de atividade, ICP da Wise Makers (+3 more)

### Community 76 - "programa/VerComo.tsx"
Cohesion: 0.27
Nodes (9): useLinkExemplo(), abrirComo(), Conta, Grupo, GRUPOS, PaginasPublicas(), tipoDe(), TIPOS (+1 more)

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

### Community 85 - "urlImagemEmpresa"
Cohesion: 0.36
Nodes (6): carregar(), gerarFotoPadrao(), iniciaisDe(), MARCA, retangulo(), urlImagemEmpresa()

### Community 86 - "termos-servico-2026-12-07.md"
Cohesion: 0.11
Nodes (18): 10. Natureza das entregas, 11. Exclusividade e metas, 12. Dados e conversas, 13. Marca e página na Comunidade, 14. Confidencialidade e não aliciamento, 15. Mudanças nestes termos, 16. Vigência e encerramento, 17. Lei e foro (+10 more)

### Community 87 - "Scripts do package.json"
Cohesion: 0.22
Nodes (9): scripts, build, build:dev, dev, lint, preview, test, test:db (+1 more)

### Community 88 - "tailwindcss"
Cohesion: 0.29
Nodes (6): tailwindcss-animate@^1.0.7, tailwindcss@^3.4.19, @tailwindcss/typography@^0.5.20, tailwindcss, tailwindcss-animate, @tailwindcss/typography

### Community 89 - "Campanhas.tsx"
Cohesion: 0.29
Nodes (12): Anuncio, BotaoCopiar(), Campanhas(), CartaoPagina(), fracao(), num(), Numero(), Origem (+4 more)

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

### Community 95 - "ParceiroBusca.tsx"
Cohesion: 0.16
Nodes (28): BotaoSecao(), casaBusca(), emGrupos(), ListaLateral(), NavegacaoSecoes(), normalizarBusca(), ordenarSecoes(), Secao (+20 more)

### Community 96 - "20261128000041_paginas_campanhas.sql"
Cohesion: 0.57
Nodes (7): public.atualizar_visita(), public.entrar_fila_pagina(), public.metricas_campanhas(), public.metricas_paginas(), public.paginas_publicas, public.registrar_visita(), public.visitas_pagina

### Community 97 - "mensagens/dados.ts"
Cohesion: 0.10
Nodes (28): Compositor(), formatoGravacao(), prepararAudio(), useGravador(), ContatoConvite, ConversaDaEmpresa, Encontrada, Envio (+20 more)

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

### Community 107 - "PaginaRfp.tsx"
Cohesion: 0.15
Nodes (16): Bloco(), BlocoConsultor(), CartaoParceiro(), ConteudoPaginaRfp(), AVISO_PADRAO, BlocoPublico, CAMPOS_FICHA, Candidato (+8 more)

### Community 108 - "20261204000052_whatsapp_grupos_wise_partners.sql"
Cohesion: 0.50
Nodes (3): public._parceiro_do_grupo(), public.trg_whatsapp_grupo_auto(), t_whatsapp_grupo_auto

### Community 109 - "contrato.ts"
Cohesion: 0.14
Nodes (15): Bloco, Campo, CAMPOS_QUADRO, cx(), DadosQuadro, dataBr(), decodificar(), marcadores() (+7 more)

### Community 110 - "oggOpus.ts"
Cohesion: 0.26
Nodes (11): RFC-6716, amostrasOpus(), cabecalhoOpus(), CONTEINERES, crcOgg(), ID, lerVint(), lerWebm() (+3 more)

### Community 112 - "Bolha.tsx"
Cohesion: 0.20
Nodes (20): ehOgg(), EXT, linkBaixar(), metade(), nomeArquivo(), oggParaWav(), tocaOgg(), wav() (+12 more)

### Community 113 - "AbaLinhaTempo.tsx"
Cohesion: 0.11
Nodes (31): abrirArquivo(), nomePerfil(), AbaDocumentos(), alternarVisivel(), ehPdf(), ESTADOS_PASSO, ItemLinha(), ItemPonto() (+23 more)

### Community 114 - "ExtrairDossieDialog.tsx"
Cohesion: 0.12
Nodes (25): aceitarAgora(), baixar(), normalizar(), preenchido(), converterValor(), gruposDoParceiro(), CAMPOS_EMPRESA, Documento (+17 more)

### Community 115 - "Leitor.tsx"
Cohesion: 0.37
Nodes (12): ancora(), ComMarcadores(), ehTitulo(), inicioDoCorpo(), LeitorContrato(), limpar(), nomeClausula(), Paragrafo() (+4 more)

### Community 130 - "Robô do WhatsApp do Portal Wise Partners"
Cohesion: 0.33
Nodes (5): Atualizar o robô, Desligar ou trocar de número, Instalar (uma vez), No dia a dia, Robô do WhatsApp do Portal Wise Partners

### Community 131 - "public.perfis"
Cohesion: 0.06
Nodes (41): public.feriados, public.is_admin(), public.is_consultor(), public.is_dia_util(), public.is_diretor(), public.is_financeiro(), public.is_interno(), public.is_interno_leitura() (+33 more)

### Community 132 - "20261120000029_paginas_editaveis.sql"
Cohesion: 0.83
Nodes (3): public.cases_resultado, public.resumo_cases(), t_upd

### Community 133 - "pdf.ts"
Cohesion: 0.25
Nodes (7): A4, CINZA, ESCURO, LINHA, MENTA, OpcoesPdf, TEXTO

### Community 134 - "CabecalhoFicha.tsx"
Cohesion: 0.16
Nodes (23): SeloNivel(), SeloStatus(), salvar(), etapaPerda(), isAssinado(), nomeArquivoSeguro(), passoAtivo(), CabecalhoFicha() (+15 more)

### Community 135 - "parceiros/dados.ts"
Cohesion: 0.24
Nodes (17): CFG, lista(), Nivel, TipoAtividade, useCarteira(), useCategorias(), useEtapas(), useNiveis() (+9 more)

### Community 136 - "RegistroContatoDialog"
Cohesion: 0.16
Nodes (17): ACEITOS_IA, ehDocx(), ehTexto(), ImportarArquivo(), LeituraContato, lerContatoComIA(), Lista(), RespostaLeitura (+9 more)

### Community 138 - "client.ts"
Cohesion: 0.15
Nodes (9): @supabase/supabase-js, FaixaVerComo(), AuthCtx, AuthProvider(), Ctx, Perfil, MODO_VER_COMO, SUPABASE_PUBLISHABLE_KEY (+1 more)

### Community 139 - "sugerir-tarefas/index.ts"
Cohesion: 0.25
Nodes (6): Contexto, ESQUEMA, Resposta, semTraco(), sugerir(), TEM_RESERVA

### Community 140 - "supabase.ts"
Cohesion: 0.35
Nodes (9): PAPEIS, SEM_INDEXACAO, cors, erro(), json(), admin(), doUsuario(), Perfil (+1 more)

### Community 141 - "public.tarefas"
Cohesion: 0.05
Nodes (59): public.sincronizar_tarefas(), public.tarefa_comentarios, public.tarefas, public.tarefas_sync, public.trg_tarefa(), t_tarefa, tarefas_regra_aberta, contratos_aceites_parceiro (+51 more)

### Community 142 - "navegacao.ts"
Cohesion: 0.16
Nodes (16): BarraAbas(), MenuSecoes(), Secao, Aba, AbaParceiro, casaAba(), FINANCEIRO, GESTAO (+8 more)

### Community 143 - "FilaParceiros.tsx"
Cohesion: 0.09
Nodes (25): Cadastro, INTERESSE, Modo, NA_FILA, Perfil, SITUACAO, CumpreNivel, salvar() (+17 more)

### Community 150 - "FichaParceiro.tsx"
Cohesion: 0.21
Nodes (16): AbaContrato(), leInterno(), useParceiro(), useFluxosDesligamento(), AbaLinhaTempo(), DadosInternos(), salvar(), ResumoAtividades() (+8 more)

### Community 152 - "react-router-dom"
Cohesion: 0.25
Nodes (8): react-router-dom, Logo(), carregarTexto(), NaoEncontrada(), carregar(), TextoLegalParceiros(), SemAcesso(), VerComo()

### Community 153 - "Conexao.tsx"
Cohesion: 0.26
Nodes (11): CodigoQr(), ConexaoDialog(), Estado(), Robo, SeloRobo(), useConexaoRobo(), recente(), situacaoRobo() (+3 more)

### Community 154 - "ParceiroLayout.tsx"
Cohesion: 0.32
Nodes (12): useAcessoHub(), usePedidosAbertos(), AvisoSenhaProvisoria(), filtrarSecoes(), AbasDaSecao(), Contador(), Navegacao(), ParceiroLayout() (+4 more)

### Community 155 - "Selos.tsx"
Cohesion: 0.18
Nodes (9): CORES_NIVEL, Tom, TOM_ESTADO, TOM_STATUS, TONS, Leitura, useMeusComunicados(), Comunicados() (+1 more)

### Community 156 - "Conversas.tsx"
Cohesion: 0.36
Nodes (11): ConversaPendente, haQuanto(), Conversas(), participantesDe(), Pendente, Pendentes(), ReadAi(), Solicitacoes() (+3 more)

### Community 157 - "indicacoes/dados.ts"
Cohesion: 0.18
Nodes (10): CriterioIcp, DIAS_PARADA, EmpresaGrupo, PerfilResumo, PrazoSla, prazosSla(), SELECT_INDICACAO, Sla (+2 more)

### Community 158 - "FichaCliente.tsx"
Cohesion: 0.33
Nodes (11): linhas(), partes(), useFicha(), useSalvarFicha(), Bloco(), EditarFicha(), gravar(), FichaCliente() (+3 more)

### Community 159 - "contrato.test.ts"
Cohesion: 0.20
Nodes (8): camposVisiveis(), docxParaPdf(), gerarMinuta(), validarQuadro(), buscar(), comercial, fontes, institucional

### Community 161 - "eslint.config.js"
Cohesion: 0.18
Nodes (10): @eslint/js@^9.39.5, eslint-plugin-react-hooks@^5.2.0, eslint-plugin-react-refresh@^0.5.7, globals@^17.13.0, typescript-eslint@^8.72.0, @eslint/js, eslint-plugin-react-hooks, eslint-plugin-react-refresh (+2 more)

### Community 163 - "package.json"
Cohesion: 0.09
Nodes (22): clsx@^2.1.1, cmdk@^1.1.1, date-fns@^4.4.0, pizzip@^3.3.0, @radix-ui/react-dialog@^1.3.1, @radix-ui/react-scroll-area@^1.4.0, react-dom@^18.3.1, read-excel-file@^5.8.8 (+14 more)

### Community 164 - "capturarOrigem"
Cohesion: 0.53
Nodes (5): CABECALHOS, capturarOrigem(), rpc(), sessao(), useMedicaoPagina()

## Ambiguous Edges - Review These
- `Fluxo de desligamento (inatividade e inadequacao)` → `Protecao da indicacao por 180 dias`  [AMBIGUOUS]
  specs/002-evolucao-metodo-octo/spec.md · relation: conceptually_related_to

## Knowledge Gaps
- **60 isolated node(s):** `RFC-6716`, `DATABASE_URL`, `@playwright/mcp`, `@upstash/context7-mcp`, `Fluxo do parceiro no cruzamento (aceite, extrairDaPlanilha, Edge Function)` (+55 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 905 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **38 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Button` connect `Button` to `react`, `FormularioCadastro.tsx`, `Carregando`, `Comissoes.tsx`, `useAuth`, `AbaFichaApresentacao.tsx`, `RegistroContatoDialog`, `DadosEmpresa.tsx`, `client.ts`, `CabecalhoFicha.tsx`, `parceiros/dados.ts`, `Tarefas.tsx`, `ListaCertificados.tsx`, `FilaParceiros.tsx`, `Cabecalho`, `AppLayout.tsx`, `tema.ts`, `funil.ts`, `FichaParceiro.tsx`, `AbaOnboarding.tsx`, `Detalhe.tsx`, `Conexao.tsx`, `ParceiroLayout.tsx`, `oportunidades/dados.ts`, `LandingParceiros.tsx`, `Conversas.tsx`, `FichaCliente.tsx`, `Mensagens.tsx`, `PorEmpresa.tsx`, `react-router-dom`, `toastErro`, `sheet.tsx`, `rotulos.ts`, `Blocos da landing e vídeo`, `ContratoPadrao.tsx`, `Pilula`, `Oportunidade.tsx`, `cn`, `Autodiagnóstico`, `LandingCliente.tsx`, `Entrar.tsx`, `Catalogo.tsx`, `programa/VerComo.tsx`, `urlImagemEmpresa`, `Campanhas.tsx`, `ParceiroBusca.tsx`, `mensagens/dados.ts`, `PaginaRfp.tsx`, `AbaLinhaTempo.tsx`, `ExtrairDossieDialog.tsx`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Are the 68 inferred relationships involving `toastErro()` (e.g. with `CicloCard()` and `EventoFinalDialog()`) actually correct?**
  _`toastErro()` has 68 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-6716`, `DATABASE_URL`, `@playwright/mcp` to the rest of the system?**
  _60 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `react` be split into smaller, more focused modules?**
  _Cohesion score 0.08443526170798898 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `react`, `FormularioCadastro.tsx`, `Resultados.tsx`, `Carregando`, `Comissoes.tsx`, `CabecalhoFicha.tsx`, `useAuth`, `AbaFichaApresentacao.tsx`, `DadosEmpresa.tsx`, `Tarefas.tsx`, `Button`, `navegacao.ts`, `AppLayout.tsx`, `Cabecalho`, `FilaParceiros.tsx`, `tema.ts`, `funil.ts`, `ListaCertificados.tsx`, `AbaOnboarding.tsx`, `react-router-dom`, `Detalhe.tsx`, `ParceiroLayout.tsx`, `Selos.tsx`, `Conexao.tsx`, `oportunidades/dados.ts`, `FichaCliente.tsx`, `Conversas.tsx`, `PorEmpresa.tsx`, `Mensagens.tsx`, `toastErro`, `gestao/formato.ts`, `LandingParceiros.tsx`, `sheet.tsx`, `rotulos.ts`, `ContratoPadrao.tsx`, `Pilula`, `Oportunidade.tsx`, `LandingCliente.tsx`, `Catalogo.tsx`, `programa/VerComo.tsx`, `Campanhas.tsx`, `ParceiroBusca.tsx`, `Bolha.tsx`, `AbaLinhaTempo.tsx`, `Leitor.tsx`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **Should `public.leituras_ia` be split into smaller, more focused modules?**
  _Cohesion score 0.11594202898550725 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Fluxo de desligamento (inatividade e inadequacao)` and `Protecao da indicacao por 180 dias`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._