# Graph Report - wise-partners  (2026-12-21)

## Corpus Check
- 576 files · ~772,229 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 12 file(s) not represented in the graph (top: (none) 4, .bat 3, .command 2)

## Summary
- 5313 nodes · 21565 edges · 175 communities (141 shown, 34 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 412 edges (avg confidence: 0.85)
- Token cost: 751,460 input · 0 output

## Graph Freshness
- Built from commit: `1ad44a0e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ErroCarga
- rotulos.ts
- FormularioCadastro.tsx
- rotulo
- Button
- Detalhe.tsx
- dadosV2.ts
- empresa/dados.ts
- react
- cn
- public.parceiros
- Testes e ajuda
- DialogContent
- Rotas do App
- Pedido.tsx
- Pedido.tsx
- LandingCliente.tsx
- public.indicacoes
- tema.ts
- cliente-parceiro/index.ts
- parceiro/Trilha.tsx
- Input
- AbaLinhaTempo.tsx
- public.tarefas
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
- Clientes.tsx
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
- Reavaliacao.tsx
- diagnostico.ts
- Pecas.tsx
- termos-servico-2026-12-13.md
- parceiros/dados.ts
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
- react-router-dom
- Instruções do projeto e contratos
- BlocoMetas.tsx
- Constituição e princípios
- Categorias de parceiros
- 2. Situação de cada item
- cruzamento.ts
- IA e categorias na RFP
- Spec da v1 e referências
- ai-gateway/index.ts
- public.leituras_ia
- Deploy e dados de demonstração
- Empresas.tsx
- Configuração do TypeScript (node)
- Regras de interface do CLAUDE.md
- Níveis e ICP (instruções)
- Cabecalho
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
- PorEmpresa.tsx
- contrato.ts
- Dados.tsx
- Indicação protegida (RPC)
- Resultado do canal e custos (RPC)
- Checklists e briefing da v2
- Servidores MCP
- hub/Inicio.tsx
- chart.tsx
- hojeISO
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
- Guia.tsx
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
- data
- FichaCliente.tsx
- Wise Hub: inventário para trazer ao portal
- public.perfis
- api.ts
- public.categorias
- t_hist
- FormularioEmpresa
- mensagens/dados.ts
- ajustes_20261206b.sql
- ajustes_20261206.sql
- niveis_etapas_20261206.sql
- oportunidades/dados.ts
- DocumentoPdf
- Estado
- CategoriasParceiro
- Leitor.tsx
- ParceiroLayout.tsx
- Formulario.tsx
- Campanhas.tsx
- 20261024000016_cruzamento.sql
- 20261128000041_paginas_campanhas.sql
- public.trg_reuniao_diagnostico
- confirmarAprovacao
- AuthCtx
- 20261023000004_regras.sql
- parceiro/Inicio.tsx
- catalogo/dados.ts
- Formulário do cliente do parceiro: registro de mudanças (18/12/2026)

## God Nodes (most connected - your core abstractions)
1. `cn()` - 482 edges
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

## Communities (175 total, 34 thin omitted)

### Community 0 - "ErroCarga"
Cohesion: 0.06
Nodes (89): PropostasBaseAtiva(), usePropostasBaseAtiva(), ProgressoTrilha(), CampoValor(), Carregando(), ErroCarga(), Vazio(), Pilula() (+81 more)

### Community 1 - "rotulos.ts"
Cohesion: 0.06
Nodes (42): Leitura, Recorte, recorteVazio(), resumoRecorte(), TIPOS_COMUNICADO, CHAVES_LISTA, COLUNAS_CSV, exportarPlanilhaCsv() (+34 more)

### Community 2 - "FormularioCadastro.tsx"
Cohesion: 0.06
Nodes (48): Campo(), LINHAS_ACESSO, Marca(), PERFIS_ACESSO, QuadroAcessos(), Etapas(), FormularioCadastro(), avancar() (+40 more)

### Community 3 - "rotulo"
Cohesion: 0.12
Nodes (34): valorCampoTexto(), Categoria, nomeArquivoSeguro(), ParceiroCategoria, passoAtivo(), podeRegistrarContato(), useCampos(), salvar() (+26 more)

### Community 4 - "Button"
Cohesion: 0.05
Nodes (78): CicloCard(), SeloEstado(), ACEITOS_IA, ehDocx(), ehTexto(), ImportarArquivo(), LeituraContato, lerContatoComIA() (+70 more)

### Community 5 - "Detalhe.tsx"
Cohesion: 0.05
Nodes (75): CapaEmpresa(), BotaoSecao(), casaBusca(), emGrupos(), ListaLateral(), NavegacaoSecoes(), normalizarBusca(), ordenarSecoes() (+67 more)

### Community 6 - "dadosV2.ts"
Cohesion: 0.09
Nodes (22): ACAO_MARCOS, AcaoWise, CumpreNivel, DESCRICAO_MARCOS, GrupoNivel, Leitura, Marco, MarcoConfig (+14 more)

### Community 7 - "empresa/dados.ts"
Cohesion: 0.06
Nodes (50): Avaliacao, DadosEmpresa, DadosEmpresaZ, diaMes(), diasAte(), donoDe(), MarcaAtual, mesAtual() (+42 more)

### Community 8 - "react"
Cohesion: 0.07
Nodes (92): class-variance-authority, lucide-react, react, sonner, @tanstack/react-query, Ciclo, Encontro, MOTIVOS_NAO_REALIZADO (+84 more)

### Community 9 - "cn"
Cohesion: 0.08
Nodes (38): FiltroCategorias(), ConferenciaCard(), VisaoRoteiro(), Formatos(), Pontos(), Preco(), VisualTarefas(), ETAPAS (+30 more)

### Community 10 - "public.parceiros"
Cohesion: 0.04
Nodes (107): public.catalogo_contrapartidas, public.niveis, public.pacotes, ciclo_ativo_por_parceiro, parceiro_uma_principal, parceiros_cnpj_unico, public.ciclos_base_ativa, public.parceiros (+99 more)

### Community 11 - "Testes e ajuda"
Cohesion: 0.05
Nodes (61): vitest, copiar(), enviar(), P, pool, prepararDados(), Q, transacao() (+53 more)

### Community 12 - "DialogContent"
Cohesion: 0.06
Nodes (123): EventoFinalDialog(), FilaItem(), AdicionarBaseAtiva(), PublicarDialog(), PerguntaDialog(), TrilhaDialog(), DialogoContato(), EstadoComissaoDialog() (+115 more)

### Community 13 - "Rotas do App"
Cohesion: 0.05
Nodes (74): App(), BaseAtiva, Campanhas, Capacitacao, Certificado, ClientesGrupo, Comissoes, Comunicados (+66 more)

### Community 14 - "Pedido.tsx"
Cohesion: 0.06
Nodes (55): AJUDA_ETAPA_RFP, Andamento, ContatoCliente, DadosParticipante, EmpresaOpcao, EtapaRfp, ETAPAS_RFP, ETAPAS_RFP_ABERTAS (+47 more)

### Community 15 - "Pedido.tsx"
Cohesion: 0.10
Nodes (50): useGruposDasEmpresas(), diasNaEtapaRfp(), nomeCliente(), ParticipanteRfp, PedidoRfp, tarefasAbertasRfp(), tituloPedido(), useContatoCliente() (+42 more)

### Community 16 - "LandingCliente.tsx"
Cohesion: 0.06
Nodes (66): Logo(), QuadroValorHub(), CampoCliente(), Recibo(), FormRetomar(), TelaConsultor(), TelaRetomada(), CartoesQuem() (+58 more)

### Community 17 - "public.indicacoes"
Cohesion: 0.06
Nodes (99): public.empresas_grupo, public.etapas_funil, public.tipos_atividade, public.atividades, public.comprovacoes, public.contrapartidas, public.propostas_ficha, public.proximos_passos (+91 more)

### Community 18 - "tema.ts"
Cohesion: 0.21
Nodes (14): OPCOES, SeletorAparencia(), Toaster(), ToasterProps, aplicarTema(), areaComTema(), definirPreferencia(), lerPreferencia() (+6 more)

### Community 19 - "cliente-parceiro/index.ts"
Cohesion: 0.22
Nodes (13): PAPEIS, Pendente, TEXTOS, NEUTRO, SEM_INDEXACAO, SEM_INDEXACAO, cors, erro() (+5 more)

### Community 20 - "parceiro/Trilha.tsx"
Cohesion: 0.07
Nodes (48): baixarCertificadoPdf(), Certificado, HORAS_NOVA_TENTATIVA, liberaNovaTentativaEm(), Modulo, Pergunta, Progresso, Tentativa (+40 more)

### Community 21 - "Input"
Cohesion: 0.05
Nodes (96): EncontroLinha(), situacaoDe(), SituacaoSelo(), DialogoParceria(), CampoInput(), ComunicadoDialog(), Grupo(), inicial() (+88 more)

### Community 22 - "AbaLinhaTempo.tsx"
Cohesion: 0.12
Nodes (29): abrirArquivo(), PerfilResumo, ESTADOS_PASSO, ItemLinha(), ItemPonto(), Marcador(), Anexo, CAMPOS (+21 more)

### Community 23 - "public.tarefas"
Cohesion: 0.07
Nodes (36): public.sincronizar_tarefas(), public.tarefa_comentarios, public.tarefas, public.tarefas_sync, public.trg_tarefa(), t_tarefa, tarefas_regra_aberta, oportunidade_historico_ind (+28 more)

### Community 24 - "diagnostico360.ts"
Cohesion: 0.12
Nodes (47): agrupar(), Previa(), Alertas(), Grade5x5(), MiniRetrato(), RetratoAqui(), resumoResultado(), AcaoBase (+39 more)

### Community 25 - "package.json"
Cohesion: 0.04
Nodes (67): dependencies, class-variance-authority@^0.7.1, clsx@^2.1.1, cmdk@^1.1.1, date-fns@^4.4.0, @dnd-kit/core@6.3.1, docxtemplater@^3.71.1, lucide-react@^1.61.0 (+59 more)

### Community 26 - "Campos.tsx"
Cohesion: 0.11
Nodes (32): agora(), BotaoDitado(), alternar(), CampoMeses(), CampoMultipla(), CampoNumero(), CampoOrdem(), CampoProdutos() (+24 more)

### Community 27 - "public"
Cohesion: 0.03
Nodes (131): public.chamar_rotina(), public.config_num(), public._registrar_indicacao_core(), public.registrar_atividade_auto(), public.relatorio_semanal_v2(), public.cadastrar_cliente_parceiro(), public.cadastros_cliente, public.clientes_do_link() (+123 more)

### Community 28 - "landing/Parceiros.tsx"
Cohesion: 0.09
Nodes (31): FaixaLogos(), AREAS_COM_FOTO, Beneficios(), CarrosselEmpresas(), CartaoVirar(), CartoesPublico(), comNumero(), ComunidadeEmpresas() (+23 more)

### Community 29 - "Diagnóstico de UX por tela"
Cohesion: 0.06
Nodes (14): A1 Avaliacao de design: Painel, Parceiros e Ficha do parceiro, Botao flutuante Registrar contato cobre conteudo no celular, Cinco camadas de painel (skill wise-dashboards), Metodo: heuristicas de Nielsen, carga cognitiva e personas (Impeccable critique A), A2 Avaliacao A: Indicacoes, Comissoes, Base Ativa, Atividades e Configuracoes, Problemas comuns C1 a C8 (kit nao usado, estados genericos, rotulos, color-scheme, botao flutuante, URL, calculo no componente), A3 Portal do parceiro (Inicio, Indicacoes) e pagina publica de RFP, Persona: dono da empresa parceira no celular (Casey, Jordan, Sam, Riley) (+6 more)

### Community 30 - "Mensagens.tsx"
Cohesion: 0.10
Nodes (26): Item, useMensagensDoGrupo(), useNomesDoTime(), usePedirHistorico(), useTrazerArquivo(), VERSAO_HISTORICO, Anteriores(), AvisoRobo() (+18 more)

### Community 31 - "Campos do editor de páginas"
Cohesion: 0.07
Nodes (37): FAIXAS_FATURAMENTO, Bloco, BlocoCliente, BlocoParceiros, BlocoPronto, BLOCOS_CLIENTE, BLOCOS_PARCEIROS, CampoLista (+29 more)

### Community 32 - "jornada/dados.ts"
Cohesion: 0.11
Nodes (35): PessoaInterna, trimestreDe(), trimestresProximos(), useConfiguracao(), usePessoasInternas(), useAutoavaliacoesGestao(), AcessoClienteLead, agrupar() (+27 more)

### Community 33 - "Ferramentas de desenvolvimento"
Cohesion: 0.05
Nodes (42): tailwindcss-animate@^1.0.7, devDependencies, autoprefixer@^10.6.1, eslint@^9.39.5, @eslint/js@^9.39.5, eslint-plugin-react-hooks@^5.2.0, eslint-plugin-react-refresh@^0.5.7, globals@^17.13.0 (+34 more)

### Community 34 - "Clientes.tsx"
Cohesion: 0.10
Nodes (40): Visoes(), JanelaNovaSenha(), salvar(), CampoSenha(), CamposNovaSenha(), FormTrocarSenha(), salvar(), TrocarSenha() (+32 more)

### Community 35 - "gestao/formato.ts"
Cohesion: 0.28
Nodes (15): dias(), horas(), meses(), pct(), roiPct(), rotuloChave(), CartaoIndicador(), Comparacao() (+7 more)

### Community 36 - "hub/formulario.ts"
Cohesion: 0.15
Nodes (15): Bloco, Campo, Check, Formulario, Passo, PASSOS, PilarScore, positivo() (+7 more)

### Community 37 - "index.mjs"
Cohesion: 0.05
Nodes (70): baixar(), conteudoDaMidia(), dadosArquivo(), ehGrupo(), ehParticular(), executar(), jidDaConversa(), jidDoNumero() (+62 more)

### Community 38 - "Componentes.tsx"
Cohesion: 0.06
Nodes (63): CartaoEmpresa(), CartaoOferta(), Condicao(), DialogoOferta(), enviar(), DialogoPedido(), EmpresaCatalogo, FichaEmpresa() (+55 more)

### Community 39 - "formacao/dados.ts"
Cohesion: 0.08
Nodes (69): Chips(), AulasImersao(), TrilhaPlano(), BUCKET_FORMACAO, caminhoNoBucket(), CertificadoFormacao, Conteudo, duracao() (+61 more)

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
Cohesion: 0.06
Nodes (50): parceiros_origem, public.acesso_comunidade(), public.ativar_roteiro(), public.avaliacoes_empresa, public.calculos_empresa, public.diagnosticos_lead, public.diagnosticos_rapidos, public.formacao_certificados (+42 more)

### Community 44 - "relatorio-semanal/index.ts"
Cohesion: 0.16
Nodes (22): TABELAS, mandarRetomada(), BENEF, GRUPOS, enviarEmail(), layoutEmail(), listaHtml(), modeloEmail() (+14 more)

### Community 45 - "Reavaliacao.tsx"
Cohesion: 0.22
Nodes (13): Moldura(), camposNumeros(), NUMEROS, Reavaliacao(), concluir(), resumo(), virgula(), useEhCelular() (+5 more)

### Community 46 - "diagnostico.ts"
Cohesion: 0.12
Nodes (26): validarRoteiro(), Barras(), MatrizEditor(), Notas(), ResultadoMatrizCard(), valida(), calcularProgresso(), notasDoPilar() (+18 more)

### Community 47 - "Pecas.tsx"
Cohesion: 0.05
Nodes (47): ApiYT, CAPA_VIDEO, CAPAS_YOUTUBE, carregarApiYT(), CartaoDepoimento(), CASOS, CLIENTES, Depoimento (+39 more)

### Community 48 - "termos-servico-2026-12-13.md"
Cohesion: 0.11
Nodes (18): 10. Natureza das entregas, 11. Exclusividade e metas, 12. Dados e conversas, 13. Marca e página na Comunidade, 14. Confidencialidade e não aliciamento, 15. Mudanças nestes termos, 16. Vigência e encerramento, 17. Lei e foro (+10 more)

### Community 49 - "parceiros/dados.ts"
Cohesion: 0.11
Nodes (22): GrupoAtalho, CFG, Etapa, etapaPerda(), isAssinado(), lista(), Nivel, ParceiroLista (+14 more)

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
Nodes (39): public.eventos_rfp, public.paginas_rfp, public.pedido_rfp_opcoes, public.pedidos_rfp, t_upd, public.assinados_na_categoria(), public.meus_rfps(), public.pode_gerir_pedido() (+31 more)

### Community 55 - "20261126000039_contas_demonstracao.sql"
Cohesion: 0.07
Nodes (40): public.config(), public.config_int(), public.configuracoes, public.config_int(), public.avaliacoes_maturidade, public.comunicado_leituras, public.comunicados, public.definir_fase() (+32 more)

### Community 56 - "leitura.ts"
Cohesion: 0.09
Nodes (23): PAPEIS, b64(), conferirAssinatura(), hex(), hmac(), processar(), Reuniao, Arquivo (+15 more)

### Community 57 - "Configuração do shadcn"
Cohesion: 0.12
Nodes (16): aliases, components, hooks, lib, ui, utils, rsc, $schema (+8 more)

### Community 58 - "Scripts Python"
Cohesion: 0.15
Nodes (5): q(), slug(), js(), lit(), main()

### Community 59 - "Selos.tsx"
Cohesion: 0.14
Nodes (29): SeloNivel(), SeloStatus(), copiar(), data(), FilaParceiros(), abrirAprovacao(), mudar(), linkWhats() (+21 more)

### Community 60 - "react-router-dom"
Cohesion: 0.08
Nodes (47): react-router-dom, abrirArquivoTrilha(), BUCKET_TRILHAS, Certificado, lista(), Modulo, Pergunta, Progresso (+39 more)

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
Cohesion: 0.22
Nodes (11): cnpjValido(), Coincidencia, compararCarteiras(), extrairDaPlanilha(), ItemParceiro, LinhaBase, normalizarItens(), Quadrante (+3 more)

### Community 67 - "IA e categorias na RFP"
Cohesion: 0.14
Nodes (8): Edge Function ai-gateway e funcoes de IA, ai-gateway com provedores e validacao zod, 22 categorias de RFP, Texto de consentimento LGPD para Hub, Objetivo clientes por indicacao e meta 4 parceiros, Prateleira de RFP, Categorias de prateleira e campos dinamicos, Importacao inicial, dossies e contexto do parceiro

### Community 68 - "Spec da v1 e referências"
Cohesion: 0.24
Nodes (11): Materiais de apoio: contratos, dossies, identidade, spec.md Portal Wise Partners, Base Ativa fila e ciclo de 12 semanas, Regras de comissao por empresa do grupo, Catalogo de contrapartidas (Apendice D), Empresas do grupo Wise Makers, Triade, Swallow, Ficha de apresentacao publicada e proposta, Indicacoes nos dois sentidos (+3 more)

### Community 69 - "ai-gateway/index.ts"
Cohesion: 0.10
Nodes (14): Anexo, chamarProvedor(), curto, ESQUEMAS, PAPEIS, Pedido, Tarefa, textoDoPdf() (+6 more)

### Community 70 - "public.leituras_ia"
Cohesion: 0.10
Nodes (18): public.leituras_ia, public.registrar_contato_lido(), public.trg_oferta_hub(), leituras_ia_externo, public.conversas_pendentes(), public.limpar_whatsapp_antigo(), public.trg_leitura_estado(), public.trg_leitura_tarefa() (+10 more)

### Community 71 - "Deploy e dados de demonstração"
Cohesion: 0.22
Nodes (13): Dados de demonstracao so por seed_demo.sql (excecao: contas Ver como), Deploy provisorio e historico de publicacoes, Beneficios por nivel (migracao 40, fim da hierarquia de pacotes), Contas de demonstracao do Ver como (marca demonstracao, migracao 39), Proposta comercial: comissao da Wise por tipo de venda (pontual 6%, continuo 40%), Infraestrutura: Supabase (banco, auth, functions) e Netlify (site estatico), Comissao de 40% da primeira mensalidade, sem repasse minimo, Arquitetura de informacao do portal (+5 more)

### Community 72 - "Empresas.tsx"
Cohesion: 0.14
Nodes (24): ConversaPendente, useEmpresasArea(), haQuanto(), paraData(), Conversas(), participantesDe(), Pendente, Pendentes() (+16 more)

### Community 73 - "Configuração do TypeScript (node)"
Cohesion: 0.15
Nodes (12): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleDetection, moduleResolution, noEmit (+4 more)

### Community 74 - "Regras de interface do CLAUDE.md"
Cohesion: 0.23
Nodes (12): CLAUDE.md (instrucoes do projeto), Kit de componentes e vitrine (src/components/kit, /app/vitrine), PageHeader com pergunta e cinco estados de dados, Regra: nunca usar travessao nem meia-risca, Skills wise-design-system e wise-dashboards (marca, paineis), Cinco camadas de tela (heroi, apoio, explicacao, acao, detalhe), Funcoes SQL para series e resumos por tela (indicador_serie, minhas_pendencias), Trecho de CLAUDE.md sobre interface (versao inicial) (+4 more)

### Community 75 - "Níveis e ICP (instruções)"
Cohesion: 0.27
Nodes (11): ICP da Wise Makers (instrucoes), Niveis Elite Premium Select (instrucoes), Status de atividade por nivel, Parceiro estrategico, Regua da Parceria Comercial Elite Premium Select, Resgate escalonado, Status de atividade, ICP da Wise Makers (+3 more)

### Community 76 - "Cabecalho"
Cohesion: 0.10
Nodes (31): AulasWise(), Modulo, useAulasWise(), Cabecalho(), Segmentado(), GestaoPrompts(), AbaAutoavaliacoes(), AbaTrilhas() (+23 more)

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
Cohesion: 0.15
Nodes (12): pdf-lib@^1.17.1, @pdf-lib/fontkit@^1.1.1, pdf-lib, @pdf-lib/fontkit, A4, buscar(), CINZA, ESCURO (+4 more)

### Community 86 - "termos-servico-2026-12-07.md"
Cohesion: 0.11
Nodes (18): 10. Natureza das entregas, 11. Exclusividade e metas, 12. Dados e conversas, 13. Marca e página na Comunidade, 14. Confidencialidade e não aliciamento, 15. Mudanças nestes termos, 16. Vigência e encerramento, 17. Lei e foro (+10 more)

### Community 87 - "Scripts do package.json"
Cohesion: 0.22
Nodes (9): scripts, build, build:dev, dev, lint, preview, test, test:db (+1 more)

### Community 88 - "PorEmpresa.tsx"
Cohesion: 0.21
Nodes (14): ContatoDaEmpresa, Conversa, EmpresaMensagens, useEmpresasMensagens(), FotoGrupo(), iniciais(), Empresa(), Linha() (+6 more)

### Community 89 - "contrato.ts"
Cohesion: 0.09
Nodes (36): carregarModelo(), doPortal(), ModeloCarregado, Bloco, Campo, CAMPOS_QUADRO, camposVisiveis(), cx() (+28 more)

### Community 90 - "Dados.tsx"
Cohesion: 0.14
Nodes (24): agora(), enviarArquivo(), EtapaDados(), Item(), arquivo(), Mudar, ResumoPedidos(), SAIDAS (+16 more)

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
Cohesion: 0.09
Nodes (49): AvatarEmpresa(), useAtualizarTarefa(), useDadosEmpresa(), useMarcaAtual(), useResumoEmpresa(), CartaoParceria(), DuplaDeLogos(), hrefSite() (+41 more)

### Community 96 - "chart.tsx"
Cohesion: 0.12
Nodes (26): recharts@^2.15.4, recharts, configRadar, RadarRetrato(), BarrasSensibilidade(), configLinha, configRadar, configSensibilidade (+18 more)

### Community 97 - "hojeISO"
Cohesion: 0.12
Nodes (27): dadosIniciais(), vazio(), normalizar(), converterValor(), CAMPOS_EMPRESA, Documento, ExtrairDossieDialog(), aplicar() (+19 more)

### Community 98 - "cliente-parceiro/index.ts"
Cohesion: 0.10
Nodes (22): enviar(), lista(), SEM_CACHE, texto(), eventoMeta(), SEM_CACHE, sha256(), texto() (+14 more)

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

### Community 109 - "Guia.tsx"
Cohesion: 0.21
Nodes (12): BotaoGuia(), Caixa(), Comparacao(), COR(), Corpo(), ICONES, MESES, useCelular() (+4 more)

### Community 110 - "oggOpus.ts"
Cohesion: 0.15
Nodes (20): RFC-6716, Compositor(), formatoGravacao(), prepararAudio(), useGravador(), LIMITE_ARQUIVO, SituacaoRobo, tipoDoArquivo() (+12 more)

### Community 112 - "Bolha.tsx"
Cohesion: 0.20
Nodes (20): ehOgg(), EXT, linkBaixar(), metade(), nomeArquivo(), oggParaWav(), tocaOgg(), wav() (+12 more)

### Community 113 - "certificado.ts"
Cohesion: 0.12
Nodes (22): baixarCertificado(), BORDA, buscar(), CINZA, DadosCertificado, desenhar(), ESCURO, FontesCertificado (+14 more)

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
Cohesion: 0.17
Nodes (23): useMarcaDoPortal(), ajustar(), aplicarCores(), BRANCO, canais(), contraste(), corValida(), cssIdentidade() (+15 more)

### Community 134 - "data"
Cohesion: 0.06
Nodes (73): Bloco(), blocoCompleto(), contarPalavras(), DadosNoPortal(), DadosRecebidos(), Estado, EstadoSalvamento(), Formulario() (+65 more)

### Community 135 - "FichaCliente.tsx"
Cohesion: 0.57
Nodes (6): linhas(), partes(), useSalvarFicha(), EditarFicha(), gravar(), juntar()

### Community 136 - "Wise Hub: inventário para trazer ao portal"
Cohesion: 0.14
Nodes (13): Calculadoras, Conteúdos (aulas, cases, materiais e ferramentas), Curso: Imersão Wise Makers, Diagnóstico de maturidade comercial, Diagnósticos, Insights Rápidos (26 vídeos do Instagram), Iscas (páginas de captura), Links de acesso e atendimento (+5 more)

### Community 138 - "public.perfis"
Cohesion: 0.03
Nodes (81): public.feriados, public.is_admin(), public.is_consultor(), public.is_dia_util(), public.is_diretor(), public.is_financeiro(), public.is_interno(), public.is_interno_leitura() (+73 more)

### Community 139 - "api.ts"
Cohesion: 0.19
Nodes (18): Acesso(), concluir(), pedirCodigo(), trocar(), carregarV2(), comparacao(), Concluido, concluirV2() (+10 more)

### Community 140 - "public.categorias"
Cohesion: 0.05
Nodes (68): public.categorias, public.convites, public.aprovacoes, public.contatos, public.parceiro_categorias, public.parceiro_contatos, public.trg_ciclo_base_ativa(), public.cadastrar_parceiro_landing() (+60 more)

### Community 141 - "t_hist"
Cohesion: 0.13
Nodes (20): public.modelos_contrato, public.contratos_gerados, public.documentos, public.quadros_identificacao, public.trg_historico(), t_hist, contratos_aceites_parceiro, public.contrato_aceitar() (+12 more)

### Community 142 - "FormularioEmpresa"
Cohesion: 0.24
Nodes (19): Frase(), MatrizPilar(), Mudar, BlocoPergunta(), CHAVE_LOCAL(), faltamNaEtapa(), FormularioEmpresa(), copiar() (+11 more)

### Community 143 - "mensagens/dados.ts"
Cohesion: 0.11
Nodes (22): ContatoConvite, ConversaDaEmpresa, Encontrada, Envio, GrupoMensagens, guardarFotoGerada(), linkAssinado(), Mensagem (+14 more)

### Community 150 - "oportunidades/dados.ts"
Cohesion: 0.06
Nodes (53): linkConversa(), Anexo, CadastroLink, clienteEsperando(), ConversaLigada, DatasLead, diasNaEtapa(), Etapa (+45 more)

### Community 154 - "Estado"
Cohesion: 0.40
Nodes (5): qrcode@^1.5.4, qrcode, CodigoQr(), Estado(), recente()

### Community 155 - "CategoriasParceiro"
Cohesion: 0.83
Nodes (4): CategoriasParceiro(), adicionar(), executar(), tornarPrincipal()

### Community 156 - "Leitor.tsx"
Cohesion: 0.41
Nodes (11): ancora(), ComMarcadores(), ehTitulo(), inicioDoCorpo(), LeitorContrato(), limpar(), nomeClausula(), Paragrafo() (+3 more)

### Community 157 - "ParceiroLayout.tsx"
Cohesion: 0.09
Nodes (42): usePedidosAbertos(), PainelAvisos(), AvisoSenhaProvisoria(), foiAdiada(), AbasDaSecao(), AppLayout(), BarraUsuario(), BotaoRegistro() (+34 more)

### Community 158 - "Formulario.tsx"
Cohesion: 0.12
Nodes (20): BotaoRoteiro(), baixar(), ETAPA, Formulario(), Painel, pct(), PERIODOS, PILAR (+12 more)

### Community 159 - "Campanhas.tsx"
Cohesion: 0.29
Nodes (12): Anuncio, BotaoCopiar(), Campanhas(), CartaoPagina(), fracao(), num(), Numero(), Origem (+4 more)

### Community 161 - "20261024000016_cruzamento.sql"
Cohesion: 0.17
Nodes (11): public.sugerir_maturidade(), public.aceitar_termo_cruzamento(), public.aceites_cruzamento, public.base_wise_cruzamento, public.coincidencias_cruzamento, public.cruzamentos, public.decidir_coincidencia(), public.excluir_cruzamentos() (+3 more)

### Community 162 - "20261128000041_paginas_campanhas.sql"
Cohesion: 0.57
Nodes (7): public.atualizar_visita(), public.entrar_fila_pagina(), public.metricas_campanhas(), public.metricas_paginas(), public.paginas_publicas, public.registrar_visita(), public.visitas_pagina

### Community 163 - "public.trg_reuniao_diagnostico"
Cohesion: 0.50
Nodes (4): ciclo_ativo_por_parceiro, public.trg_ciclo_proposta(), t_ciclo_proposta, t_reuniao_diagnostico

### Community 169 - "20261023000004_regras.sql"
Cohesion: 0.03
Nodes (67): campos_categoria_chave, public.campos_categoria, public.criterios_icp, public.base_ativa_encontros, public.parceiro_campos, public.atualizar_estado_comissao(), public.calcular_status(), public.confirmar_atualizacao_indicacao() (+59 more)

### Community 170 - "parceiro/Inicio.tsx"
Cohesion: 0.12
Nodes (31): TextoLegal(), AceitarTermos(), aceitarAgora(), ContratoAnterior(), baixar(), RegistroAceite(), AceiteTermos, CHAVE_TERMOS (+23 more)

### Community 173 - "catalogo/dados.ts"
Cohesion: 0.08
Nodes (36): AcessoComunidade, contatoDoPedido(), ESTADOS_OFERTA, NivelComunidade, OfertaPerfil, ParceiroComunidade, Pedido, PerfilComunidade (+28 more)

### Community 175 - "Formulário do cliente do parceiro: registro de mudanças (18/12/2026)"
Cohesion: 0.18
Nodes (10): Botão "i" de cada pergunta (19/12/2026), Dados de teste apagados, Fase 1, ajustes rápidos, Fase 2, estrutura do Diagnóstico 360, Fase 3, valor durante o preenchimento, Fase 4, dados e plano, Fase 5, painéis, Formulário do cliente do parceiro: registro de mudanças (18/12/2026) (+2 more)

## Ambiguous Edges - Review These
- `Fluxo de desligamento (inatividade e inadequacao)` → `Protecao da indicacao por 180 dias`  [AMBIGUOUS]
  specs/002-evolucao-metodo-octo/spec.md · relation: conceptually_related_to

## Knowledge Gaps
- **60 isolated node(s):** `RFC-6716`, `DATABASE_URL`, `@playwright/mcp`, `@upstash/context7-mcp`, `Fluxo do parceiro no cruzamento (aceite, extrairDaPlanilha, Edge Function)` (+55 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1242 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **34 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `cn()` connect `cn` to `ErroCarga`, `FormularioCadastro.tsx`, `rotulo`, `Button`, `Detalhe.tsx`, `data`, `empresa/dados.ts`, `react`, `FichaCliente.tsx`, `DialogContent`, `FormularioEmpresa`, `Pedido.tsx`, `LandingCliente.tsx`, `Pedido.tsx`, `tema.ts`, `Input`, `oportunidades/dados.ts`, `AbaLinhaTempo.tsx`, `diagnostico360.ts`, `Campos.tsx`, `Estado`, `Leitor.tsx`, `landing/Parceiros.tsx`, `ParceiroLayout.tsx`, `Campanhas.tsx`, `jornada/dados.ts`, `Formulario.tsx`, `Clientes.tsx`, `gestao/formato.ts`, `Mensagens.tsx`, `Componentes.tsx`, `formacao/dados.ts`, `parceiro/Inicio.tsx`, `catalogo/dados.ts`, `Reavaliacao.tsx`, `diagnostico.ts`, `Pecas.tsx`, `parceiros/dados.ts`, `Plano.tsx`, `Resultados.tsx`, `Selos.tsx`, `react-router-dom`, `BlocoMetas.tsx`, `Empresas.tsx`, `Cabecalho`, `PorEmpresa.tsx`, `Dados.tsx`, `hub/Inicio.tsx`, `chart.tsx`, `hojeISO`, `Guia.tsx`, `Bolha.tsx`, `AutoavaliacaoTela.tsx`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Are the 97 inferred relationships involving `toastErro()` (e.g. with `CicloCard()` and `EventoFinalDialog()`) actually correct?**
  _`toastErro()` has 97 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-6716`, `DATABASE_URL`, `@playwright/mcp` to the rest of the system?**
  _60 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `ErroCarga` be split into smaller, more focused modules?**
  _Cohesion score 0.059751735745844727 - nodes in this community are weakly interconnected._
- **Why does `Button` connect `Button` to `ErroCarga`, `FormularioCadastro.tsx`, `rotulo`, `Detalhe.tsx`, `data`, `empresa/dados.ts`, `react`, `cn`, `FichaCliente.tsx`, `api.ts`, `DialogContent`, `Rotas do App`, `FormularioEmpresa`, `Pedido.tsx`, `LandingCliente.tsx`, `Pedido.tsx`, `parceiro/Trilha.tsx`, `Input`, `oportunidades/dados.ts`, `AbaLinhaTempo.tsx`, `diagnostico360.ts`, `Campos.tsx`, `CategoriasParceiro`, `landing/Parceiros.tsx`, `ParceiroLayout.tsx`, `Formulario.tsx`, `Campanhas.tsx`, `jornada/dados.ts`, `Mensagens.tsx`, `Clientes.tsx`, `Componentes.tsx`, `formacao/dados.ts`, `parceiro/Inicio.tsx`, `catalogo/dados.ts`, `Reavaliacao.tsx`, `diagnostico.ts`, `Pecas.tsx`, `Plano.tsx`, `Selos.tsx`, `react-router-dom`, `Empresas.tsx`, `Cabecalho`, `PorEmpresa.tsx`, `contrato.ts`, `hub/Inicio.tsx`, `hojeISO`, `ok`, `Guia.tsx`, `oggOpus.ts`, `certificado.ts`, `AutoavaliacaoTela.tsx`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._
- **Should `rotulos.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05507246376811594 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Fluxo de desligamento (inatividade e inadequacao)` and `Protecao da indicacao por 180 dias`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._