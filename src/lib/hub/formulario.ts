// Formulário guiado da empresa fora do perfil da reunião (11/12/2026): os 8 blocos do antigo Planejador do Wise Hub,
// em 9 passos curtos, mais a Matriz 5x5 e a criação da conta. Cada passo salva sozinho (formulario_cliente_salvar).
// O Wise Score (7 pilares com verificações de peso) vem do Hub e serve para o plano por regras e para a tela da empresa.

export type TipoCampo = "texto" | "longo" | "dinheiro" | "percentual" | "numero" | "simnao" | "opcoes";
export type Campo = {
  chave: string;
  rotulo: string;
  tipo: TipoCampo;
  ajuda?: string;
  exemplo?: string;
  opcoes?: { valor: string; rotulo: string }[];
};
export type Bloco = "geral" | "comercial" | "estrutura" | "marketing" | "crm" | "gestao" | "processo" | "pessoas";
export type Passo = { id: string; bloco: Bloco; titulo: string; pergunta: string; campos: Campo[] };
export type Formulario = Partial<Record<Bloco, Record<string, unknown>>> & { matriz?: Record<string, number> };

export const PASSOS: Passo[] = [
  {
    id: "empresa", bloco: "geral", titulo: "Sua empresa", pergunta: "Quem é a empresa e quem cuida do plano?",
    campos: [
      { chave: "empresa", rotulo: "Nome da empresa", tipo: "texto" },
      { chave: "segmento", rotulo: "Segmento", tipo: "texto", exemplo: "Ex.: distribuidora de alimentos" },
      { chave: "cnpj", rotulo: "CNPJ", tipo: "texto", exemplo: "00.000.000/0000-00", ajuda: "Opcional. Ajuda a Wise a achar a empresa se você falar com o parceiro." },
      { chave: "cidade", rotulo: "Cidade e estado", tipo: "texto", exemplo: "Ex.: Maringá, PR" },
      { chave: "responsavel", rotulo: "Quem vai cuidar do plano", tipo: "texto", ajuda: "A pessoa que acompanha as tarefas toda semana." },
    ],
  },
  {
    id: "numeros", bloco: "comercial", titulo: "Números", pergunta: "Quanto a empresa vende hoje e quanto quer vender?",
    campos: [
      { chave: "faturamento_mensal", rotulo: "Faturamento por mês, média dos últimos 3 meses", tipo: "dinheiro" },
      { chave: "meta_mensal", rotulo: "Meta de vendas por mês", tipo: "dinheiro" },
      { chave: "meta_anual", rotulo: "Meta de vendas no ano", tipo: "dinheiro" },
      { chave: "ticket_medio", rotulo: "Valor médio de cada venda", tipo: "dinheiro" },
      { chave: "margem_media", rotulo: "Margem média", tipo: "percentual" },
      { chave: "ciclo_venda_dias", rotulo: "Dias entre o primeiro contato e o fechamento", tipo: "numero", ajuda: "Uma estimativa já ajuda." },
    ],
  },
  {
    id: "mercado", bloco: "comercial", titulo: "Produtos e mercado", pergunta: "O que a empresa vende, para onde e em que época?",
    campos: [
      { chave: "principais_produtos", rotulo: "Principais produtos ou serviços", tipo: "longo" },
      { chave: "produtos_mais_vendidos", rotulo: "Os que mais vendem", tipo: "longo" },
      { chave: "produtos_mais_rentaveis", rotulo: "Os que dão mais margem", tipo: "longo" },
      { chave: "sazonalidade", rotulo: "Meses mais fortes e mais fracos", tipo: "longo" },
      { chave: "capacidade_operacional", rotulo: "Quanto a operação aguenta entregar por mês", tipo: "longo" },
      { chave: "regioes", rotulo: "Regiões atendidas", tipo: "longo" },
    ],
  },
  {
    id: "time", bloco: "estrutura", titulo: "Time de vendas", pergunta: "Quem vende e quem cuida de quem vende?",
    campos: [
      { chave: "qtd_vendedores", rotulo: "Quantas pessoas vendem", tipo: "numero" },
      { chave: "qtd_gestores", rotulo: "Quantas pessoas gerenciam o comercial", tipo: "numero", ajuda: "Conte o dono se é ele quem gerencia." },
      { chave: "tem_sdr", rotulo: "Tem alguém só para prospectar e qualificar (pré-vendas)", tipo: "simnao" },
      { chave: "usa_representantes", rotulo: "Vende por representantes", tipo: "simnao" },
      { chave: "canais_venda", rotulo: "Por onde a empresa vende", tipo: "longo", exemplo: "Ex.: loja, WhatsApp, visitas, site" },
      { chave: "responsabilidades_dono", rotulo: "O que o dono faz no comercial", tipo: "longo" },
      { chave: "responsabilidades_vendedores", rotulo: "O que os vendedores fazem", tipo: "longo" },
      { chave: "dificuldades_time", rotulo: "Maiores dificuldades do time", tipo: "longo" },
    ],
  },
  {
    id: "demanda", bloco: "marketing", titulo: "Novos clientes", pergunta: "De onde vêm os clientes novos?",
    campos: [
      { chave: "canais_aquisicao", rotulo: "Canais que trazem clientes", tipo: "longo", exemplo: "Ex.: indicação, Instagram, feiras" },
      { chave: "volume_leads_mes", rotulo: "Contatos novos por mês", tipo: "numero" },
      { chave: "verba_marketing", rotulo: "Verba de marketing por mês", tipo: "dinheiro" },
      { chave: "campanhas_ativas", rotulo: "Campanhas rodando hoje", tipo: "longo" },
      { chave: "taxa_qualificacao", rotulo: "De cada 100 contatos, quantos têm perfil para comprar", tipo: "percentual" },
      { chave: "origem_melhores_oportunidades", rotulo: "De onde vêm as melhores vendas", tipo: "longo" },
      { chave: "dependencia_indicacao", rotulo: "A maior parte das vendas vem de indicação", tipo: "simnao" },
    ],
  },
  {
    id: "dados", bloco: "crm", titulo: "Registro e números", pergunta: "Onde as vendas ficam registradas e quem olha os números?",
    campos: [
      { chave: "crm_utilizado", rotulo: "Sistema onde as vendas ficam registradas", tipo: "texto", ajuda: "Pode ser planilha. Deixe em branco se não há." },
      { chave: "etapas_funil", rotulo: "Etapas da venda", tipo: "longo", exemplo: "Ex.: contato, visita, proposta, fechamento" },
      { chave: "indicadores_acompanhados", rotulo: "Números acompanhados", tipo: "longo" },
      {
        chave: "confiabilidade_dados", rotulo: "Dá para confiar nesses números", tipo: "opcoes",
        opcoes: [{ valor: "", rotulo: "Não sei" }, { valor: "baixa", rotulo: "Pouco" }, { valor: "media", rotulo: "Em parte" }, { valor: "alta", rotulo: "Sim" }],
      },
      { chave: "frequencia_analise", rotulo: "Com que frequência alguém analisa", tipo: "texto", exemplo: "Ex.: toda segunda-feira" },
      { chave: "taxas_conversao_conhecidas", rotulo: "Sabe quantos contatos viram venda em cada etapa", tipo: "simnao" },
      { chave: "faz_forecast", rotulo: "Faz previsão de vendas do mês", tipo: "simnao" },
    ],
  },
  {
    id: "rotina", bloco: "gestao", titulo: "Rotina de gestão", pergunta: "Como o comercial é acompanhado no dia a dia?",
    campos: [
      { chave: "tem_reuniao_comercial", rotulo: "Tem reunião comercial toda semana", tipo: "simnao" },
      { chave: "frequencia_acompanhamento", rotulo: "Como é o acompanhamento de cada vendedor", tipo: "texto" },
      { chave: "metas_individuais", rotulo: "Cada vendedor tem a sua meta", tipo: "simnao" },
      { chave: "cobranca_atividades", rotulo: "Alguém cobra as atividades (ligações, visitas, propostas)", tipo: "simnao" },
      { chave: "plano_acao_por_vendedor", rotulo: "Cada vendedor tem um plano de ação", tipo: "simnao" },
    ],
  },
  {
    id: "processo", bloco: "processo", titulo: "Jeito de vender", pergunta: "Todos vendem do mesmo jeito?",
    campos: [
      { chave: "tem_playbook", rotulo: "Tem um manual de vendas escrito", tipo: "simnao" },
      { chave: "tem_scripts", rotulo: "Tem roteiros de abordagem e de ligação", tipo: "simnao" },
      { chave: "processo_followup", rotulo: "Como é o retorno a quem não respondeu", tipo: "longo" },
      { chave: "padrao_abordagem", rotulo: "Como é o primeiro contato", tipo: "longo" },
      { chave: "materiais_comerciais", rotulo: "Materiais que o time usa", tipo: "longo", exemplo: "Ex.: catálogo, apresentação, tabela" },
      { chave: "padrao_proposta", rotulo: "As propostas seguem um modelo", tipo: "simnao" },
    ],
  },
  {
    id: "pessoas", bloco: "pessoas", titulo: "Pessoas", pergunta: "Como a empresa contrata e forma quem vende?",
    campos: [
      { chave: "precisa_contratar", rotulo: "Vai contratar alguém para o comercial nos próximos meses", tipo: "simnao" },
      { chave: "perfil_ideal", rotulo: "Perfil de vendedor que dá certo aqui", tipo: "longo" },
      { chave: "processo_seletivo", rotulo: "Como é a seleção", tipo: "longo" },
      { chave: "tem_onboarding", rotulo: "Quem entra recebe um treinamento de início", tipo: "simnao" },
      { chave: "treinamentos", rotulo: "Treinamentos que o time já fez", tipo: "longo" },
      { chave: "dificuldades_comportamentais", rotulo: "Dificuldades de comportamento do time", tipo: "longo" },
      { chave: "maior_gargalo", rotulo: "O que mais trava as vendas hoje", tipo: "longo" },
    ],
  },
];

// Passo da Matriz 5x5 e o da conta vêm depois dos 9 passos acima
export const TOTAL_PASSOS = PASSOS.length + 2;

const temTexto = (v: unknown) => typeof v === "string" && v.trim().length > 0;
const positivo = (v: unknown) => typeof v === "number" && v > 0;
const sim = (v: unknown) => v === true;

type Check = { id: string; rotulo: string; peso: number; ok: boolean };
export type PilarScore = { chave: string; nome: string; curto: string; nota: number; checks: Check[] };
export type WiseScore = { pilares: PilarScore[]; nota: number; maturidade: "baixa" | "media" | "alta" };

// Wise Score do Hub: 7 pilares, cada um com verificações de peso; nota de 0 a 100 por pilar e a média
export function wiseScore(f: Formulario): WiseScore {
  const g = (b: Bloco) => (f[b] ?? {}) as Record<string, unknown>;
  const c = (id: string, rotulo: string, peso: number, ok: boolean): Check => ({ id, rotulo, peso, ok: !!ok });
  const [geral, com, est, mkt, crm, ges, pro, pes] = (["geral", "comercial", "estrutura", "marketing", "crm", "gestao", "processo", "pessoas"] as Bloco[]).map(g);
  void geral;
  const defs: { chave: string; nome: string; curto: string; checks: Check[] }[] = [
    { chave: "gestao", nome: "Gestão e rotina comercial", curto: "Gestão", checks: [
      c("reuniao", "Reunião comercial toda semana", 3, sim(ges.tem_reuniao_comercial)),
      c("metas_ind", "Meta para cada vendedor", 2, sim(ges.metas_individuais)),
      c("cobranca", "Cobrança das atividades", 2, sim(ges.cobranca_atividades)),
      c("plano_vend", "Plano de ação por vendedor", 2, sim(ges.plano_acao_por_vendedor)),
      c("freq", "Acompanhamento com frequência definida", 1, temTexto(ges.frequencia_acompanhamento)),
      c("gestor", "Alguém dedicado a gerenciar o comercial", 2, positivo(est.qtd_gestores)),
    ] },
    { chave: "crm", nome: "Registro, funil e números", curto: "Números", checks: [
      c("crm", "Vendas registradas num sistema", 3, temTexto(crm.crm_utilizado)),
      c("etapas", "Etapas da venda definidas", 2, temTexto(crm.etapas_funil)),
      c("indicadores", "Números acompanhados", 2, temTexto(crm.indicadores_acompanhados)),
      c("conversao", "Conhece a conversão de cada etapa", 3, sim(crm.taxas_conversao_conhecidas)),
      c("forecast", "Faz previsão de vendas do mês", 3, sim(crm.faz_forecast)),
      c("dados", "Números confiáveis", 2, crm.confiabilidade_dados === "alta"),
    ] },
    { chave: "processo", nome: "Processo de venda", curto: "Processo", checks: [
      c("playbook", "Manual de vendas escrito", 3, sim(pro.tem_playbook)),
      c("scripts", "Roteiros de abordagem", 2, sim(pro.tem_scripts)),
      c("followup", "Retorno a quem não respondeu definido", 3, temTexto(pro.processo_followup)),
      c("abordagem", "Primeiro contato padronizado", 2, temTexto(pro.padrao_abordagem)),
      c("proposta", "Propostas num modelo", 2, sim(pro.padrao_proposta)),
      c("materiais", "Materiais de venda", 1, temTexto(pro.materiais_comerciais)),
    ] },
    { chave: "pessoas", nome: "Contratação e treinamento", curto: "Pessoas", checks: [
      c("perfil", "Perfil de vendedor definido", 2, temTexto(pes.perfil_ideal)),
      c("seletivo", "Seleção estruturada", 2, temTexto(pes.processo_seletivo)),
      c("onboarding", "Treinamento de início", 3, sim(pes.tem_onboarding)),
      c("treino", "Treinamentos recorrentes", 2, temTexto(pes.treinamentos)),
      c("time", "Time de vendas dimensionado", 1, positivo(est.qtd_vendedores)),
    ] },
    { chave: "metas", nome: "Metas e planejamento", curto: "Metas", checks: [
      c("meta_mes", "Meta mensal", 3, positivo(com.meta_mensal)),
      c("meta_ano", "Meta anual", 2, positivo(com.meta_anual)),
      c("ticket", "Valor médio da venda conhecido", 2, positivo(com.ticket_medio)),
      c("margem", "Margem conhecida", 1, positivo(com.margem_media)),
      c("ciclo", "Tempo de venda conhecido", 2, positivo(com.ciclo_venda_dias)),
      c("desdobra", "Meta dividida por vendedor", 2, sim(ges.metas_individuais)),
    ] },
    { chave: "marketing", nome: "Novos clientes e canais", curto: "Demanda", checks: [
      c("canais", "Canais que trazem clientes mapeados", 2, temTexto(mkt.canais_aquisicao)),
      c("leads", "Contatos novos medidos", 2, positivo(mkt.volume_leads_mes)),
      c("verba", "Verba de marketing definida", 1, positivo(mkt.verba_marketing)),
      c("qualif", "Sabe quantos contatos têm perfil", 2, positivo(mkt.taxa_qualificacao)),
      c("origem", "Sabe de onde vêm as melhores vendas", 2, temTexto(mkt.origem_melhores_oportunidades)),
      c("diversif", "Não depende só de indicação", 3, !sim(mkt.dependencia_indicacao)),
      c("sdr", "Tem pré-vendas", 2, sim(est.tem_sdr)),
    ] },
    { chave: "execucao", nome: "Execução e melhoria", curto: "Execução", checks: [
      c("freq_analise", "Análise dos números com frequência", 2, temTexto(crm.frequencia_analise)),
      c("gargalo", "Maior trava identificada", 2, temTexto(pes.maior_gargalo)),
      c("dificuldades", "Dificuldades do time mapeadas", 1, temTexto(est.dificuldades_time)),
      c("capacidade", "Capacidade de entrega conhecida", 1, temTexto(com.capacidade_operacional)),
      c("sazonalidade", "Meses fortes e fracos mapeados", 1, temTexto(com.sazonalidade)),
      c("rotina", "Rotina de correção (reunião e cobrança)", 3, sim(ges.tem_reuniao_comercial) && sim(ges.cobranca_atividades)),
    ] },
  ];
  const pilares = defs.map((d) => {
    const total = d.checks.reduce((s, x) => s + x.peso, 0);
    const pts = d.checks.reduce((s, x) => s + (x.ok ? x.peso : 0), 0);
    return { chave: d.chave, nome: d.nome, curto: d.curto, nota: total ? Math.round((pts / total) * 100) : 0, checks: d.checks };
  });
  const nota = Math.round(pilares.reduce((s, p) => s + p.nota, 0) / pilares.length);
  return { pilares, nota, maturidade: nota < 35 ? "baixa" : nota < 70 ? "media" : "alta" };
}

export const ROTULO_MATURIDADE = { baixa: "Maturidade baixa", media: "Maturidade média", alta: "Maturidade alta" } as const;
