# Graph Report - wise-partners  (2026-12-19)

## Corpus Check
- 576 files · ~771,910 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 12 file(s) not represented in the graph (top: (none) 4, .bat 3, .command 2)

## Summary
- 5312 nodes · 21552 edges · 180 communities (147 shown, 33 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 412 edges (avg confidence: 0.85)
- Token cost: 751,460 input · 0 output

## Graph Freshness
- Built from commit: `f1f1e8ed`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ErroCarga
- rotulos.ts
- FormularioCadastro.tsx
- RegistroContatoDialog.tsx
- toastErro
- Detalhe.tsx
- useAuth
- empresa/dados.ts
- react
- cn
- public.parceiros
- Testes e ajuda
- Button
- Rotas do App
- Pedido.tsx
- Pedido.tsx
- LandingCliente.tsx
- public.indicacoes
- tema.ts
- cliente-parceiro/index.ts
- parceiro/Trilha.tsx
- public.campos_categoria
- data
- public.whatsapp_grupos
- diagnostico360.ts
- package.json
- Campos.tsx
- public
- landing/Parceiros.tsx
- Diagnóstico de UX por tela
- Mensagens.tsx
- Campos do editor de páginas
- jornada/dados.ts
- Ferramentas de desenvolvimento
- AvisoSenhaProvisoria.tsx
- gestao/formato.ts
- hub/formulario.ts
- index.mjs
- Componentes.tsx
- formacao/dados.ts
- Briefing técnico da v1
- gerar-plano/index.ts
- Playbook do programa
- 20261211000068_hub_integrado.sql
- relatorio-semanal/index.ts
- FormularioEmpresa.tsx
- @tanstack/react-query
- Pecas.tsx
- termos-servico-2026-12-13.md
- sugerir-tarefas/index.ts
- Plano.tsx
- whatsapp-robo/index.ts
- Configuração do TypeScript (app)
- Resultados.tsx
- public.pedidos_rfp
- 20261126000039_contas_demonstracao.sql
- leitura.ts
- Configuração do shadcn
- Scripts Python
- Selos.tsx
- Comissoes.tsx
- Instruções do projeto e contratos
- BlocoMetas.tsx
- Constituição e princípios
- Categorias de parceiros
- 2. Situação de cada item
- cruzamento.ts
- IA e categorias na RFP
- Spec da v1 e referências
- ai-gateway/index.ts
- Catalogo.tsx
- Deploy e dados de demonstração
- Empresas.tsx
- Configuração do TypeScript (node)
- Regras de interface do CLAUDE.md
- Níveis e ICP (instruções)
- AbaConteudos.tsx
- Configuração do TypeScript (base)
- Sistema de design e tokens
- Tarefas da v1 e alertas
- Nível, ranking e regras (RPC)
- Princípios de acesso e login
- Landings e textos legais
- Diagnóstico de UX e divergências
- Convenções da v2
- pdf.ts
- termos-servico-2026-12-07.md
- Scripts do package.json
- urlImagemEmpresa
- contrato.ts
- Dados.tsx
- Indicação protegida (RPC)
- Resultado do canal e custos (RPC)
- Checklists e briefing da v2
- Servidores MCP
- hub/Inicio.tsx
- chart.tsx
- Pilula
- cliente-parceiro/index.ts
- API do banco e migrações v2
- Cruzamento e banco local
- Nível híbrido e coleta de parcerias
- Metas e ICP
- public.resultados_interacao
- Parceria institucional (playbook)
- Desligamento e rotinas
- Painel, fases e carteira por pessoa
- ok
- 20261204000052_whatsapp_grupos_wise_partners.sql
- tailwindcss
- oggOpus.ts
- Script de testes do banco
- Bolha.tsx
- certificado.ts
- AutoavaliacaoTela.tsx
- 3. Módulos
- Documentos internos
- Robô do WhatsApp do Portal Wise Partners
- vite
- gerar-plano/regras.ts
- marca.ts
- AbaDiagnostico.tsx
- 20261024000010_custos_esforco.sql
- Wise Hub: inventário para trazer ao portal
- 20261024000012_onboarding_capacitacao.sql
- api.ts
- public.categorias
- public.perfis
- FormularioEmpresa
- ParceiroBusca.tsx
- ajustes_20261206b.sql
- ajustes_20261206.sql
- niveis_etapas_20261206.sql
- oportunidades/dados.ts
- DocumentoPdf
- ClienteParceiro.tsx
- EditorPlano.tsx
- Leitor.tsx
- navegacao.ts
- Formulario.tsx
- Campanhas.tsx
- 20261024000016_cruzamento.sql
- 20261128000041_paginas_campanhas.sql
- public.trg_reuniao_diagnostico
- AppLayout.tsx
- AuthCtx
- 20261024000013_indicacoes_v2.sql
- ParceiroLayout.tsx
- seed_demo.sql
- catalogo/dados.ts
- Formulário do cliente do parceiro: registro de mudanças (18/12/2026)
- 20261024000011_recrutamento_nivel_entrada.sql
- ContratoPadrao
- Certificado.tsx
- 20261120000029_paginas_editaveis.sql

## God Nodes (most connected - your core abstractions)
1. `cn()` - 481 edges
2. `Button` - 426 edges
3. `public.parceiros` - 300 edges
4. `toastErro()` - 286 edges
5. `useAuth()` - 219 edges
6. `react` - 211 edges
7. `lucide-react` - 200 edges
8. `Input` - 193 edges
9. `ErroCarga()` - 179 edges
10. `public.perfis` - 179 edges

## Surprising Connections (you probably didn't know these)
- `Trecho de CLAUDE.md sobre interface (versao inicial)` --semantically_similar_to--> `CLAUDE.md (instrucoes do projeto)`  [INFERRED] [semantically similar]
  docs/ux/CLAUDE_md_trecho.md → CLAUDE.md
- `Cores dos niveis Elite, Premium, Select (so em selos)` --references--> `Constituicao do Portal Wise Partners`  [INFERRED]
  DESIGN.md → .specify/memory/constitution.md
- `Rascunho de contexto do produto para o init do Impeccable` --semantically_similar_to--> `Cinco principios do produto (pergunta por tela, numero com contexto, registrar rapido)`  [INFERRED] [semantically similar]
  docs/ux/PRODUCT_rascunho.md → PRODUCT.md
- `enviar()` --indirect_call--> `icp()`  [INFERRED]
  src/pages/publico/IndicacaoLink.tsx → supabase/functions/_shared/paginas.ts
- `enviar()` --indirect_call--> `respostas()`  [INFERRED]
  src/pages/parceiro/Trilha.tsx → tests/db/landing_clientes.test.ts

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

## Communities (180 total, 33 thin omitted)

### Community 0 - "ErroCarga"
Cohesion: 0.04
Nodes (110): react-router-dom, Ciclo, CicloCard(), ItemFila, PropostasBaseAtiva(), usePropostasBaseAtiva(), useTrilhas(), ProgressoTrilha() (+102 more)

### Community 1 - "rotulos.ts"
Cohesion: 0.05
Nodes (53): Comunicado, Leitura, Recorte, recorteVazio(), resumoRecorte(), TIPOS_COMUNICADO, Etapa, ParceiroLista (+45 more)

### Community 2 - "FormularioCadastro.tsx"
Cohesion: 0.07
Nodes (34): LINHAS_ACESSO, Marca(), PERFIS_ACESSO, QuadroAcessos(), avancar(), enviar(), focarErro(), irPara() (+26 more)

### Community 3 - "RegistroContatoDialog.tsx"
Cohesion: 0.11
Nodes (33): ACEITOS_IA, ehDocx(), ehTexto(), ImportarArquivo(), LeituraContato, lerContatoComIA(), Lista(), RespostaLeitura (+25 more)

### Community 4 - "toastErro"
Cohesion: 0.04
Nodes (131): useApagarOferta(), CampoDef, CampoValor(), AbaContrato(), salvar(), useCriarTarefa(), abrirArquivo(), calcularNivelSugerido() (+123 more)

### Community 5 - "Detalhe.tsx"
Cohesion: 0.07
Nodes (64): CapaEmpresa(), Opcao(), aberta(), Comentario, diasAte(), faixaPrazo(), FAIXAS_PRAZO, GRUPOS_REGRA (+56 more)

### Community 6 - "useAuth"
Cohesion: 0.07
Nodes (32): SeloNivel(), CAMPOS_META_CONTRAPARTIDA, MetaDaContrapartida, Contrapartida, MeuParceiro, MeuRfp, useMeuParceiro(), useMeusRfps() (+24 more)

### Community 7 - "empresa/dados.ts"
Cohesion: 0.07
Nodes (47): Avaliacao, DadosEmpresaZ, diaMes(), diasAte(), donoDe(), mesAtual(), MESES, MudancaTarefa (+39 more)

### Community 8 - "react"
Cohesion: 0.06
Nodes (94): lucide-react, react, sonner, Encontro, EncontroLinha(), MOTIVOS_NAO_REALIZADO, Situacao, situacaoDe() (+86 more)

### Community 9 - "cn"
Cohesion: 0.05
Nodes (63): class-variance-authority, CampoProdutos(), Seletor(), embedVideo(), Reprodutor(), AbaCliente(), AcessoPortal(), Contagem() (+55 more)

### Community 10 - "public.parceiros"
Cohesion: 0.02
Nodes (150): public.catalogo_contrapartidas, public.criterios_icp, public.niveis, public.pacotes, ciclo_ativo_por_parceiro, parceiro_uma_principal, parceiros_cnpj_unico, public.base_ativa_encontros (+142 more)

### Community 11 - "Testes e ajuda"
Cohesion: 0.06
Nodes (60): vitest, copiar(), P, pool, prepararDados(), Q, transacao(), U (+52 more)

### Community 12 - "Button"
Cohesion: 0.07
Nodes (115): EventoFinalDialog(), FilaItem(), AdicionarBaseAtiva(), Proposta, PublicarDialog(), ModuloDialog(), nomeDoCaminho(), PerguntaDialog() (+107 more)

### Community 13 - "Rotas do App"
Cohesion: 0.04
Nodes (76): App(), BaseAtiva, Campanhas, Capacitacao, Certificado, ClientesGrupo, Comissoes, Comunicados (+68 more)

### Community 14 - "Pedido.tsx"
Cohesion: 0.07
Nodes (49): AJUDA_ETAPA_RFP, Andamento, ContatoCliente, DadosParticipante, EmpresaOpcao, EtapaRfp, ETAPAS_RFP, HistoricoRfp (+41 more)

### Community 15 - "Pedido.tsx"
Cohesion: 0.09
Nodes (63): enviar(), useGruposDasEmpresas(), diasNaEtapaRfp(), ETAPAS_RFP_ABERTAS, nomeCliente(), ordenarParticipantes(), ParticipanteRfp, PedidoRfp (+55 more)

### Community 16 - "LandingCliente.tsx"
Cohesion: 0.09
Nodes (34): Logo(), CampoCliente(), FormRetomar(), TelaConsultor(), TelaRetomada(), CartoesQuem(), LogoParceiro(), useCabecalhoRecolhe() (+26 more)

### Community 17 - "public.indicacoes"
Cohesion: 0.07
Nodes (92): public.empresas_grupo, public.etapas_funil, public.tipos_atividade, public.atividades, public.comprovacoes, public.contrapartidas, public.propostas_ficha, public.proximos_passos (+84 more)

### Community 18 - "tema.ts"
Cohesion: 0.21
Nodes (14): OPCOES, SeletorAparencia(), Toaster(), ToasterProps, aplicarTema(), areaComTema(), definirPreferencia(), lerPreferencia() (+6 more)

### Community 19 - "cliente-parceiro/index.ts"
Cohesion: 0.14
Nodes (24): enviar(), lista(), SEM_CACHE, texto(), eventoMeta(), SEM_CACHE, sha256(), texto() (+16 more)

### Community 20 - "parceiro/Trilha.tsx"
Cohesion: 0.11
Nodes (35): baixarCertificadoPdf(), Certificado, HORAS_NOVA_TENTATIVA, liberaNovaTentativaEm(), Modulo, Pergunta, Progresso, Tentativa (+27 more)

### Community 21 - "public.campos_categoria"
Cohesion: 0.20
Nodes (10): campos_categoria_chave, public.campos_categoria, public.parceiro_campos, public.revisar_proposta_ficha(), public.trg_parceiro_campos_hist(), public.rfp_candidatos(), public.valor_campo(), public.revisar_proposta_ficha() (+2 more)

### Community 22 - "data"
Cohesion: 0.06
Nodes (88): ComissaoItem(), Dado(), valorCampoTexto(), SeloEstado(), SeloStatus(), avisosAcompanhamento(), MAX_MENSAGENS, MIN_MENSAGENS (+80 more)

### Community 23 - "public.whatsapp_grupos"
Cohesion: 0.04
Nodes (83): public.confirmar_atualizacao_indicacao(), public.sincronizar_tarefas(), public.tarefa_comentarios, public.tarefas, public.tarefas_sync, public.trg_tarefa(), t_tarefa, tarefas_regra_aberta (+75 more)

### Community 24 - "diagnostico360.ts"
Cohesion: 0.13
Nodes (37): resumo(), AcaoBase, ACOES, Alerta, alertasCoerencia(), brl(), campoPorId(), concentracaoTime() (+29 more)

### Community 25 - "package.json"
Cohesion: 0.04
Nodes (72): dependencies, class-variance-authority@^0.7.1, clsx@^2.1.1, cmdk@^1.1.1, date-fns@^4.4.0, @dnd-kit/core@6.3.1, docxtemplater@^3.71.1, lucide-react@^1.61.0 (+64 more)

### Community 26 - "Campos.tsx"
Cohesion: 0.10
Nodes (34): agora(), BotaoDitado(), alternar(), CampoMeses(), CampoMultipla(), CampoNumero(), CampoOrdem(), CampoQuestionario() (+26 more)

### Community 27 - "public"
Cohesion: 0.04
Nodes (105): public.chamar_rotina(), public.config_num(), public._registrar_indicacao_core(), public.registrar_atividade_auto(), public.relatorio_semanal_v2(), public.cadastrar_cliente_parceiro(), public.cadastros_cliente, public.clientes_do_link() (+97 more)

### Community 28 - "landing/Parceiros.tsx"
Cohesion: 0.08
Nodes (47): AREAS_COM_FOTO, Aurora(), AvisoConsentimento(), Beneficios(), Bloco(), BotaoPausa(), CabecalhoSecao(), CarrosselEmpresas() (+39 more)

### Community 29 - "Diagnóstico de UX por tela"
Cohesion: 0.06
Nodes (14): A1 Avaliacao de design: Painel, Parceiros e Ficha do parceiro, Botao flutuante Registrar contato cobre conteudo no celular, Cinco camadas de painel (skill wise-dashboards), Metodo: heuristicas de Nielsen, carga cognitiva e personas (Impeccable critique A), A2 Avaliacao A: Indicacoes, Comissoes, Base Ativa, Atividades e Configuracoes, Problemas comuns C1 a C8 (kit nao usado, estados genericos, rotulos, color-scheme, botao flutuante, URL, calculo no componente), A3 Portal do parceiro (Inicio, Indicacoes) e pagina publica de RFP, Persona: dono da empresa parceira no celular (Casey, Jordan, Sam, Riley) (+6 more)

### Community 30 - "Mensagens.tsx"
Cohesion: 0.04
Nodes (114): BotaoGrupo(), ConteudoGrupoDoLead(), CriarGrupoLead(), GrupoAtalho, LeadDoGrupo, LigarConversa(), numeroBR(), useAposLigar() (+106 more)

### Community 31 - "Campos do editor de páginas"
Cohesion: 0.07
Nodes (37): FAIXAS_FATURAMENTO, Bloco, BlocoCliente, BlocoParceiros, BlocoPronto, BLOCOS_CLIENTE, BLOCOS_PARCEIROS, CampoLista (+29 more)

### Community 32 - "jornada/dados.ts"
Cohesion: 0.14
Nodes (28): AcessoClienteLead, agrupar(), ArquivoPedido, BUCKET_DADOS, DadoPedido, LIMITE_ARQUIVO, linkArquivo(), NovoItem (+20 more)

### Community 33 - "Ferramentas de desenvolvimento"
Cohesion: 0.06
Nodes (36): devDependencies, autoprefixer@^10.6.1, eslint@^9.39.5, @eslint/js@^9.39.5, eslint-plugin-react-hooks@^5.2.0, eslint-plugin-react-refresh@^0.5.7, globals@^17.13.0, jsdom@^29.1.1 (+28 more)

### Community 34 - "AvisoSenhaProvisoria.tsx"
Cohesion: 0.24
Nodes (16): JanelaNovaSenha(), salvar(), CampoSenha(), CamposNovaSenha(), FormTrocarSenha(), salvar(), definirManterConectado(), mensagemErroAcesso() (+8 more)

### Community 35 - "gestao/formato.ts"
Cohesion: 0.13
Nodes (27): CHAVES_LISTA, COLUNAS_CSV, dias(), exportarPlanilhaCsv(), horas(), LinhaPlanilha, meses(), NUM (+19 more)

### Community 36 - "hub/formulario.ts"
Cohesion: 0.15
Nodes (15): Bloco, Campo, Check, Formulario, Passo, PASSOS, PilarScore, positivo() (+7 more)

### Community 37 - "index.mjs"
Cohesion: 0.05
Nodes (70): baixar(), conteudoDaMidia(), dadosArquivo(), ehGrupo(), ehParticular(), executar(), jidDaConversa(), jidDoNumero() (+62 more)

### Community 38 - "Componentes.tsx"
Cohesion: 0.07
Nodes (54): AvatarEmpresa(), CartaoEmpresa(), CartaoOferta(), Condicao(), EmpresaCatalogo, FichaEmpresa(), FiltroCategorias(), local() (+46 more)

### Community 39 - "formacao/dados.ts"
Cohesion: 0.10
Nodes (55): AulasImersao(), BUCKET_FORMACAO, caminhoNoBucket(), CertificadoFormacao, Conteudo, ehSemPermissao(), Etapa, Fase (+47 more)

### Community 40 - "Briefing técnico da v1"
Cohesion: 0.13
Nodes (17): Automacoes e agendamentos pg_cron, Modelos de e-mail editaveis, Matriz de permissoes aplicada por RLS, Modelo de dados ponto de partida, Pagina publica /r/:token, Dados iniciais (seed), Pilha Vite React TypeScript Supabase, Testes obrigatorios RLS e regras (+9 more)

### Community 41 - "gerar-plano/index.ts"
Cohesion: 0.16
Nodes (31): CadastroV2, catalogo(), chamar(), Cliente, Conf, conferir(), dataBr(), emSegundoPlano() (+23 more)

### Community 42 - "Playbook do programa"
Cohesion: 0.13
Nodes (23): Capacidade 12 horas por mes, Dois pilares prateleira RFP e Base Ativa, Pacotes C B A (instrucoes), Atribuicao de lead primeiro contato registrado, Base Ativa 12 semanas 6 encontros, Capacidade e agenda de terca, Carteira atual e classificacao preliminar, Certificados e materiais (+15 more)

### Community 43 - "20261211000068_hub_integrado.sql"
Cohesion: 0.08
Nodes (37): parceiros_origem, public.acesso_comunidade(), public.acompanhamentos, public.avaliacoes_empresa, public.calculos_empresa, public.diagnosticos_lead, public.diagnosticos_rapidos, public.empresas_area_cliente() (+29 more)

### Community 44 - "relatorio-semanal/index.ts"
Cohesion: 0.21
Nodes (17): TABELAS, PAPEIS, BENEF, GRUPOS, enviarEmail(), layoutEmail(), listaHtml(), modeloEmail() (+9 more)

### Community 45 - "FormularioEmpresa.tsx"
Cohesion: 0.19
Nodes (28): agrupar(), Previa(), Alertas(), configRadar, Grade5x5(), MiniRetrato(), RadarRetrato(), Moldura() (+20 more)

### Community 46 - "@tanstack/react-query"
Cohesion: 0.09
Nodes (32): @tanstack/react-query, abrirArquivoTrilha(), BUCKET_TRILHAS, Certificado, lista(), Modulo, Pergunta, Progresso (+24 more)

### Community 47 - "Pecas.tsx"
Cohesion: 0.05
Nodes (52): ApiYT, CAPA_VIDEO, CAPAS_YOUTUBE, carregarApiYT(), CartaoDepoimento(), CASOS, CLIENTES, Depoimento (+44 more)

### Community 48 - "termos-servico-2026-12-13.md"
Cohesion: 0.11
Nodes (18): 10. Natureza das entregas, 11. Exclusividade e metas, 12. Dados e conversas, 13. Marca e página na Comunidade, 14. Confidencialidade e não aliciamento, 15. Mudanças nestes termos, 16. Vigência e encerramento, 17. Lei e foro (+10 more)

### Community 49 - "sugerir-tarefas/index.ts"
Cohesion: 0.29
Nodes (6): Contexto, ESQUEMA, Resposta, semTraco(), sugerir(), TEM_RESERVA

### Community 50 - "Plano.tsx"
Cohesion: 0.10
Nodes (50): AcoesPlano(), CartaoReavaliacao(), GradePlano(), Hipoteses(), MetaEscadaPlano(), MinhaReavaliacao, NOME_MES, resumoWhatsApp() (+42 more)

### Community 51 - "whatsapp-robo/index.ts"
Cohesion: 0.18
Nodes (9): arquivoDaFoto(), Corpo, EXT, Grupo, limpo(), Membro, Mensagem, Midia (+1 more)

### Community 52 - "Configuração do TypeScript (app)"
Cohesion: 0.09
Nodes (21): compilerOptions, allowImportingTsExtensions, baseUrl, isolatedModules, jsx, lib, module, moduleDetection (+13 more)

### Community 53 - "Resultados.tsx"
Cohesion: 0.13
Nodes (23): moedaCurta(), numeroCurto(), Etapa, Funil(), HEROI, Indicador, Interacao(), intervalo() (+15 more)

### Community 54 - "public.pedidos_rfp"
Cohesion: 0.08
Nodes (40): public.eventos_rfp, public.paginas_rfp, public.pedido_rfp_opcoes, public.pedidos_rfp, t_upd, public.assinados_na_categoria(), public.meus_rfps(), public.pode_gerir_pedido() (+32 more)

### Community 55 - "20261126000039_contas_demonstracao.sql"
Cohesion: 0.07
Nodes (40): public.config(), public.config_int(), public.configuracoes, public.config_int(), public.avaliacoes_maturidade, public.comunicado_leituras, public.comunicados, public.definir_fase() (+32 more)

### Community 56 - "leitura.ts"
Cohesion: 0.09
Nodes (24): PAPEIS, b64(), conferirAssinatura(), hex(), hmac(), processar(), Reuniao, Arquivo (+16 more)

### Community 57 - "Configuração do shadcn"
Cohesion: 0.12
Nodes (16): aliases, components, hooks, lib, ui, utils, rsc, $schema (+8 more)

### Community 58 - "Scripts Python"
Cohesion: 0.15
Nodes (5): q(), slug(), js(), lit(), main()

### Community 59 - "Selos.tsx"
Cohesion: 0.13
Nodes (31): ListaCertificados(), contatoDoPedido(), useMarcarPedido(), usePedidos(), CORES_NIVEL, Tom, TOM_ESTADO, TOM_STATUS (+23 more)

### Community 60 - "Comissoes.tsx"
Cohesion: 0.13
Nodes (19): Comissao, ESTADOS_TODOS, estadosPermitidosFinanceiro(), ROTULO_PARCELA, SELECT_COMISSAO, somar(), Bloco(), COR_TOM (+11 more)

### Community 61 - "Instruções do projeto e contratos"
Cohesion: 0.16
Nodes (12): Geracao de contratos docxtemplater e PDF, Abordagem e mensagens, Comissao 40 por cento primeira mensalidade, Entregas tipicas por parceiro, Identidade visual verde menta, Papel do assistente do programa por parceiro, Funil Wise Partners etapas e campos, Mensagens padrao e regras de abordagem (+4 more)

### Community 62 - "BlocoMetas.tsx"
Cohesion: 0.16
Nodes (20): rotuloTrimestre(), numero(), BarraMeta(), BlocoMetas(), CartaoMeta(), textoValor(), EtapaFunilReverso, fracaoDoTrimestre() (+12 more)

### Community 63 - "Constituição e princípios"
Cohesion: 0.18
Nodes (10): Constituicao do Portal Wise Partners, Cruzamento de carteiras (so CNPJ, sem guardar lista do parceiro), IV.9 Desligamento nunca automatico (aprovacao do Diretor), IV.2 Minimo de 3 opcoes por categoria na pagina de RFP, IV.10 Protecao da indicacao por 180 dias, Fluxos principais (registrar contato, reuniao semanal, RFP, indicar, subir de nivel), LEIA-ME.md (pacote de especificacao 2.0), Contrato de Parceria Comercial versao 2 (clausula 10.4) (+2 more)

### Community 64 - "Categorias de parceiros"
Cohesion: 0.18
Nodes (12): Categoria Consultoria de gestao (fronteira com a Wise), Categoria CRM e forca de vendas, Categoria Design e tecnologia digital (exclui marketing da Triade), Categoria ERP, 22 categorias comerciais com campos especificos, Perfis e categorias institucionais, Marcacao [RFP] de campos, Perfil comum a todos os parceiros comerciais (+4 more)

### Community 65 - "2. Situação de cada item"
Cohesion: 0.07
Nodes (27): 1. O que existe hoje, 2. Situação de cada item, 3. Como as respostas antigas e os links continuam valendo, 4. Onde fica a configuração do questionário, 5. Fases, 6. Conflitos com as regras do projeto, 7. Decisões para a Wise, A. Página e cadastro (+19 more)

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
Cohesion: 0.17
Nodes (18): ParceiroComunidade, useComunidadeParceiros(), useMapaCategorias(), SeloNivelComunidade(), AreaCategoria, AREAS_CATEGORIA, InfoCategoria, infoCategoria() (+10 more)

### Community 71 - "Deploy e dados de demonstração"
Cohesion: 0.22
Nodes (13): Dados de demonstracao so por seed_demo.sql (excecao: contas Ver como), Deploy provisorio e historico de publicacoes, Beneficios por nivel (migracao 40, fim da hierarquia de pacotes), Contas de demonstracao do Ver como (marca demonstracao, migracao 39), Proposta comercial: comissao da Wise por tipo de venda (pontual 6%, continuo 40%), Infraestrutura: Supabase (banco, auth, functions) e Netlify (site estatico), Comissao de 40% da primeira mensalidade, sem repasse minimo, Arquitetura de informacao do portal (+5 more)

### Community 72 - "Empresas.tsx"
Cohesion: 0.26
Nodes (12): useEmpresasArea(), atividadeDe(), Empresas(), Linha(), ORDEM_USO, Origem, ORIGEM_ROTULO, origemDe() (+4 more)

### Community 73 - "Configuração do TypeScript (node)"
Cohesion: 0.15
Nodes (12): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleDetection, moduleResolution, noEmit (+4 more)

### Community 74 - "Regras de interface do CLAUDE.md"
Cohesion: 0.23
Nodes (12): CLAUDE.md (instrucoes do projeto), Kit de componentes e vitrine (src/components/kit, /app/vitrine), PageHeader com pergunta e cinco estados de dados, Regra: nunca usar travessao nem meia-risca, Skills wise-design-system e wise-dashboards (marca, paineis), Cinco camadas de tela (heroi, apoio, explicacao, acao, detalhe), Funcoes SQL para series e resumos por tela (indicador_serie, minhas_pendencias), Trecho de CLAUDE.md sobre interface (versao inicial) (+4 more)

### Community 75 - "Níveis e ICP (instruções)"
Cohesion: 0.27
Nodes (11): ICP da Wise Makers (instrucoes), Niveis Elite Premium Select (instrucoes), Status de atividade por nivel, Parceiro estrategico, Regua da Parceria Comercial Elite Premium Select, Resgate escalonado, Status de atividade, ICP da Wise Makers (+3 more)

### Community 76 - "AbaConteudos.tsx"
Cohesion: 0.15
Nodes (20): Chips(), duracao(), rotuloTipo(), useConteudos(), AbaAutoavaliacoes(), useAutoavaliacoesGestao(), AbaConteudos(), BotaoNovo() (+12 more)

### Community 77 - "Configuração do TypeScript (base)"
Cohesion: 0.15
Nodes (12): compilerOptions, allowJs, baseUrl, noImplicitAny, noUnusedLocals, noUnusedParameters, paths, skipLibCheck (+4 more)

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

### Community 85 - "pdf.ts"
Cohesion: 0.25
Nodes (7): A4, CINZA, ESCURO, LINHA, MENTA, OpcoesPdf, TEXTO

### Community 86 - "termos-servico-2026-12-07.md"
Cohesion: 0.11
Nodes (18): 10. Natureza das entregas, 11. Exclusividade e metas, 12. Dados e conversas, 13. Marca e página na Comunidade, 14. Confidencialidade e não aliciamento, 15. Mudanças nestes termos, 16. Vigência e encerramento, 17. Lei e foro (+10 more)

### Community 87 - "Scripts do package.json"
Cohesion: 0.22
Nodes (9): scripts, build, build:dev, dev, lint, preview, test, test:db (+1 more)

### Community 88 - "urlImagemEmpresa"
Cohesion: 0.39
Nodes (6): carregar(), gerarFotoPadrao(), iniciaisDe(), MARCA, retangulo(), urlImagemEmpresa()

### Community 89 - "contrato.ts"
Cohesion: 0.08
Nodes (32): dadosIniciais(), Quadro(), gerar(), salvarQuadro(), carregarModelo(), doPortal(), ModeloCarregado, Bloco (+24 more)

### Community 90 - "Dados.tsx"
Cohesion: 0.13
Nodes (25): anexar(), agora(), enviarArquivo(), EtapaDados(), Item(), arquivo(), Mudar, ResumoPedidos() (+17 more)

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

### Community 95 - "hub/Inicio.tsx"
Cohesion: 0.12
Nodes (39): DadosEmpresa, MarcaAtual, useDadosEmpresa(), useMarcaAtual(), usePlanosEmpresa(), useResumoEmpresa(), CartaoParceria(), DuplaDeLogos() (+31 more)

### Community 96 - "chart.tsx"
Cohesion: 0.14
Nodes (22): recharts@^2.15.4, recharts, BarrasSensibilidade(), configLinha, configRadar, configSensibilidade, LinhaEvolucao(), RadarPilares() (+14 more)

### Community 97 - "Pilula"
Cohesion: 0.10
Nodes (64): DetalheTrilha(), Pilula(), useComunicados(), AbaPlano(), ConferenciaCard(), Gerando(), Publicado(), Rascunho() (+56 more)

### Community 98 - "cliente-parceiro/index.ts"
Cohesion: 0.12
Nodes (15): Carregado, codigoDoLink(), imagem(), limparCodigo(), mandarRetomada(), marcaDoParceiro(), Rt, SEM_CACHE (+7 more)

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

### Community 107 - "ok"
Cohesion: 0.06
Nodes (35): Bloco(), BlocoConsultor(), CartaoParceiro(), ConteudoPaginaRfp(), Categoria, EventoRfp, OpcaoComNome, SituacaoCategoria (+27 more)

### Community 108 - "20261204000052_whatsapp_grupos_wise_partners.sql"
Cohesion: 0.50
Nodes (3): public._parceiro_do_grupo(), public.trg_whatsapp_grupo_auto(), t_whatsapp_grupo_auto

### Community 109 - "tailwindcss"
Cohesion: 0.29
Nodes (6): tailwindcss-animate@^1.0.7, tailwindcss@^3.4.19, @tailwindcss/typography@^0.5.20, tailwindcss, tailwindcss-animate, @tailwindcss/typography

### Community 110 - "oggOpus.ts"
Cohesion: 0.26
Nodes (11): RFC-6716, amostrasOpus(), cabecalhoOpus(), CONTEINERES, crcOgg(), ID, lerVint(), lerWebm() (+3 more)

### Community 112 - "Bolha.tsx"
Cohesion: 0.18
Nodes (21): ehOgg(), EXT, linkBaixar(), metade(), nomeArquivo(), oggParaWav(), tocaOgg(), wav() (+13 more)

### Community 113 - "certificado.ts"
Cohesion: 0.13
Nodes (20): baixarCertificado(), BORDA, buscar(), CINZA, DadosCertificado, desenhar(), ESCURO, FontesCertificado (+12 more)

### Community 114 - "AutoavaliacaoTela.tsx"
Cohesion: 0.06
Nodes (71): AutoavaliacaoTela(), Fluxo(), Moldura(), Perguntas(), ResultadoCartao(), tomNivel(), Visto, Calculadora (+63 more)

### Community 115 - "3. Módulos"
Cohesion: 0.10
Nodes (20): 1. Princípios, 2. A jornada nova, de ponta a ponta, 3. Módulos, 4. Banco de dados (migração 68), 5. Funções no servidor, 6. Ordem de construção, 7. Pendências e dependências, M10. Iscas (páginas de captura) (+12 more)

### Community 130 - "Robô do WhatsApp do Portal Wise Partners"
Cohesion: 0.33
Nodes (5): Atualizar o robô, Desligar ou trocar de número, Instalar (uma vez), No dia a dia, Robô do WhatsApp do Portal Wise Partners

### Community 131 - "vite"
Cohesion: 0.29
Nodes (4): vite@^5.4.21, @vitejs/plugin-react-swc@^3.11.0, vite, @vitejs/plugin-react-swc

### Community 132 - "gerar-plano/regras.ts"
Cohesion: 0.18
Nodes (16): ACOES, AULA, brl(), Check, diaUtil(), F, iso(), Modelo (+8 more)

### Community 133 - "marca.ts"
Cohesion: 0.21
Nodes (19): ajustar(), aplicarCores(), BRANCO, canais(), contraste(), corValida(), cssIdentidade(), fundoDaMarca() (+11 more)

### Community 134 - "AbaDiagnostico.tsx"
Cohesion: 0.06
Nodes (64): Segmentado(), Bloco(), blocoCompleto(), contarPalavras(), DadosNoPortal(), DadosRecebidos(), Estado, EstadoSalvamento() (+56 more)

### Community 135 - "20261024000010_custos_esforco.sql"
Cohesion: 0.15
Nodes (18): public.atividades_custo, public.custo_hora_em(), public.custos_diretos, public.custos_diretos_expandidos(), public.remuneracoes, public.trg_atividade_custo(), public.trg_atividade_custo_depois(), public.trg_perfil_remuneracao() (+10 more)

### Community 136 - "Wise Hub: inventário para trazer ao portal"
Cohesion: 0.14
Nodes (13): Calculadoras, Conteúdos (aulas, cases, materiais e ferramentas), Curso: Imersão Wise Makers, Diagnóstico de maturidade comercial, Diagnósticos, Insights Rápidos (26 vídeos do Instagram), Iscas (páginas de captura), Links de acesso e atendimento (+5 more)

### Community 138 - "20261024000012_onboarding_capacitacao.sql"
Cohesion: 0.10
Nodes (28): public.notificar(), public.certificados, public.concluir_modulo(), public.corrigir_teste(), public.pessoas_certificadas(), public.publicar_trilha(), public.responsavel_certificado(), public.trg_perfil_certificados() (+20 more)

### Community 139 - "api.ts"
Cohesion: 0.15
Nodes (22): Acesso(), concluir(), pedirCodigo(), trocar(), carregarV2(), comparacao(), Concluido, concluirV2() (+14 more)

### Community 140 - "public.categorias"
Cohesion: 0.06
Nodes (60): public.categorias, public.convites, public.aprovacoes, public.contatos, public.parceiro_categorias, public.parceiro_contatos, public.trg_ciclo_base_ativa(), public.cadastrar_parceiro_landing() (+52 more)

### Community 141 - "public.perfis"
Cohesion: 0.04
Nodes (68): public.feriados, public.is_admin(), public.is_consultor(), public.is_dia_util(), public.is_diretor(), public.is_financeiro(), public.is_interno(), public.is_interno_leitura() (+60 more)

### Community 142 - "FormularioEmpresa"
Cohesion: 0.17
Nodes (20): Frase(), MatrizPilar(), Mudar, useIconeDaMarca(), useIdentidadeDaMarca(), BlocoPergunta(), CHAVE_LOCAL(), faltamNaEtapa() (+12 more)

### Community 143 - "ParceiroBusca.tsx"
Cohesion: 0.15
Nodes (28): BotaoSecao(), casaBusca(), emGrupos(), ListaLateral(), NavegacaoSecoes(), normalizarBusca(), ordenarSecoes(), Secao (+20 more)

### Community 150 - "oportunidades/dados.ts"
Cohesion: 0.07
Nodes (49): Anexo, CadastroLink, clienteEsperando(), ConversaLigada, DatasLead, diasNaEtapa(), Etapa, ETAPAS_ABERTAS_DO_FUNIL (+41 more)

### Community 153 - "DocumentoPdf"
Cohesion: 0.20
Nodes (3): docxParaPdf(), buscar(), DocumentoPdf

### Community 154 - "ClienteParceiro.tsx"
Cohesion: 0.11
Nodes (20): QuadroValorHub(), Recibo(), FOTOS_MOMENTO, FOTOS_MUDA, ICONES_MUDA, IncluidoCliente(), NOTAS_EXEMPLO, PontosGratis() (+12 more)

### Community 155 - "EditorPlano.tsx"
Cohesion: 0.33
Nodes (12): BotaoRemover(), Campo(), EditorPlano(), LinhaAcao(), ListaTextos(), MensagensRascunho(), Mes(), novoIdAcao() (+4 more)

### Community 156 - "Leitor.tsx"
Cohesion: 0.41
Nodes (11): ancora(), ComMarcadores(), ehTitulo(), inicioDoCorpo(), LeitorContrato(), limpar(), nomeClausula(), Paragrafo() (+3 more)

### Community 157 - "navegacao.ts"
Cohesion: 0.15
Nodes (17): BarraAbas(), MenuSecoes(), Secao, Aba, AbaParceiro, casaAba(), FINANCEIRO, GESTAO (+9 more)

### Community 158 - "Formulario.tsx"
Cohesion: 0.12
Nodes (19): BotaoRoteiro(), baixar(), ETAPA, Formulario(), Painel, pct(), PERIODOS, PILAR (+11 more)

### Community 159 - "Campanhas.tsx"
Cohesion: 0.14
Nodes (19): @supabase/supabase-js, armazenamento, CHAVE_LEMBRAR, outraAbaViva(), prepararSessaoDaAba(), SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, Anuncio (+11 more)

### Community 161 - "20261024000016_cruzamento.sql"
Cohesion: 0.17
Nodes (11): public.sugerir_maturidade(), public.aceitar_termo_cruzamento(), public.aceites_cruzamento, public.base_wise_cruzamento, public.coincidencias_cruzamento, public.cruzamentos, public.decidir_coincidencia(), public.excluir_cruzamentos() (+3 more)

### Community 162 - "20261128000041_paginas_campanhas.sql"
Cohesion: 0.57
Nodes (7): public.atualizar_visita(), public.entrar_fila_pagina(), public.metricas_campanhas(), public.metricas_paginas(), public.paginas_publicas, public.registrar_visita(), public.visitas_pagina

### Community 163 - "public.trg_reuniao_diagnostico"
Cohesion: 0.33
Nodes (5): ciclo_ativo_por_parceiro, public.trg_ciclo_proposta(), public.trg_reuniao_diagnostico(), t_ciclo_proposta, t_reuniao_diagnostico

### Community 165 - "AppLayout.tsx"
Cohesion: 0.22
Nodes (14): AbasDaSecao(), AppLayout(), BarraUsuario(), BotaoRegistro(), Estrutura(), Navegacao(), Sino(), useSecoes() (+6 more)

### Community 169 - "20261024000013_indicacoes_v2.sql"
Cohesion: 0.18
Nodes (10): link_ativo_por_parceiro, public.garantir_link_indicacao(), public.indicacao_publica(), public.link_indicacao_valido(), public.links_indicacao, public.regenerar_link_indicacao(), public.revogar_link_indicacao(), public.validar_indicacao() (+2 more)

### Community 170 - "ParceiroLayout.tsx"
Cohesion: 0.29
Nodes (13): useAcessoHub(), usePedidosAbertos(), PainelAvisos(), AvisoSenhaProvisoria(), foiAdiada(), AbasDaSecao(), Contador(), Navegacao() (+5 more)

### Community 173 - "catalogo/dados.ts"
Cohesion: 0.17
Nodes (10): AcessoComunidade, ESTADOS_OFERTA, NivelComunidade, OfertaPerfil, Pedido, PerfilComunidade, RESULTADOS, Solucao (+2 more)

### Community 175 - "Formulário do cliente do parceiro: registro de mudanças (18/12/2026)"
Cohesion: 0.18
Nodes (10): Botão "i" de cada pergunta (19/12/2026), Dados de teste apagados, Fase 1, ajustes rápidos, Fase 2, estrutura do Diagnóstico 360, Fase 3, valor durante o preenchimento, Fase 4, dados e plano, Fase 5, painéis, Formulário do cliente do parceiro: registro de mudanças (18/12/2026) (+2 more)

### Community 176 - "20261024000011_recrutamento_nivel_entrada.sql"
Cohesion: 0.31
Nodes (9): public.criterios_scorecard, public.scorecard_vigente(), public.scorecards, public.trg_scorecard(), public.trg_scorecard_depois(), t_hist, t_hist2, t_scorecard (+1 more)

### Community 177 - "ContratoPadrao"
Cohesion: 0.60
Nodes (6): marcadoresDoModelo(), minutaPadrao(), rotuloMarcador(), baixarBlob(), ContratoPadrao(), baixar()

### Community 178 - "Certificado.tsx"
Cohesion: 0.50
Nodes (3): dataExtenso(), Certificado(), Verificacao

### Community 179 - "20261120000029_paginas_editaveis.sql"
Cohesion: 0.83
Nodes (3): public.cases_resultado, public.resumo_cases(), t_upd

## Ambiguous Edges - Review These
- `Fluxo de desligamento (inatividade e inadequacao)` → `Protecao da indicacao por 180 dias`  [AMBIGUOUS]
  specs/002-evolucao-metodo-octo/spec.md · relation: conceptually_related_to

## Knowledge Gaps
- **60 isolated node(s):** `RFC-6716`, `DATABASE_URL`, `@playwright/mcp`, `@upstash/context7-mcp`, `Fluxo do parceiro no cruzamento (aceite, extrairDaPlanilha, Edge Function)` (+55 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1242 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **33 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Button` connect `Button` to `ErroCarga`, `rotulos.ts`, `RegistroContatoDialog.tsx`, `toastErro`, `Detalhe.tsx`, `AbaDiagnostico.tsx`, `empresa/dados.ts`, `react`, `cn`, `api.ts`, `Rotas do App`, `FormularioEmpresa`, `ParceiroBusca.tsx`, `LandingCliente.tsx`, `Pedido.tsx`, `parceiro/Trilha.tsx`, `data`, `oportunidades/dados.ts`, `Campos.tsx`, `EditorPlano.tsx`, `landing/Parceiros.tsx`, `Mensagens.tsx`, `Campanhas.tsx`, `jornada/dados.ts`, `Formulario.tsx`, `AvisoSenhaProvisoria.tsx`, `AppLayout.tsx`, `Componentes.tsx`, `formacao/dados.ts`, `ParceiroLayout.tsx`, `FormularioEmpresa.tsx`, `@tanstack/react-query`, `Pecas.tsx`, `ContratoPadrao`, `Plano.tsx`, `Certificado.tsx`, `Selos.tsx`, `Comissoes.tsx`, `Catalogo.tsx`, `AbaConteudos.tsx`, `contrato.ts`, `hub/Inicio.tsx`, `Pilula`, `ok`, `AutoavaliacaoTela.tsx`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Are the 97 inferred relationships involving `toastErro()` (e.g. with `CicloCard()` and `EventoFinalDialog()`) actually correct?**
  _`toastErro()` has 97 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-6716`, `DATABASE_URL`, `@playwright/mcp` to the rest of the system?**
  _60 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `ErroCarga` be split into smaller, more focused modules?**
  _Cohesion score 0.04409044193216855 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `ErroCarga`, `rotulos.ts`, `RegistroContatoDialog.tsx`, `toastErro`, `Detalhe.tsx`, `useAuth`, `AbaDiagnostico.tsx`, `react`, `empresa/dados.ts`, `Button`, `FormularioEmpresa`, `ParceiroBusca.tsx`, `LandingCliente.tsx`, `Pedido.tsx`, `tema.ts`, `Pedido.tsx`, `data`, `oportunidades/dados.ts`, `Campos.tsx`, `EditorPlano.tsx`, `Leitor.tsx`, `ClienteParceiro.tsx`, `landing/Parceiros.tsx`, `navegacao.ts`, `jornada/dados.ts`, `Mensagens.tsx`, `Campanhas.tsx`, `gestao/formato.ts`, `Formulario.tsx`, `AppLayout.tsx`, `Componentes.tsx`, `formacao/dados.ts`, `ParceiroLayout.tsx`, `FormularioEmpresa.tsx`, `@tanstack/react-query`, `Pecas.tsx`, `Plano.tsx`, `Resultados.tsx`, `Selos.tsx`, `Comissoes.tsx`, `BlocoMetas.tsx`, `Catalogo.tsx`, `Empresas.tsx`, `AbaConteudos.tsx`, `contrato.ts`, `Dados.tsx`, `hub/Inicio.tsx`, `chart.tsx`, `Pilula`, `Bolha.tsx`, `AutoavaliacaoTela.tsx`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **Should `rotulos.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.04811507936507937 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Fluxo de desligamento (inatividade e inadequacao)` and `Protecao da indicacao por 180 dias`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._