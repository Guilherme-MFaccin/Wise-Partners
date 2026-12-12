// Plano por regras (11/12/2026): o plano de 3 meses da empresa fora do perfil quando a IA não está ligada ou falha.
// Parte do Wise Score do antigo Hub (7 pilares com verificações de peso, a mesma conta de src/lib/hub/formulario.ts:
// mude as duas juntas). Os 3 pilares mais fracos viram os 3 meses; cada verificação que falhou vira uma ação.

type F = Record<string, Record<string, unknown> | undefined>;
type Check = { id: string; peso: number; ok: boolean };
type Pilar = { chave: string; nome: string; curto: string; nota: number; checks: Check[] };

const temTexto = (v: unknown) => typeof v === "string" && v.trim().length > 0;
const positivo = (v: unknown) => typeof v === "number" && v > 0;
const sim = (v: unknown) => v === true;

export function wiseScore(f: F): { pilares: Pilar[]; nota: number } {
  const g = (b: string) => (f[b] ?? {}) as Record<string, unknown>;
  const [com, est, mkt, crm, ges, pro, pes] = ["comercial", "estrutura", "marketing", "crm", "gestao", "processo", "pessoas"].map(g);
  const c = (id: string, peso: number, ok: boolean): Check => ({ id, peso, ok: !!ok });
  const defs = [
    { chave: "gestao", nome: "Gestão e rotina comercial", curto: "Gestão", checks: [
      c("reuniao", 3, sim(ges.tem_reuniao_comercial)), c("metas_ind", 2, sim(ges.metas_individuais)), c("cobranca", 2, sim(ges.cobranca_atividades)),
      c("plano_vend", 2, sim(ges.plano_acao_por_vendedor)), c("freq", 1, temTexto(ges.frequencia_acompanhamento)), c("gestor", 2, positivo(est.qtd_gestores))] },
    { chave: "crm", nome: "Registro, funil e números", curto: "Números", checks: [
      c("crm", 3, temTexto(crm.crm_utilizado)), c("etapas", 2, temTexto(crm.etapas_funil)), c("indicadores", 2, temTexto(crm.indicadores_acompanhados)),
      c("conversao", 3, sim(crm.taxas_conversao_conhecidas)), c("forecast", 3, sim(crm.faz_forecast)), c("dados", 2, crm.confiabilidade_dados === "alta")] },
    { chave: "processo", nome: "Processo de venda", curto: "Processo", checks: [
      c("playbook", 3, sim(pro.tem_playbook)), c("scripts", 2, sim(pro.tem_scripts)), c("followup", 3, temTexto(pro.processo_followup)),
      c("abordagem", 2, temTexto(pro.padrao_abordagem)), c("proposta", 2, sim(pro.padrao_proposta)), c("materiais", 1, temTexto(pro.materiais_comerciais))] },
    { chave: "pessoas", nome: "Contratação e treinamento", curto: "Pessoas", checks: [
      c("perfil", 2, temTexto(pes.perfil_ideal)), c("seletivo", 2, temTexto(pes.processo_seletivo)), c("onboarding", 3, sim(pes.tem_onboarding)),
      c("treino", 2, temTexto(pes.treinamentos)), c("time", 1, positivo(est.qtd_vendedores))] },
    { chave: "metas", nome: "Metas e planejamento", curto: "Metas", checks: [
      c("meta_mes", 3, positivo(com.meta_mensal)), c("meta_ano", 2, positivo(com.meta_anual)), c("ticket", 2, positivo(com.ticket_medio)),
      c("margem", 1, positivo(com.margem_media)), c("ciclo", 2, positivo(com.ciclo_venda_dias)), c("desdobra", 2, sim(ges.metas_individuais))] },
    { chave: "marketing", nome: "Novos clientes e canais", curto: "Demanda", checks: [
      c("canais", 2, temTexto(mkt.canais_aquisicao)), c("leads", 2, positivo(mkt.volume_leads_mes)), c("verba", 1, positivo(mkt.verba_marketing)),
      c("qualif", 2, positivo(mkt.taxa_qualificacao)), c("origem", 2, temTexto(mkt.origem_melhores_oportunidades)),
      c("diversif", 3, !sim(mkt.dependencia_indicacao)), c("sdr", 2, sim(est.tem_sdr))] },
    { chave: "execucao", nome: "Execução e melhoria", curto: "Execução", checks: [
      c("freq_analise", 2, temTexto(crm.frequencia_analise)), c("gargalo", 2, temTexto(pes.maior_gargalo)), c("dificuldades", 1, temTexto(est.dificuldades_time)),
      c("capacidade", 1, temTexto(com.capacidade_operacional)), c("sazonalidade", 1, temTexto(com.sazonalidade)),
      c("rotina", 3, sim(ges.tem_reuniao_comercial) && sim(ges.cobranca_atividades))] },
  ];
  const pilares = defs.map((d) => {
    const total = d.checks.reduce((s, x) => s + x.peso, 0);
    const pts = d.checks.reduce((s, x) => s + (x.ok ? x.peso : 0), 0);
    return { ...d, nota: total ? Math.round((pts / total) * 100) : 0 };
  });
  return { pilares, nota: Math.round(pilares.reduce((s, p) => s + p.nota, 0) / pilares.length) };
}

// [título, o que produzir, critério de pronto, cargo, esforço, horas]
type Modelo = [string, string, string, string, "baixo" | "medio" | "alto", number];
const G = "Gestor comercial", S = "Sócio";
const ACOES: Record<string, Modelo> = {
  reuniao: ["Criar a reunião comercial semanal", "Pauta fixa de 30 minutos com os números da semana, os negócios travados e os combinados.", "Duas reuniões seguidas feitas, com os combinados anotados.", G, "baixo", 3],
  metas_ind: ["Definir a meta de cada vendedor", "Meta do mês dividida por vendedor, com o número de propostas que cada um precisa fazer.", "Cada vendedor sabe a própria meta e ela está escrita.", S, "medio", 4],
  cobranca: ["Combinar as atividades mínimas da semana", "Lista de atividades por vendedor (contatos, visitas, propostas) com a quantidade mínima.", "A lista é conferida na reunião semanal.", G, "baixo", 2],
  plano_vend: ["Montar um plano de ação por vendedor", "Uma página por vendedor com 3 pontos a melhorar e o que fazer em cada um.", "Planos revisados com cada vendedor.", G, "medio", 4],
  freq: ["Fixar a conversa individual com cada vendedor", "Agenda quinzenal de conversa individual, com os números de cada um.", "Primeira rodada de conversas feita.", G, "baixo", 2],
  gestor: ["Definir quem gerencia o comercial", "Nome do responsável e as tarefas de gestão que ele assume toda semana.", "Responsável comunicado ao time.", S, "baixo", 2],
  crm: ["Registrar todas as vendas num só lugar", "Planilha ou sistema com cada negociação, etapa, valor e data do próximo passo.", "Todas as negociações abertas estão registradas.", G, "medio", 6],
  etapas: ["Desenhar as etapas da venda", "Lista de 4 a 6 etapas, com o que precisa acontecer para passar de uma para a outra.", "Etapas aplicadas no registro das vendas.", G, "baixo", 3],
  indicadores: ["Escolher os números da semana", "Painel simples com contatos novos, propostas, vendas e valor vendido.", "Painel atualizado por 2 semanas seguidas.", G, "medio", 4],
  conversao: ["Medir a conversão de cada etapa", "Conta de quantos negócios passam de uma etapa para a outra no último mês.", "Taxas por etapa calculadas e mostradas na reunião.", G, "medio", 4],
  forecast: ["Fazer a previsão de vendas do mês", "Lista dos negócios que devem fechar no mês, com valor e chance de fechar.", "Previsão revisada toda semana e comparada com o realizado.", G, "medio", 3],
  dados: ["Conferir a qualidade dos números", "Revisão dos registros do último mês, corrigindo valores e etapas.", "Nenhuma negociação aberta com campo vazio.", G, "baixo", 3],
  playbook: ["Escrever o manual de vendas", "Documento curto com cliente ideal, oferta, etapas, perguntas e respostas às objeções mais comuns.", "Manual lido e aprovado pelo time.", G, "alto", 10],
  scripts: ["Escrever os roteiros de abordagem", "Roteiro do primeiro contato e da ligação de retorno.", "Roteiros usados pelo time por uma semana.", G, "medio", 4],
  followup: ["Definir o retorno a quem não respondeu", "Sequência de 3 a 5 contatos, com o prazo e o canal de cada um.", "Sequência aplicada a todas as propostas abertas.", G, "baixo", 3],
  abordagem: ["Padronizar o primeiro contato", "Modelo de mensagem e de ligação para contatos novos.", "Modelo usado por todos os vendedores.", G, "baixo", 2],
  proposta: ["Criar o modelo de proposta", "Proposta padrão com o problema do cliente, a solução, o valor, o prazo e os próximos passos.", "Todas as propostas novas saem no modelo.", G, "medio", 4],
  materiais: ["Organizar os materiais de venda", "Pasta única com catálogo, apresentação e tabela atualizados.", "O time usa só os materiais da pasta.", G, "baixo", 3],
  perfil: ["Definir o perfil do vendedor que dá certo", "Descrição do perfil com experiência, comportamentos e o que não aceitar.", "Perfil aprovado pelos sócios.", S, "baixo", 2],
  seletivo: ["Montar o processo de seleção", "Etapas da seleção, perguntas da entrevista e um teste prático.", "Processo pronto para a próxima vaga.", S, "medio", 4],
  onboarding: ["Criar o treinamento de início", "Roteiro das 2 primeiras semanas de quem entra, com o que aprender e quem ensina.", "Roteiro pronto e revisado pelo gestor.", G, "medio", 5],
  treino: ["Marcar treinamentos recorrentes", "Calendário mensal de treinamento, com tema e responsável.", "Primeiro treinamento do calendário feito.", G, "baixo", 2],
  time: ["Dimensionar o time de vendas", "Conta de quantas vendas cada vendedor faz por mês e de quantos vendedores a meta pede.", "Conta revisada com os sócios.", S, "medio", 3],
  meta_mes: ["Definir a meta de vendas do mês", "Meta mensal ligada ao faturamento desejado e à capacidade de entrega.", "Meta escrita e comunicada ao time.", S, "baixo", 2],
  meta_ano: ["Definir a meta do ano", "Meta anual dividida por mês, considerando os meses fortes e fracos.", "Meta anual aprovada pelos sócios.", S, "medio", 4],
  ticket: ["Calcular o valor médio de cada venda", "Valor vendido dividido pelo número de vendas dos últimos 3 meses.", "Valor calculado e usado na conta das metas.", G, "baixo", 1],
  margem: ["Calcular a margem média", "Margem dos principais produtos ou serviços.", "Margens conferidas com o financeiro.", S, "medio", 3],
  ciclo: ["Medir o tempo de venda", "Dias entre o primeiro contato e o fechamento nas últimas 10 vendas.", "Tempo médio calculado.", G, "baixo", 2],
  desdobra: ["Dividir a meta por vendedor", "Meta do mês dividida por vendedor, com o número de propostas que cada um precisa fazer.", "Cada vendedor sabe a própria meta e ela está escrita.", S, "medio", 4],
  canais: ["Mapear os canais que trazem clientes", "Lista dos canais, com quantos contatos e vendas cada um trouxe nos últimos 3 meses.", "Lista conferida com o registro das vendas.", G, "baixo", 3],
  leads: ["Contar os contatos novos", "Registro semanal de quantos contatos novos chegam e por qual canal.", "Quatro semanas registradas.", G, "baixo", 2],
  verba: ["Definir a verba de marketing", "Valor mensal, onde ele vai ser investido e o retorno esperado.", "Verba aprovada pelos sócios.", S, "baixo", 2],
  qualif: ["Definir o cliente com perfil para comprar", "Critérios que mostram se o contato tem perfil para comprar.", "Critérios aplicados aos contatos da semana.", G, "baixo", 3],
  origem: ["Descobrir de onde vêm as melhores vendas", "Origem das 20 últimas vendas, com o valor de cada uma.", "Análise mostrada na reunião.", G, "baixo", 2],
  diversif: ["Criar um canal além da indicação", "Um canal novo de contatos (prospecção ativa, conteúdo ou parcerias) com meta semanal.", "Canal rodando por 4 semanas, com os números.", S, "alto", 8],
  sdr: ["Separar o tempo de prospectar", "Rotina de prospecção com responsável e horário fixo na semana.", "Rotina cumprida por 2 semanas.", G, "medio", 4],
  freq_analise: ["Fixar o dia de olhar os números", "Dia e horário fixos para a análise, com os números que vão ser vistos.", "Três análises feitas na data.", G, "baixo", 1],
  gargalo: ["Nomear o que mais trava as vendas", "Uma frase com o maior problema e 3 causas prováveis.", "Problema validado com o time.", S, "baixo", 2],
  dificuldades: ["Ouvir as dificuldades do time", "Lista das 5 maiores dificuldades citadas pelos vendedores.", "Lista discutida na reunião.", G, "baixo", 2],
  capacidade: ["Medir quanto a operação entrega", "Quantidade máxima de pedidos ou atendimentos por mês sem perder qualidade.", "Número conferido com a operação.", S, "baixo", 2],
  sazonalidade: ["Mapear os meses fortes e fracos", "Vendas mês a mês do último ano, marcando os picos e as quedas.", "Mapa usado na meta do ano.", G, "baixo", 2],
  rotina: ["Ligar a reunião semanal aos números", "Reunião que abre com o painel da semana e fecha com 3 combinados.", "Quatro reuniões seguidas nesse formato.", G, "baixo", 2],
};
// Aula do catálogo para cada pilar (códigos do Anexo A do prompt de planejamento)
const AULA: Record<string, string> = { gestao: "A11", crm: "A06", processo: "A04", pessoas: "A12", metas: "A02", marketing: "A07", execucao: "A10" };
const POR_QUE: Record<string, string> = {
  gestao: "Sem rotina de gestão, o que se combina não vira hábito e cada vendedor trabalha do próprio jeito.",
  crm: "Sem registro e sem números, não dá para saber onde as vendas se perdem nem prever o mês.",
  processo: "Sem um jeito de vender escrito, o resultado depende de quem atende e não se repete.",
  pessoas: "Sem perfil, seleção e treinamento de início, cada contratação demora a vender e pode não dar certo.",
  metas: "Sem metas ligadas à capacidade e aos números da venda, o time não sabe quanto precisa fazer por semana.",
  marketing: "Sem canais medidos e variados, a empresa depende do que chega e não controla o volume de vendas.",
  execucao: "Sem um momento fixo para olhar os números e corrigir, os problemas aparecem tarde.",
};

const iso = (d: Date) => d.toISOString().slice(0, 10);
function somaDias(base: string, dias: number) {
  const d = new Date(base + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + dias);
  return iso(d);
}
function diaUtil(data: string) {
  const d = new Date(data + "T12:00:00Z");
  const s = d.getUTCDay();
  if (s === 6) d.setUTCDate(d.getUTCDate() - 1);
  if (s === 0) d.setUTCDate(d.getUTCDate() - 2);
  return iso(d);
}
const brl = (v: unknown) => typeof v === "number" ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }) : null;

export function planoPorRegras(entrada: {
  formulario: F; empresa: string; parceiro: string | null; hoje: string; aulas: Map<string, string>;
}) {
  const { formulario: f, empresa, parceiro, hoje, aulas } = entrada;
  const score = wiseScore(f);
  const ordem = [...score.pilares].sort((a, b) => a.nota - b.nota);
  const comFalha = ordem.filter((p) => p.checks.some((c) => !c.ok));
  const escolhidos = (comFalha.length ? comFalha : ordem).slice(0, 3);
  const inicio = hoje;
  const fim = somaDias(inicio, 90);
  const usados = new Set<string>();

  const roteiro = escolhidos.map((p, i) => {
    const mes = i + 1;
    const ini = somaDias(inicio, i * 30);
    const falhas = p.checks.filter((c) => !c.ok).sort((a, b) => b.peso - a.peso).slice(0, 4);
    const aula = aulas.has(AULA[p.chave]) ? AULA[p.chave] : null;
    const acoes = falhas
      .filter((c) => ACOES[c.id] && !usados.has(ACOES[c.id][0]) && usados.add(ACOES[c.id][0]))
      .map((c, k, lista) => {
        const [titulo, produzir, pronto, cargo, esforco, horas] = ACOES[c.id];
        return {
          id: `M${mes}.${k + 1}`, titulo, o_que_produzir: produzir, responsavel_cargo: cargo,
          prazo: diaUtil(somaDias(ini, Math.round(((k + 1) * 27) / lista.length))), esforco, horas_estimadas: horas, criterio_pronto: pronto,
          aula: k === 0 ? aula : null, sem_aula_no_catalogo: k === 0 && !aula, pilar: p.curto, prioridade: k + 1, depende_de: [] as string[],
        };
      });
    return {
      mes, inicio: ini, fim: somaDias(ini, 29), tema: p.nome,
      objetivo_de_negocio: POR_QUE[p.chave],
      frentes: [{ nome: p.nome, acoes }],
      ritual: mes === 1 ? "Reunião comercial semanal de 30 minutos." : "Reunião comercial semanal, abrindo com os números.",
      indicadores_saida: acoes.map((a) => a.criterio_pronto),
    };
  });

  const com = (f.comercial ?? {}) as Record<string, unknown>;
  const fat = brl(com.faturamento_mensal), meta = brl(com.meta_mensal);
  const limita = escolhidos[0]?.curto ?? null;
  const ausentes: { dado: string; por_que_importa: string; onde_buscar: string }[] = [];
  if (!(typeof com.ticket_medio === "number")) ausentes.push({ dado: "Valor médio de cada venda", por_que_importa: "Liga a meta ao número de vendas.", onde_buscar: "Vendas dos últimos 3 meses." });
  if (!(typeof com.ciclo_venda_dias === "number")) ausentes.push({ dado: "Tempo de venda", por_que_importa: "Mostra quando o esforço de hoje vira dinheiro.", onde_buscar: "Datas do primeiro contato e do fechamento." });
  if (!(typeof com.meta_mensal === "number")) ausentes.push({ dado: "Meta de vendas do mês", por_que_importa: "Sem ela não há como medir o avanço.", onde_buscar: "Decisão dos sócios." });

  return {
    capa: {
      titulo: "Plano de ação de 3 meses", cliente: empresa, parceiro: parceiro ?? undefined,
      assinatura: parceiro ? `Wise Makers em parceria com ${parceiro}` : "Wise Makers",
      metodologia: "Formulário guiado e Matriz de Governança Comercial 5x5", inicio_plano: inicio, fim_plano: fim,
    },
    como_ler: "Cada mês tem um tema e poucas ações. Cada ação já está na sua lista de tarefas, com prazo e o que entregar. Troque o cargo pelo nome de quem vai fazer.",
    sumario_executivo: {
      texto: [
        `A nota geral da empresa no Wise Score é ${score.nota} de 100.`,
        limita ? `O pilar que mais segura as vendas hoje é ${limita}.` : "",
        fat && meta ? `A empresa fatura em média ${fat} por mês e quer chegar a ${meta}.` : fat ? `A empresa fatura em média ${fat} por mês.` : "",
        "Os 3 meses atacam os pilares mais fracos, um por mês.",
      ].filter(Boolean).join(" "),
      estagio: score.nota < 35 ? "Inicial" : score.nota < 70 ? "Em estruturação" : "Estruturado",
      o_que_os_3_meses_resolvem: escolhidos.map((p) => p.nome).join(", ") + ".",
    },
    pilares: {
      radar: score.pilares.map((p) => ({ pilar: p.curto, nota: p.nota })),
      frase_do_radar: "Nota de 0 a 100 de cada pilar, pelo que a empresa respondeu no formulário.",
      media: score.nota, estagio: score.nota < 35 ? "Inicial" : score.nota < 70 ? "Em estruturação" : "Estruturado", pilar_que_limita: limita ?? undefined,
    },
    prioridades: escolhidos.map((p, i) => ({
      ordem: i + 1, titulo: p.nome, o_que_fazer: roteiro[i]?.frentes[0].acoes.map((a) => a.titulo).join("; ") + ".",
      justificativa_da_ordem: i === 0 ? "É o pilar com a menor nota." : "Vem em seguida pela nota e porque depende do mês anterior.",
      se_nao_fizer: POR_QUE[p.chave],
    })),
    roteiro,
    depois_do_horizonte: ordem.slice(3).filter((p) => p.nota < 70).map((p) => ({ frente: p.nome, por_que_depois: "Nota baixa, mas depende dos pilares dos 3 primeiros meses." })),
    trilha_aulas: roteiro.flatMap((m) => m.frentes[0].acoes.filter((a) => a.aula).map((a, k) => ({
      ordem: m.mes * 10 + k, codigo: a.aula!, titulo: aulas.get(a.aula!) ?? a.aula!, mes: m.mes, quem_assiste: "Sócios e gestor comercial",
      por_que_agora: `Prepara a ação ${a.titulo.toLowerCase()}.`, entregavel: a.o_que_produzir, acao_ligada: a.id,
    }))),
    indicadores: { tabela: [
      { indicador: "Vendas no mês", formula: "Soma do valor vendido no mês", linha_base: typeof com.faturamento_mensal === "number" ? com.faturamento_mensal : null, unidade: "R$", meta_mes3: typeof com.meta_mensal === "number" ? com.meta_mensal : null, frequencia: "Mensal", responsavel: S },
      { indicador: "Ticket médio", formula: "Receita contratada ÷ número de vendas", linha_base: typeof com.ticket_medio === "number" ? com.ticket_medio : null, unidade: "R$", meta_mes3: null, frequencia: "Mensal", responsavel: G },
      { indicador: "Ciclo de venda", formula: "Mediana de dias entre o primeiro contato e o fechamento", linha_base: typeof com.ciclo_venda_dias === "number" ? com.ciclo_venda_dias : null, unidade: "dias", meta_mes3: null, frequencia: "Mensal", responsavel: G },
      { indicador: "Taxa de fechamento", formula: "Propostas fechadas ÷ propostas apresentadas", linha_base: null, unidade: "%", meta_mes3: null, frequencia: "Semanal", responsavel: G },
    ] },
    rituais: [{ nome: "Reunião comercial semanal", frequencia: "Semanal", objetivo: "Olhar os números, destravar negócios e combinar a semana.", pauta: ["Números da semana", "Negócios travados", "Combinados"], duracao_min: 30, participantes: ["Sócio", G, "Vendedores"] }],
    alertas: [],
    dados_ausentes: { tabela: ausentes },
    acompanhamento: [],
  };
}
