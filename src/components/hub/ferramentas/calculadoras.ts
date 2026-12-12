// As seis calculadoras do antigo Wise Hub (11/12/2026), com as mesmas fórmulas, campos, padrões, cenários e leituras.
// Só o texto foi revisto: português correto e sem travessão. O cálculo acontece na tela; o histórico fica em calculos_empresa.

export type TipoCalculadora =
  | "receita_base"
  | "meta_capacidade"
  | "custo_improdutividade"
  | "previsibilidade_funil"
  | "dependencia_dono"
  | "capacidade_prospeccao";

export type Campo = {
  id: string;
  rotulo: string;
  tipo: "numero" | "moeda" | "percentual";
  padrao: number;
  min?: number;
  max?: number;
  passo?: number;
  dica?: string;
};

export type Item = { rotulo: string; valor: string; dica?: string };
export type Cenario = { rotulo: string; valor: string; nota: string };

export type Resultado = {
  ancora: { rotulo: string; valor: string; legenda: string; numero: number };
  metricas: Item[];
  cenarios: Cenario[];
  leitura: string;
  proximosPassos: string[];
  intensidade: number; // 0 a 1: quanto potencial parado o número indica
};

export type Entradas = Record<string, number>;

export type Calculadora = {
  tipo: TipoCalculadora;
  nome: string;
  resumo: string; // uma linha do que resolve (lista)
  pergunta: string; // subtítulo da tela
  campos: Campo[];
  calcular: (e: Entradas) => Resultado;
};

const fin = (v: number) => (Number.isFinite(v) ? v : 0);
const dinheiro = (v: number) => fin(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const inteiro = (v: number) => Math.round(fin(v)).toLocaleString("pt-BR");
const pct = (v: number) => `${Math.round(fin(v))}%`;
const entre01 = (v: number) => Math.max(0, Math.min(1, v));
function ler(e: Entradas, id: string, padrao = 0) {
  const v = e[id];
  return typeof v === "number" && Number.isFinite(v) ? v : padrao;
}

const receitaBase: Calculadora = {
  tipo: "receita_base",
  nome: "Receita esquecida na base",
  resumo: "Estima quanto a base inativa de clientes ainda pode gerar em 12 meses.",
  pergunta: "Quanto a sua base inativa de clientes ainda pode gerar em 12 meses?",
  campos: [
    { id: "clientes", rotulo: "Total de clientes na base", tipo: "numero", padrao: 500 },
    { id: "inativos", rotulo: "Clientes inativos nos últimos 12 meses", tipo: "numero", padrao: 180 },
    { id: "ticket", rotulo: "Ticket médio por compra", tipo: "moeda", padrao: 3500 },
    { id: "compras", rotulo: "Compras por cliente ao ano", tipo: "numero", padrao: 4 },
    {
      id: "reativacao", rotulo: "Taxa de reativação esperada", tipo: "percentual", padrao: 20, min: 5, max: 60, passo: 5,
      dica: "Percentual da base inativa que você acredita conseguir trazer de volta.",
    },
  ],
  calcular: (e) => {
    const clientes = ler(e, "clientes"), inativos = ler(e, "inativos"), ticket = ler(e, "ticket"), compras = ler(e, "compras");
    const reativacao = ler(e, "reativacao", 20) / 100;
    const parada = inativos * ticket * compras;
    const fatia = clientes > 0 ? inativos / clientes : 0;
    return {
      ancora: {
        rotulo: "Receita parada na base inativa (12 meses)",
        valor: dinheiro(parada),
        numero: parada,
        legenda: `${inteiro(inativos)} clientes sem comprar representam ${pct(fatia * 100)} da sua base.`,
      },
      metricas: [
        { rotulo: "Cenário de reativação escolhido", valor: dinheiro(parada * reativacao) },
        { rotulo: "Receita média por cliente ativo (ano)", valor: dinheiro(ticket * compras) },
        { rotulo: "Participação da base inativa", valor: clientes > 0 ? pct(fatia * 100) : "Sem base informada" },
        { rotulo: "Receita recuperada por mês", valor: dinheiro((parada * reativacao) / 12), dica: "Distribuída ao longo de um ano de trabalho de reativação." },
      ],
      cenarios: [
        { rotulo: "Conservador", valor: dinheiro(parada * 0.1), nota: "10% da base inativa reativada" },
        { rotulo: "Realista", valor: dinheiro(parada * 0.2), nota: "20% da base inativa reativada" },
        { rotulo: "Agressivo", valor: dinheiro(parada * 0.35), nota: "35% com rotina dedicada" },
      ],
      leitura:
        fatia > 0.3
          ? "Mais de um terço da sua base parou de comprar. Isso costuma indicar ausência de rotina de recompra e de responsáveis claros pela carteira. É receita que já foi conquistada e está sendo perdida por falta de gestão."
          : "A base inativa ainda representa uma receita relevante. Estruturar uma rotina de reativação costuma ser o caminho mais rápido de crescimento, porque não depende de gerar novos clientes.",
      proximosPassos: [
        "Segmente a base inativa por potencial de compra, e não por ordem alfabética.",
        "Defina responsáveis e metas de reativação por carteira.",
        "Crie uma cadência de contato com motivo comercial, e não apenas “passando para saber”.",
      ],
      intensidade: entre01(fatia * 2),
    };
  },
};

const metaCapacidade: Calculadora = {
  tipo: "meta_capacidade",
  nome: "Meta e capacidade do time",
  resumo: "Traduz a meta de faturamento em oportunidades e esforço por vendedor.",
  pergunta: "Quantas oportunidades o time precisa abrir para bater a meta do mês?",
  campos: [
    { id: "meta", rotulo: "Meta de faturamento do mês", tipo: "moeda", padrao: 800000 },
    { id: "ticket", rotulo: "Ticket médio por negócio", tipo: "moeda", padrao: 25000 },
    { id: "conversao", rotulo: "Taxa de conversão de oportunidades", tipo: "percentual", padrao: 25, min: 5, max: 80, passo: 5 },
    { id: "vendedores", rotulo: "Vendedores no time", tipo: "numero", padrao: 4 },
  ],
  calcular: (e) => {
    const meta = ler(e, "meta"), ticket = ler(e, "ticket", 1), conv = ler(e, "conversao", 20) / 100;
    const vendedores = Math.max(1, ler(e, "vendedores", 1));
    const negocios = ticket > 0 ? meta / ticket : 0;
    const oport = conv > 0 ? negocios / conv : 0;
    const porSemana = oport / vendedores / 4.3;
    return {
      ancora: {
        rotulo: "Oportunidades necessárias no mês",
        valor: inteiro(Math.ceil(oport)),
        numero: Math.ceil(oport),
        legenda: `Para faturar ${dinheiro(meta)} com ticket de ${dinheiro(ticket)} e ${pct(conv * 100)} de conversão.`,
      },
      metricas: [
        { rotulo: "Negócios fechados necessários", valor: inteiro(Math.ceil(negocios)) },
        { rotulo: "Meta por vendedor", valor: dinheiro(meta / vendedores) },
        { rotulo: "Oportunidades por vendedor", valor: inteiro(Math.ceil(oport / vendedores)) },
        { rotulo: "Oportunidades por vendedor por semana", valor: inteiro(Math.ceil(porSemana)), dica: "Ritmo semanal necessário para sustentar a meta." },
      ],
      cenarios: [
        { rotulo: "Conversão 5 p.p. menor", valor: inteiro(Math.ceil(negocios / Math.max(0.01, conv - 0.05))), nota: "Oportunidades necessárias se a conversão cair" },
        { rotulo: "Conversão atual", valor: inteiro(Math.ceil(oport)), nota: "Cenário informado por você" },
        { rotulo: "Conversão 5 p.p. maior", valor: inteiro(Math.ceil(negocios / Math.min(0.99, conv + 0.05))), nota: "Ganho de eficiência com processo e treinamento" },
      ],
      leitura:
        porSemana > 12
          ? "O ritmo semanal exigido está acima do que um vendedor consultivo costuma sustentar. Normalmente isso indica meta descolada da capacidade instalada: ou o time aumenta, ou a conversão e o ticket melhoram, ou a meta não será batida."
          : "O volume exigido é compatível com um time bem gerido. O risco aqui está na disciplina de geração de oportunidades: sem rotina de prospecção, a meta depende de sorte no fim do mês.",
      proximosPassos: [
        "Compare o número exigido com o volume real de oportunidades dos últimos 3 meses.",
        "Acompanhe as oportunidades criadas por semana, e não apenas as vendas fechadas.",
        "Revise ticket médio e mix antes de simplesmente pedir mais esforço ao time.",
      ],
      intensidade: entre01(porSemana / 15),
    };
  },
};

const custoImprodutividade: Calculadora = {
  tipo: "custo_improdutividade",
  nome: "Custo da improdutividade comercial",
  resumo: "Mostra quanto custa o tempo que o time não dedica a vender.",
  pergunta: "Quanto custa o tempo que o time passa sem vender?",
  campos: [
    { id: "vendedores", rotulo: "Vendedores no time", tipo: "numero", padrao: 5 },
    { id: "custo", rotulo: "Custo mensal médio por vendedor", tipo: "moeda", padrao: 9000 },
    { id: "horas", rotulo: "Horas trabalhadas por semana", tipo: "numero", padrao: 44 },
    {
      id: "tempoVenda", rotulo: "Tempo realmente dedicado a vender", tipo: "percentual", padrao: 40, min: 10, max: 90, passo: 5,
      dica: "O restante vai para tarefas administrativas, retrabalho e deslocamento.",
    },
    { id: "receitaHora", rotulo: "Receita gerada por hora de venda", tipo: "moeda", padrao: 1200 },
  ],
  calcular: (e) => {
    const vendedores = Math.max(1, ler(e, "vendedores", 1)), custo = ler(e, "custo"), horas = ler(e, "horas", 44);
    const dedicacao = ler(e, "tempoVenda", 40) / 100, receitaHora = ler(e, "receitaHora");
    const horasMes = horas * 4.3 * vendedores;
    const perdidas = horasMes * (1 - dedicacao);
    const folha = custo * vendedores * (1 - dedicacao);
    const naoGerada = perdidas * receitaHora;
    return {
      ancora: {
        rotulo: "Receita não gerada por mês",
        valor: dinheiro(naoGerada),
        numero: naoGerada,
        legenda: `${inteiro(perdidas)} horas por mês do time fora da atividade de vender.`,
      },
      metricas: [
        { rotulo: "Custo da folha em tempo improdutivo", valor: dinheiro(folha) },
        { rotulo: "Horas perdidas por vendedor por mês", valor: inteiro(perdidas / vendedores) },
        { rotulo: "Impacto anual estimado", valor: dinheiro(naoGerada * 12) },
        { rotulo: "Tempo efetivo de venda", valor: pct(dedicacao * 100) },
      ],
      cenarios: [
        { rotulo: "5 p.p. a mais de dedicação", valor: dinheiro(horasMes * 0.05 * receitaHora), nota: "Ganho mensal com pequenas melhorias de rotina" },
        { rotulo: "10 p.p. a mais de dedicação", valor: dinheiro(horasMes * 0.1 * receitaHora), nota: "Padronização de processo e apoio administrativo" },
        { rotulo: "20 p.p. a mais de dedicação", valor: dinheiro(horasMes * 0.2 * receitaHora), nota: "Estruturação completa da operação comercial" },
      ],
      leitura:
        dedicacao < 0.5
          ? "Menos da metade do tempo do time está sendo usada para vender. Na prática, você mantém uma equipe comercial pagando por atividades que poderiam ser eliminadas, automatizadas ou redistribuídas."
          : "O time tem uma dedicação razoável, mas cada ponto percentual recuperado se converte diretamente em receita. Ganhos aqui costumam ser mais baratos do que contratar mais vendedores.",
      proximosPassos: [
        "Mapeie as 5 atividades que mais consomem tempo do time fora da venda.",
        "Defina o que pode ser eliminado, automatizado ou passado para o apoio administrativo.",
        "Padronize propostas, acompanhamento e registro no CRM para reduzir retrabalho.",
      ],
      intensidade: entre01(1 - dedicacao),
    };
  },
};

const previsibilidadeFunil: Calculadora = {
  tipo: "previsibilidade_funil",
  nome: "Previsibilidade do funil",
  resumo: "Projeta o faturamento dos próximos 90 dias a partir do funil atual.",
  pergunta: "Quanto o funil de hoje deve faturar nos próximos 90 dias?",
  campos: [
    { id: "oportunidades", rotulo: "Oportunidades abertas hoje", tipo: "numero", padrao: 60 },
    { id: "ticket", rotulo: "Ticket médio por negócio", tipo: "moeda", padrao: 25000 },
    { id: "conversao", rotulo: "Taxa histórica de conversão", tipo: "percentual", padrao: 25, min: 5, max: 80, passo: 5 },
    { id: "ciclo", rotulo: "Ciclo médio de venda (dias)", tipo: "numero", padrao: 45 },
    { id: "novasSemana", rotulo: "Novas oportunidades por semana", tipo: "numero", padrao: 8 },
  ],
  calcular: (e) => {
    const abertas = ler(e, "oportunidades"), ticket = ler(e, "ticket"), conv = ler(e, "conversao", 20) / 100;
    const ciclo = Math.max(1, ler(e, "ciclo", 30)), novasSemana = ler(e, "novasSemana");
    const novas = novasSemana * 13 * Math.min(1, 90 / (ciclo * 2));
    const projetado = (abertas + novas) * conv * ticket;
    const funilHoje = abertas * ticket;
    const meses = ciclo / 30;
    const entradaNova = novasSemana * 13 * conv * ticket;
    return {
      ancora: {
        rotulo: "Faturamento projetado em 90 dias",
        valor: dinheiro(projetado),
        numero: projetado,
        legenda: `${inteiro(abertas)} oportunidades abertas mais ${inteiro(novas)} novas com maturação dentro do período.`,
      },
      metricas: [
        { rotulo: "Valor total do funil hoje", valor: dinheiro(funilHoje) },
        { rotulo: "Negócios previstos no período", valor: inteiro((abertas + novas) * conv) },
        { rotulo: "Média mensal projetada", valor: dinheiro(projetado / 3) },
        { rotulo: "Ciclo de venda em meses", valor: meses.toFixed(1).replace(".", ","), dica: "Tempo médio entre a criação da oportunidade e o fechamento." },
      ],
      cenarios: [
        { rotulo: "Pessimista", valor: dinheiro(projetado * 0.7), nota: "Conversão 30% abaixo do histórico" },
        { rotulo: "Provável", valor: dinheiro(projetado), nota: "Conversão histórica mantida" },
        { rotulo: "Otimista", valor: dinheiro(projetado * 1.3), nota: "Melhora de conversão e de ciclo" },
      ],
      leitura:
        entradaNova < projetado * 0.4
          ? "A projeção depende fortemente do que já está no funil. Sem aumentar a entrada de novas oportunidades, o faturamento cai assim que o estoque atual for consumido. É o padrão clássico de falta de previsibilidade."
          : "A entrada de novas oportunidades sustenta boa parte da projeção, o que é um bom sinal. O próximo passo é reduzir a variação da conversão entre vendedores.",
      proximosPassos: [
        "Reveja se as oportunidades abertas têm data prevista de fechamento realista.",
        "Acompanhe a entrada semanal de oportunidades como indicador principal.",
        "Compare a projeção com o realizado a cada mês para calibrar a conversão.",
      ],
      intensidade: entre01(1 - entradaNova / Math.max(1, projetado)),
    };
  },
};

const dependenciaDono: Calculadora = {
  tipo: "dependencia_dono",
  nome: "Dependência do dono",
  resumo: "Mede o quanto do faturamento ainda passa pelo proprietário.",
  pergunta: "Quanto do faturamento ainda depende do dono?",
  campos: [
    { id: "faturamento", rotulo: "Faturamento mensal", tipo: "moeda", padrao: 900000 },
    {
      id: "participacao", rotulo: "Faturamento que passa pelo dono", tipo: "percentual", padrao: 50, min: 0, max: 100, passo: 5,
      dica: "Negócios em que você participa da negociação ou da decisão final.",
    },
    { id: "horas", rotulo: "Horas semanais do dono no comercial", tipo: "numero", padrao: 20 },
    { id: "clientes", rotulo: "Clientes atendidos diretamente pelo dono", tipo: "numero", padrao: 15 },
    { id: "totalClientes", rotulo: "Total de clientes ativos", tipo: "numero", padrao: 120 },
  ],
  calcular: (e) => {
    const faturamento = ler(e, "faturamento"), part = ler(e, "participacao", 50) / 100, horas = ler(e, "horas");
    const clientes = ler(e, "clientes"), total = Math.max(1, ler(e, "totalClientes", 1));
    const dependente = faturamento * part;
    const carteira = clientes / total;
    const risco = entre01(part * 0.6 + carteira * 0.2 + Math.min(1, horas / 40) * 0.2);
    const nivel = risco > 0.7 ? "Crítico" : risco > 0.45 ? "Atenção" : "Controlado";
    return {
      ancora: {
        rotulo: "Receita mensal dependente do dono",
        valor: dinheiro(dependente),
        numero: dependente,
        legenda: `Nível de risco: ${nivel}, com ${pct(risco * 100)} de dependência ponderada.`,
      },
      metricas: [
        { rotulo: "Receita anual em risco", valor: dinheiro(dependente * 12) },
        { rotulo: "Horas por mês do dono no comercial", valor: inteiro(horas * 4.3) },
        { rotulo: "Carteira atendida pelo dono", valor: pct(carteira * 100) },
        { rotulo: "Nível de dependência", valor: nivel },
      ],
      cenarios: [
        { rotulo: "Transferir 25%", valor: dinheiro(dependente * 0.25), nota: "Receita liberada da agenda do dono" },
        { rotulo: "Transferir 50%", valor: dinheiro(dependente * 0.5), nota: "Cenário de médio prazo com gestor comercial" },
        { rotulo: "Transferir 75%", valor: dinheiro(dependente * 0.75), nota: "Operação estruturada com processo e rotina" },
      ],
      leitura:
        risco > 0.6
          ? "A empresa vende porque o dono vende. Além de limitar o crescimento, isso cria um risco real: férias, doença ou uma nova frente de trabalho reduzem o faturamento imediatamente."
          : "A dependência está em um patamar administrável, mas ainda existe concentração relevante. Transferir carteira exige processo documentado antes de transferir pessoas.",
      proximosPassos: [
        "Liste os clientes que só falam com você e defina um plano de transição.",
        "Documente o processo de venda que você executa de forma intuitiva.",
        "Estabeleça uma rotina de gestão semanal para acompanhar sem ser o executor.",
      ],
      intensidade: risco,
    };
  },
};

const capacidadeProspeccao: Calculadora = {
  tipo: "capacidade_prospeccao",
  nome: "Capacidade de prospecção",
  resumo: "Calcula o esforço semanal de prospecção necessário para bater a meta.",
  pergunta: "Quantos contatos por semana a prospecção precisa fazer para bater a meta?",
  campos: [
    { id: "meta", rotulo: "Meta de faturamento do mês", tipo: "moeda", padrao: 600000 },
    { id: "ticket", rotulo: "Ticket médio por negócio", tipo: "moeda", padrao: 20000 },
    { id: "convReuniao", rotulo: "Contatos que viram reunião", tipo: "percentual", padrao: 15, min: 2, max: 60, passo: 1 },
    { id: "convVenda", rotulo: "Reuniões que viram venda", tipo: "percentual", padrao: 25, min: 5, max: 80, passo: 5 },
    { id: "prospectores", rotulo: "Pessoas dedicadas à prospecção", tipo: "numero", padrao: 2 },
  ],
  calcular: (e) => {
    const meta = ler(e, "meta"), ticket = Math.max(1, ler(e, "ticket", 1));
    const convReuniao = Math.max(0.01, ler(e, "convReuniao", 15) / 100), convVenda = Math.max(0.01, ler(e, "convVenda", 25) / 100);
    const pessoas = Math.max(1, ler(e, "prospectores", 1));
    const vendas = meta / ticket;
    const reunioes = vendas / convVenda;
    const contatos = reunioes / convReuniao;
    const porPessoaSemana = contatos / 4.3 / pessoas;
    return {
      ancora: {
        rotulo: "Contatos necessários por mês",
        valor: inteiro(Math.ceil(contatos)),
        numero: Math.ceil(contatos),
        legenda: `${inteiro(Math.ceil(porPessoaSemana))} contatos por semana para cada pessoa dedicada à prospecção.`,
      },
      metricas: [
        { rotulo: "Reuniões necessárias no mês", valor: inteiro(Math.ceil(reunioes)) },
        { rotulo: "Vendas necessárias no mês", valor: inteiro(Math.ceil(vendas)) },
        { rotulo: "Reuniões por pessoa por semana", valor: inteiro(Math.ceil(reunioes / 4.3 / pessoas)) },
        { rotulo: "Contatos por venda", valor: inteiro(contatos / Math.max(1, vendas)) },
      ],
      cenarios: [
        { rotulo: "Hoje", valor: inteiro(Math.ceil(porPessoaSemana)), nota: "Contatos por semana por pessoa com as taxas atuais" },
        { rotulo: "Abordagem melhor", valor: inteiro(Math.ceil(contatos / 1.3 / 4.3 / pessoas)), nota: "30% mais contatos convertidos em reunião" },
        { rotulo: "Abordagem e fechamento", valor: inteiro(Math.ceil(contatos / 1.6 / 4.3 / pessoas)), nota: "Melhoria conjunta de abordagem e conversão" },
      ],
      leitura:
        porPessoaSemana > 60
          ? "O volume exigido é alto demais para ser feito de forma consultiva. Sem melhorar a qualidade da lista e da abordagem, a prospecção vira volume vazio e o time desiste em poucas semanas."
          : "O volume exigido é executável com rotina e disciplina. O ponto de atenção é garantir que a prospecção aconteça em horários protegidos na agenda, e não no tempo que sobra.",
      proximosPassos: [
        "Defina o perfil de cliente ideal antes de aumentar o volume de contatos.",
        "Bloqueie horários fixos de prospecção na agenda do time.",
        "Acompanhe contatos, reuniões e vendas como três indicadores separados.",
      ],
      intensidade: entre01(porPessoaSemana / 80),
    };
  },
};

export const CALCULADORAS: Calculadora[] = [
  receitaBase, metaCapacidade, custoImprodutividade, previsibilidadeFunil, dependenciaDono, capacidadeProspeccao,
];

export function calculadoraPorTipo(tipo: string | undefined): Calculadora | undefined {
  return CALCULADORAS.find((c) => c.tipo === tipo);
}

export function entradasPadrao(c: Calculadora): Entradas {
  return Object.fromEntries(c.campos.map((f) => [f.id, f.padrao]));
}

// Completa um cálculo salvo com os padrões dos campos que faltarem; `faltando` avisa a tela (estado parcial)
export function entradasSalvas(c: Calculadora, salvas: unknown): { entradas: Entradas; faltando: string[] } {
  const obj = (salvas && typeof salvas === "object" ? salvas : {}) as Record<string, unknown>;
  const faltando: string[] = [];
  const entradas: Entradas = {};
  for (const f of c.campos) {
    const v = Number(obj[f.id]);
    if (obj[f.id] === undefined || obj[f.id] === null || !Number.isFinite(v)) {
      faltando.push(f.rotulo);
      entradas[f.id] = f.padrao;
    } else entradas[f.id] = v;
  }
  return { entradas, faltando };
}

export function formatarEntrada(f: Campo, v: number) {
  if (f.tipo === "moeda") return dinheiro(v);
  if (f.tipo === "percentual") return pct(v);
  return fin(v).toLocaleString("pt-BR");
}

// O que vai para calculos_empresa.resultado: o número principal (texto e valor), as métricas e a leitura
export function resultadoParaSalvar(r: Resultado) {
  return {
    rotulo: r.ancora.rotulo,
    valor: r.ancora.valor,
    numero: r.ancora.numero,
    legenda: r.ancora.legenda,
    metricas: r.metricas.map(({ rotulo, valor }) => ({ rotulo, valor })),
    cenarios: r.cenarios.map(({ rotulo, valor }) => ({ rotulo, valor })),
    leitura: r.leitura,
    intensidade: Math.round(r.intensidade * 100) / 100,
  };
}
