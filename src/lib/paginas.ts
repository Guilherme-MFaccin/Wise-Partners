// Conteúdo editável das duas páginas públicas: a dos parceiros (/parceiros) e a do cliente do parceiro (/c/:codigo).
// As duas são únicas e gerais: nenhum nome, logo ou cor de parceiro. O banco guarda só o que o administrador mudou
// (config_landing.conteudo e config_landing_cliente.conteudo); o resto vem dos textos padrão deste arquivo.
// O editor fica em Programa, Páginas (src/pages/app/programa/Paginas.tsx).

import { FAIXAS_FATURAMENTO } from "@/lib/diagnostico";

// ---------------------------------------------------------------------------
// Formato
// ---------------------------------------------------------------------------
// Os campos opcionais de Item servem a blocos com oferta (preço, condição e o que vem junto); a maioria usa só título e texto
export type PlanoItem = { titulo: string; preco: string; unidade?: string; ganho?: string };
export type Item = { titulo: string; texto: string; destaque?: string; preco?: string; unidade?: string; condicao?: string; pontos?: string[]; planos?: PlanoItem[] };
export type LinkPergunta = { tipo: "site" | "instagram" | "youtube" | "whatsapp"; rotulo: string; url: string };
export type Pergunta = { pergunta: string; resposta: string; links?: LinkPergunta[] };
export const CAMPOS_TEXTO = ["eyebrow", "titulo", "texto", "botao", "nota"] as const;
export type CampoTexto = (typeof CAMPOS_TEXTO)[number];
export const CAMPOS_LISTA = ["itens", "itens_parceiro"] as const;
export type CampoLista = (typeof CAMPOS_LISTA)[number];

export type Bloco = { visivel?: boolean } & Partial<Record<CampoTexto, string>> & Partial<Record<CampoLista, Item[]>>;
export type Conteudo = { secoes?: Record<string, Bloco>; perguntas?: Pergunta[] };
// Conteúdo pronto para a tela: todo bloco existe, com os campos preenchidos
export type BlocoPronto = { visivel: boolean } & Record<CampoTexto, string> & Record<CampoLista, Item[]>;
export type ConteudoPronto<K extends string> = { secoes: Record<K, BlocoPronto>; perguntas: Pergunta[] };

// Descrição de cada bloco para o editor: o que ele é e quais campos tem
export type MetaBloco<K extends string = string> = {
  chave: K;
  rotulo: string;
  descricao: string;
  ocultavel: boolean;
  campos: Partial<Record<CampoTexto, string>>; // campo -> rótulo no editor
  listas?: Partial<Record<CampoLista, { rotulo: string; comTexto: boolean; nomeItem: string }>>;
};

// Valores de referência do diagnóstico gratuito e preços da jornada paga (proposta comercial de 26/11/2026)
export type Valores = {
  diagnostico: number; hub: number; total: number;
  preco_mes1?: number; preco_mes1_tabela?: number; preco_mes2?: number; preco_continuidade?: number;
  // Tabela de 09/12/2026: contínua com 4 encontros por mês e os períodos avulsos de 1 e 2 meses. Ainda só no código:
  // a função pública não devolve estes três, então vale sempre o padrão abaixo.
  preco_continuidade_4?: number; preco_avulso_1m?: number; preco_avulso_2m?: number;
};
export type Icp = { min_vendedores: number; faturamento_min: string | null };
export type CaseResultado = { empresa: string; segmento: string; crescimento: number; periodo: string };
export type ResumoCases = { itens: CaseResultado[]; quantidade: number; media: number | null };

export const VALORES_PADRAO: Valores = { diagnostico: 2000, hub: 3000, total: 5000, preco_mes1: 4997, preco_mes1_tabela: 7000, preco_mes2: 4997, preco_continuidade: 3997,
  // Regras: o avulso de 1 mês custa mais que a contínua de 4 encontros; 2 meses avulsos têm 10% sobre dois meses avulsos
  // e nunca ficam abaixo de 2 meses da contínua de 4 encontros (14.397 contra 13.994)
  preco_continuidade_4: 6997, preco_avulso_1m: 7997, preco_avulso_2m: 14397 };
export const ICP_PADRAO: Icp = { min_vendedores: 3, faturamento_min: "250k_500k" };

// Reserva só para o intervalo em que o site já foi publicado e as funções públicas ainda não devolvem os cases.
// A fonte é a tabela cases_resultado, editada em Programa, Páginas, Cases. Só cases B2B: Chamego e Totonho saíram em 26/11/2026.
export const CASES_RESERVA: ResumoCases = {
  quantidade: 6,
  media: 36,
  itens: [
    { empresa: "Florart's Decor", segmento: "Decoração e ambientes de alto padrão", crescimento: 89.4, periodo: "jan/25 a out/26" },
    { empresa: "Maringá Portas", segmento: "Indústria de portas", crescimento: 43.8, periodo: "jan/26 a out/26" },
    { empresa: "Fusion Alumínios", segmento: "Portas de vidro e soluções para móveis planejados", crescimento: 25.7, periodo: "fev/25 a nov/25" },
    { empresa: "Protectpool", segmento: "Soluções para piscinas e rede de revendedores", crescimento: 20.8, periodo: "jan/25 a out/26" },
    { empresa: "Powerfit", segmento: "Equipamentos esportivos para o mercado fitness", crescimento: 19.9, periodo: "jan/25 a out/25" },
    { empresa: "Nicopel", segmento: "Indústria de embalagens personalizadas", crescimento: 16.5, periodo: "jan/26 a out/26" },
  ],
};

// ---------------------------------------------------------------------------
// Formatação e marcadores
// ---------------------------------------------------------------------------
const NBSP = " ";

export function reais(v: number) {
  const inteiro = Number.isInteger(v);
  return `R$${NBSP}${v.toLocaleString("pt-BR", { minimumFractionDigits: inteiro ? 0 : 2, maximumFractionDigits: 2 })}`;
}

export function percentualCase(v: number) {
  return `${v > 0 ? "+" : ""}${v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

// Faturamento mínimo do perfil, a partir da faixa configurada ("250k_500k" vira "R$ 250 mil")
const PISO_FAIXA: Record<string, string> = {
  ate_100k: "", "100k_250k": `R$${NBSP}100 mil`, ate_130k: "", "130k_250k": `R$${NBSP}130 mil`, "250k_500k": `R$${NBSP}250 mil`, "500k_1m": `R$${NBSP}500 mil`,
  "1m_5m": `R$${NBSP}1 milhão`, acima_5m: `R$${NBSP}5 milhões`,
};

// "A partir de R$ 250 mil" para a faixa mínima escolhida no editor
export function pisoFaixa(faixa: string) {
  return PISO_FAIXA[faixa] ? `A partir de ${PISO_FAIXA[faixa]}` : "Sem mínimo";
}

// Texto do perfil para a reunião, gerado da configuração (icp_min_vendedores e icp_faturamento_min)
export function perfilReuniao(icp: Icp) {
  const n = icp.min_vendedores;
  const vend = n > 0 ? `a partir de ${n} ${n === 1 ? "vendedor" : "vendedores"}` : "";
  const piso = icp.faturamento_min && FAIXAS_FATURAMENTO.some((f) => f.valor === icp.faturamento_min) ? PISO_FAIXA[icp.faturamento_min] : "";
  if (piso && vend) return `${vend} e ${piso} de faturamento por mês`;
  if (piso) return `a partir de ${piso} de faturamento por mês`;
  return vend || "qualquer porte";
}

export const MARCADORES: { chave: string; descricao: string }[] = [
  { chave: "valor_total", descricao: "soma dos valores de referência" },
  { chave: "valor_diagnostico", descricao: "valor do diagnóstico" },
  { chave: "valor_hub", descricao: "valor do acesso ao portal (aulas e ferramentas)" },
  { chave: "perfil_reuniao", descricao: "perfil para a reunião, gerado do ICP" },
  { chave: "media_cases", descricao: "média de crescimento dos cases" },
  { chave: "qtd_cases", descricao: "número de cases ativos" },
  { chave: "preco_mes1", descricao: "mês 1 da jornada, com a condição especial" },
  { chave: "preco_mes1_tabela", descricao: "mês 1 da jornada, preço de tabela" },
  { chave: "preco_mes2", descricao: "mês 2 da jornada (Plano de Tração)" },
  { chave: "preco_continuidade", descricao: "consultoria contínua, 2 encontros por mês" },
  { chave: "preco_continuidade_4", descricao: "consultoria contínua, 4 encontros por mês" },
  { chave: "preco_avulso_1m", descricao: "consultoria avulsa de 1 mês, 4 encontros" },
  { chave: "preco_avulso_2m", descricao: "consultoria avulsa de 2 meses, 8 encontros" },
  { chave: "avulso_2m_sem_desconto", descricao: "dois meses avulsos sem o desconto" },
  { chave: "avulso_2m_por_mes", descricao: "pacote de 2 meses avulsos dividido por mês" },
  { chave: "economia_continuidade_4", descricao: "quanto a contínua de 4 encontros sai mais barata por mês que o avulso" },
  { chave: "economia_continuidade", descricao: "quanto a contínua de 2 encontros sai mais barata por mês que o avulso" },
];

export type Variaveis = Record<string, string>;

export function variaveis(valores: Valores, icp: Icp, cases: ResumoCases): Variaveis {
  return {
    valor_total: reais(valores.total),
    valor_diagnostico: reais(valores.diagnostico),
    valor_hub: reais(valores.hub),
    perfil_reuniao: perfilReuniao(icp),
    media_cases: cases.media === null ? "" : `${cases.media > 0 ? "+" : ""}${cases.media}%`,
    qtd_cases: String(cases.quantidade),
    preco_mes1: reais(valores.preco_mes1 ?? VALORES_PADRAO.preco_mes1!),
    preco_mes1_tabela: reais(valores.preco_mes1_tabela ?? VALORES_PADRAO.preco_mes1_tabela!),
    preco_mes2: reais(valores.preco_mes2 ?? VALORES_PADRAO.preco_mes2!),
    preco_continuidade: reais(valores.preco_continuidade ?? VALORES_PADRAO.preco_continuidade!),
    preco_continuidade_4: reais(valores.preco_continuidade_4 ?? VALORES_PADRAO.preco_continuidade_4!),
    preco_avulso_1m: reais(valores.preco_avulso_1m ?? VALORES_PADRAO.preco_avulso_1m!),
    preco_avulso_2m: reais(valores.preco_avulso_2m ?? VALORES_PADRAO.preco_avulso_2m!),
    avulso_2m_sem_desconto: reais(2 * (valores.preco_avulso_1m ?? VALORES_PADRAO.preco_avulso_1m!)),
    avulso_2m_por_mes: reais(Math.round((valores.preco_avulso_2m ?? VALORES_PADRAO.preco_avulso_2m!) / 2)),
    economia_continuidade_4: reais((valores.preco_avulso_1m ?? VALORES_PADRAO.preco_avulso_1m!) - (valores.preco_continuidade_4 ?? VALORES_PADRAO.preco_continuidade_4!)),
    economia_continuidade: reais((valores.preco_avulso_1m ?? VALORES_PADRAO.preco_avulso_1m!) - (valores.preco_continuidade ?? VALORES_PADRAO.preco_continuidade!)),
  };
}

// Valores, perfil e cases que chegaram da função pública, com o padrão do código quando faltar algum
export function resolverDados(d: { valores?: Valores | null; icp?: Icp | null; cases?: ResumoCases | null } | undefined) {
  const valores = d?.valores ?? VALORES_PADRAO;
  const icp = d?.icp ?? ICP_PADRAO;
  const cases = d?.cases ?? CASES_RESERVA;
  return { valores, icp, cases, vars: variaveis(valores, icp, cases) };
}

export function preencher(texto: string, v: Variaveis) {
  return texto.replace(/\{(\w+)\}/g, (todo, k: string) => (k in v ? v[k] : todo));
}

// ---------------------------------------------------------------------------
// Montagem: padrão do código + o que está salvo no banco
// ---------------------------------------------------------------------------
const textoValido = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const listaValida = (v: unknown): v is Item[] =>
  Array.isArray(v) && v.length > 0 && v.every((i) => i && typeof i === "object" && typeof (i as Item).titulo === "string");

export function montarConteudo<K extends string>(padrao: ConteudoPronto<K>, salvo: unknown, v?: Variaveis): ConteudoPronto<K> {
  const s = (salvo && typeof salvo === "object" ? salvo : {}) as Conteudo;
  const secoes = {} as Record<K, BlocoPronto>;
  const p = (t: string) => (v ? preencher(t, v) : t);
  for (const k of Object.keys(padrao.secoes) as K[]) {
    const base = padrao.secoes[k];
    const o: Bloco = (s.secoes && typeof s.secoes === "object" ? s.secoes[k] : undefined) ?? {};
    const b = { visivel: typeof o.visivel === "boolean" ? o.visivel : base.visivel } as BlocoPronto;
    for (const c of CAMPOS_TEXTO) b[c] = p(textoValido(o[c]) ? o[c]! : base[c]);
    for (const c of CAMPOS_LISTA) {
      const lista: Item[] = listaValida(o[c]) ? o[c]!.map((i) => ({ titulo: String(i.titulo ?? ""), texto: String(i.texto ?? "") })) : base[c];
      b[c] = lista.map((i) => {
        const out: Item = { titulo: p(i.titulo), texto: p(i.texto) };
        for (const x of ["destaque", "preco", "unidade", "condicao"] as const) if (i[x]) out[x] = p(i[x]!);
        if (i.pontos?.length) out.pontos = i.pontos.map(p);
        if (i.planos?.length) out.planos = i.planos.map((x) => ({ titulo: p(x.titulo), preco: p(x.preco), ...(x.unidade ? { unidade: p(x.unidade) } : {}), ...(x.ganho ? { ganho: p(x.ganho) } : {}) }));
        return out;
      });
    }
    secoes[k] = b;
  }
  const perguntasSalvas = Array.isArray(s.perguntas)
    ? s.perguntas.filter((q) => q && textoValido(q.pergunta) && textoValido(q.resposta))
    : null;
  const perguntas = (perguntasSalvas && perguntasSalvas.length ? perguntasSalvas : padrao.perguntas)
    .map((q) => ({ pergunta: p(q.pergunta), resposta: p(q.resposta), ...(q.links?.length ? { links: q.links } : {}) }));
  return { secoes, perguntas };
}

// O que difere do padrão (é isso que vai para o banco): textos iguais ao padrão não são gravados
export function compactarConteudo<K extends string>(padrao: ConteudoPronto<K>, atual: ConteudoPronto<K>): Conteudo {
  const secoes: Record<string, Bloco> = {};
  for (const k of Object.keys(padrao.secoes) as K[]) {
    const base = padrao.secoes[k];
    const a = atual.secoes[k];
    const d: Bloco = {};
    if (a.visivel !== base.visivel) d.visivel = a.visivel;
    for (const c of CAMPOS_TEXTO) if (a[c].trim() !== base[c].trim() && a[c].trim() !== "") d[c] = a[c].trim();
    for (const c of CAMPOS_LISTA) {
      const limpa = a[c].map((i) => ({ ...i, titulo: i.titulo.trim(), texto: i.texto.trim() })).filter((i) => i.titulo);
      if (limpa.length && JSON.stringify(limpa) !== JSON.stringify(base[c])) d[c] = limpa;
    }
    if (Object.keys(d).length) secoes[k] = d;
  }
  const out: Conteudo = {};
  if (Object.keys(secoes).length) out.secoes = secoes;
  const perguntas = atual.perguntas.map((q) => ({ ...q, pergunta: q.pergunta.trim(), resposta: q.resposta.trim() })).filter((q) => q.pergunta && q.resposta);
  if (JSON.stringify(perguntas) !== JSON.stringify(padrao.perguntas)) out.perguntas = perguntas;
  return out;
}

// Travessão e meia-risca são proibidos em qualquer texto: o editor aponta onde estão antes de salvar
export function temTravessao(c: unknown): boolean {
  return /[\u2013\u2014]/.test(JSON.stringify(c ?? ""));
}

function bloco(c: Partial<Record<CampoTexto, string>> & Partial<Record<CampoLista, Item[]>> = {}, visivel = true): BlocoPronto {
  return {
    visivel,
    eyebrow: c.eyebrow ?? "", titulo: c.titulo ?? "", texto: c.texto ?? "", botao: c.botao ?? "", nota: c.nota ?? "",
    itens: c.itens ?? [], itens_parceiro: c.itens_parceiro ?? [],
  };
}
const so = (...titulos: string[]): Item[] => titulos.map((titulo) => ({ titulo, texto: "" }));

// ---------------------------------------------------------------------------
// Página do portal (/parceiros): a entrada única de qualquer empresa (26/11/2026). Clientes do Grupo Tríade, quem quer ser
// parceiro e quem quer conhecer o ecossistema usam o mesmo cadastro; a Wise confere cada um e libera o acesso.
// ---------------------------------------------------------------------------
export const BLOCOS_PARCEIROS = [
  "topo", "logos", "caminhos", "grupo", "para_quem", "como_funciona", "catalogo", "acessos", "beneficios", "faixa_meio", "incluido", "jornada", "niveis", "valor", "cases", "depoimentos",
  "comparacao", "perguntas", "cadastro",
] as const;
export type BlocoParceiros = (typeof BLOCOS_PARCEIROS)[number];

export const PADRAO_PARCEIROS: ConteudoPronto<BlocoParceiros> = {
  secoes: {
    topo: bloco({
      eyebrow: "Wise Partners · ecossistema do Grupo Tríade",
      titulo: "Mais negócios para a sua empresa dentro do ecossistema do Grupo Tríade.",
      texto: "No Wise Partners, a sua empresa contrata serviços de outras empresas do ecossistema com condições especiais e apresenta os próprios produtos e serviços no catálogo. Se quiser, também oferece à sua base um diagnóstico comercial que vale {valor_total}, sem custo, e ganha comissão quando o cliente segue com a Wise.",
      botao: "Cadastrar minha empresa",
      nota: "Cadastro em 3 minutos. A Wise confere e libera o seu acesso.",
    }),
    caminhos: bloco({
      eyebrow: "Dois jeitos de participar",
      titulo: "Faça negócio na comunidade, leve a consultoria à sua base, ou os dois.",
      itens: [
        { titulo: "Comunidade Wise Partners", texto: "Contrate produtos e serviços das empresas do ecossistema com condições só para membros, e publique as ofertas da sua empresa para os outros membros. Para clientes do Grupo Tríade e parceiros." },
        { titulo: "Programa de parceria", texto: "Ofereça aos seus clientes o diagnóstico comercial da Wise Makers, sem custo para ninguém, e receba 6% das vendas de 1 ou 2 meses e 40% da primeira mensalidade de quem seguir com a consultoria contínua." },
      ],
    }),
    grupo: bloco({
      eyebrow: "Quem está por trás",
      titulo: "As empresas do Grupo Tríade, num ecossistema só.",
      texto: "O Wise Partners reúne quem já compra das empresas do grupo e quem vende junto com elas.",
    }),
    catalogo: bloco({
      eyebrow: "Catálogo de parceiros",
      titulo: "Condições especiais que só aparecem para quem é membro.",
      texto: "Cada oferta traz o que a empresa faz, para quem serve e uma condição exclusiva. Você pede pelo portal, recebe um protocolo e a empresa fala com você. Se a sua empresa é cliente do grupo, ela também publica as próprias ofertas.",
      nota: "As condições aparecem depois do login, para clientes do Grupo Tríade e parceiros Premium e Elite.",
    }),
    acessos: bloco({
      eyebrow: "O que cada empresa acessa",
      titulo: "O acesso segue a relação da sua empresa com o grupo.",
      texto: "Cliente do grupo não precisa vender a consultoria para aproveitar o portal: o catálogo, as condições e a vitrine para os seus produtos já valem a entrada.",
    }),
    logos: bloco({ titulo: "Empresas que estruturaram o comercial com a Wise Makers" }),
    para_quem: bloco({
      eyebrow: "Para quem é",
      titulo: "Para qualquer empresa que faz negócio com outras empresas.",
      texto: "Indústrias, fornecedores de serviço, empresas de tecnologia e entidades, de qualquer tamanho. O portal reúne empresas de mais de 30 categorias.",
      itens: [
        { titulo: "Clientes do Grupo Tríade", texto: "Contratam do ecossistema com condições especiais, publicam as próprias ofertas e indicam a consultoria da Wise Makers, se quiserem." },
        { titulo: "Sistemas, serviços e indústria", texto: "ERP, CRM, contabilidade, jurídico, RH, SST, manutenção, automação e tudo o que uma empresa compra de outra." },
        { titulo: "Entidades e instituições", texto: "Federações, Sistema S, associações, sindicatos patronais, universidades e parques tecnológicos." },
        { titulo: "Quem quer ser parceiro", texto: "Empresas com base de clientes que querem oferecer a consultoria da Wise Makers e ganhar com isso." },
      ],
    }),
    como_funciona: bloco({
      eyebrow: "Como funciona",
      titulo: "Três passos até usar o portal.",
      itens: [
        { titulo: "Cadastre a sua empresa", texto: "Leva uns 3 minutos. Conte quem é a empresa, a relação dela com o Grupo Tríade e o que ela quer no portal." },
        { titulo: "A Wise confere e libera o acesso", texto: "Cliente do grupo: a Wise confirma o vínculo e manda o acesso pelo WhatsApp. Quem quer ser parceiro: antes, uma conversa de entrada de 45 minutos." },
        { titulo: "Use o portal", texto: "Peça condições no catálogo, publique as suas ofertas e, se for parceiro ou cliente, indique a consultoria com o seu link." },
      ],
    }),
    beneficios: bloco({
      eyebrow: "Para quem quer ser parceiro",
      titulo: "Um benefício que retém, diferencia e ainda gera receita.",
      itens: [
        { titulo: "Retenha quem já compra de você", texto: "Cliente que estrutura o comercial vende mais e tem mais um motivo pra continuar com quem ajudou. A consultoria vira parte do relacionamento, sem custo pra você." },
        { titulo: "Diferencie a sua oferta", texto: "Na hora de fechar, em vez de baixar o preço, você inclui um diagnóstico comercial e o plano de ação no portal. O cliente leva mais, e você protege ticket e margem." },
        { titulo: "Ganhe em cada etapa que o cliente contratar", texto: "Quando um cliente que chegou pelo seu link segue com a Wise, você recebe 6% do mês 1 e do mês 2 da jornada e 40% da primeira mensalidade do contrato contínuo, pago ao CNPJ da sua empresa. O acesso ao portal não gera comissão." },
      ],
    }),
    faixa_meio: bloco({
      titulo: "Mais de 225 empresas com o comercial estruturado pela Wise Makers.",
      texto: "Agora esse método pode chegar aos seus clientes pelas suas mãos, sem custo.",
      botao: "Cadastrar minha empresa",
      nota: "Sem custo · Sem exclusividade · Sai quando quiser",
    }),
    incluido: bloco({
      eyebrow: "Programa de parceria: o que está incluído",
      titulo: "Sem letra miúda: o que o seu cliente recebe e o que você recebe.",
      texto: "Vale pra toda a sua base de hoje e pra cada cliente novo. O formulário guiado é aberto a qualquer cliente seu.",
      itens: [
        { titulo: "Reunião de diagnóstico com a Wise", texto: "Cerca de 2 horas, online, pela Matriz de Governança Comercial 5x5. Para empresas {perfil_reuniao}." },
        { titulo: "Plano de ação de 3 meses", texto: "O que priorizar nos próximos 3 meses, quem faz e os indicadores pra acompanhar, apresentado numa segunda reunião." },
        { titulo: "Acesso ao portal", texto: "O plano em tarefas, a imersão de mais de 20 horas, aulas curtas, calculadoras, planilhas e checklists." },
        { titulo: "Formulário guiado", texto: "Para as empresas abaixo do perfil da reunião: o plano de ação de 3 meses sai no portal, com as aulas e as ferramentas." },
      ],
      itens_parceiro: [
        { titulo: "Conversa de entrada com a Wise", texto: "45 minutos pra conhecer a sua base e combinar como oferecer a consultoria." },
        { titulo: "Acesso ao portal Wise Partners", texto: "Tudo do programa num lugar só: seu link, treinamento e acompanhamento." },
        { titulo: "Seu link exclusivo", texto: "Cada cliente que entra por ele fica registrado como seu." },
        { titulo: "Treinamento curto", texto: "Como apresentar a consultoria na venda, na renovação e no relacionamento com a base." },
        { titulo: "Acompanhamento no portal", texto: "Quem entrou pelo seu link e em que pé está." },
        { titulo: "Comissão em cada etapa", texto: "6% do mês 1 e do mês 2 e 40% da primeira mensalidade do contrato contínuo, quando um cliente seu segue com a Wise. Pago ao CNPJ da sua empresa, com nota fiscal." },
      ],
    }),
    jornada: bloco({
      eyebrow: "Se o seu cliente quiser ir além",
      titulo: "Depois do diagnóstico, a jornada da Wise. Você ganha em cada etapa.",
      texto: "O diagnóstico é gratuito e não obriga a nada. Se o cliente quiser seguir com a Wise, ele tem uma condição especial por ter chegado pelo seu link. Você recebe 6% do mês 1 e do mês 2 e 40% da primeira mensalidade do contrato contínuo.",
      itens: [
        { titulo: "Diagnóstico gratuito", texto: "Reunião de cerca de 2 horas, plano de ação de 3 meses e acesso ao portal. Valor de referência {valor_total}, sem custo." },
        { titulo: "Mês 1: acompanhamento guiado", texto: "4 encontros semanais de 2 horas para estruturar as ferramentas, treinar a equipe dentro do plano e abrir a perspectiva de 12 meses. {preco_mes1} em vez de {preco_mes1_tabela}." },
        { titulo: "Mês 2: Plano de Tração", texto: "Mais 4 encontros de 2 horas: metas por vendedor, comissão e bônus, playbook do time e campanha de reativação da base. Mais {preco_mes2}." },
        { titulo: "Do mês 3 em diante: continuidade", texto: "Plano mensal com 2 encontros por mês, de 3 a 4 horas: leitura dos indicadores, gestão do time, aquisição e retenção. {preco_continuidade} por mês." },
      ],
      nota: "Ao fim de cada etapa, o cliente decide: seguir sozinho ou com a Wise.",
    }),
    niveis: bloco({
      eyebrow: "Níveis do programa",
      titulo: "Quanto mais a parceria cresce, mais a Wise investe na sua base.",
      texto: "Toda parceria começa no Select, com o aceite dos termos. O nível sobe sozinho, pelo que acontece com os clientes que você indica para a Wise.",
      itens: [
        { titulo: "Select", texto: "Começa com o aceite dos termos de serviço: seu link, o portal, o treinamento e a comissão de cada cliente que contratar a consultoria." },
        { titulo: "Premium", texto: "Quando um cliente indicado por você faz a primeira reunião com a Wise. Tudo do Select, e a Wise passa a indicar a sua empresa aos clientes dela." },
        { titulo: "Elite", texto: "Quando a Wise fecha contrato com 5 clientes indicados por você e a sua carteira tem pelo menos 50 empresas no perfil. Tudo do Premium, e o programa Base Ativa para a sua base." },
      ],
    }),
    valor: bloco({
      eyebrow: "Portal da empresa",
      titulo: "O que o seu cliente recebe vale {valor_total}. Pra ele, sai de graça.",
      texto: "Não é área de curso. É onde o seu cliente diagnostica a operação, monta o plano e estrutura o comercial, com o método aplicado em mais de 225 empresas.",
      nota: "Na próxima negociação, em vez de dar desconto, você entrega {valor_total} em método.",
      itens: so("Sem cartão e sem instalação", "Plano de ação de 3 meses", "No navegador ou no celular", "Aulas com cases reais"),
    }),
    cases: bloco({
      eyebrow: "Resultados",
      titulo: "Quem aplicou o método mostra o resultado.",
      texto: "Empresas que estruturaram o comercial com a Wise Makers. É esse método que chega ao seu cliente.",
      nota: "Cada case compara os meses de trabalho com a Wise com os mesmos meses do ano anterior.",
    }),
    depoimentos: bloco({
      eyebrow: "Depoimentos",
      titulo: "Em vídeo, quem viveu o processo.",
    }),
    comparacao: bloco({
      eyebrow: "Lado a lado",
      titulo: "Vender só o que você já vende, ou vender com consultoria incluída.",
      itens: so(
        "Argumento na negociação além do preço",
        "Diagnóstico comercial pro cliente",
        "Plano de ação pro cliente",
        "Formação e ferramentas de gestão comercial no portal",
        "Motivo pra falar com o cliente além da cobrança",
        "Comissão quando o cliente contrata a Wise",
      ),
    }),
    perguntas: bloco({ eyebrow: "Perguntas frequentes", titulo: "O que todo parceiro pergunta antes de entrar." }),
    cadastro: bloco({
      eyebrow: "Cadastro",
      titulo: "Cadastre a sua empresa no Wise Partners.",
      texto: "Um cadastro só, para qualquer empresa. A Wise confere cada cadastro e fala com você pelo WhatsApp em até 24 horas úteis.",
      botao: "Enviar cadastro",
      itens: so("Sem custo para entrar", "Ofertas validadas pela Wise", "Sem exclusividade", "Seu contato só vai para quem você pedir"),
    }),
  },
  perguntas: [
    { pergunta: "Quanto custa?", resposta: "Nada. Não tem mensalidade, taxa nem custo pra você ou pro seu cliente." },
    { pergunta: "Sou cliente do Grupo Tríade. Preciso vender a consultoria da Wise?", resposta: "Não. O cliente do grupo aproveita o catálogo: contrata das outras empresas com condições especiais e publica os próprios produtos e serviços. Indicar a consultoria é opcional." },
    { pergunta: "Quem pode usar as condições do catálogo?", resposta: "Os clientes das empresas do Grupo Tríade e os parceiros Premium e Elite. As outras empresas cadastradas veem as empresas e as ofertas, sem as condições." },
    { pergunta: "O que acontece depois do cadastro?", resposta: "A Wise confere quem é a empresa. Cliente do grupo recebe o acesso pelo WhatsApp depois da confirmação do vínculo. Quem quer ser parceiro faz antes uma conversa de entrada de 45 minutos." },
    { pergunta: "Por que é de graça? Qual é o porém?", resposta: "A Wise Makers ganha quando um cliente seu, depois do diagnóstico, decide seguir com a jornada da Wise: o mês 1 guiado, o Plano de Tração ou o plano mensal. Isso só acontece se ele quiser. Pra você, o programa é um benefício para a sua base, sem custo." },
    { pergunta: "O que o meu cliente pode contratar depois do diagnóstico?", resposta: "Se quiser ir além, o mês 1 de acompanhamento guiado, com 4 encontros semanais, por {preco_mes1} em vez de {preco_mes1_tabela}; o mês 2, o Plano de Tração, por mais {preco_mes2}; e, do mês 3 em diante, o plano mensal de {preco_continuidade}. Ao fim de cada etapa, ele decide se segue." },
    { pergunta: "Minha empresa não vende software. Posso entrar?", resposta: "Pode. O programa é pra qualquer empresa que vende para empresas com time comercial: sistemas, serviços, indústria, consultorias e também entidades, como federações, associações, sindicatos patronais e universidades." },
    { pergunta: "A Wise vai vender outra coisa pro meu cliente?", resposta: "O diagnóstico não é apresentação de vendas. A conversa comercial só acontece se o cliente pedir, e a Wise não vende o que você vende. Se ele contratar a consultoria, você recebe a comissão." },
    { pergunta: "Vai dar trabalho pro meu time?", resposta: "Depois da conversa de entrada, o trabalho é mandar o seu link, com a sua mensagem. O treinamento e o acompanhamento ficam no portal." },
    { pergunta: "Quais dados dos meus clientes a Wise vê?", resposta: "Só o que o próprio cliente informa no diagnóstico. A Wise nunca recebe a sua lista de clientes, e o resultado individual só é compartilhado com você se o cliente autorizar." },
    { pergunta: "Todo cliente meu faz a reunião de diagnóstico?", resposta: "A reunião com a equipe da Wise é para empresas {perfil_reuniao}. As demais respondem um formulário guiado e recebem no portal o plano de ação de 3 meses, as aulas e as ferramentas." },
    { pergunta: "Como e quando recebo a comissão?", resposta: "Você recebe 6% do mês 1 e do mês 2 da jornada, se o cliente contratar, e 40% da primeira mensalidade do contrato contínuo, a partir do mês 3. Cada comissão sai depois que o pagamento do cliente compensar, para o CNPJ da sua empresa, com nota fiscal. O acesso ao portal não gera comissão." },
    { pergunta: "O que muda nos níveis Premium e Elite?", resposta: "O Premium chega quando um cliente indicado por você faz a primeira reunião com a Wise: a partir daí, a Wise também indica a sua empresa aos clientes dela. O Elite chega quando a Wise fecha contrato com 5 clientes indicados por você e a sua carteira tem pelo menos 50 empresas no perfil da Wise, e dá acesso ao programa Base Ativa. O nível sobe sozinho." },
    { pergunta: "Tem exclusividade ou meta de indicação?", resposta: "Não. Você continua trabalhando com quem quiser e não precisa bater nenhum número." },
    { pergunta: "Posso sair quando quiser?", resposta: "Pode. Basta avisar com 30 dias, sem multa. Comissões já geradas continuam sendo pagas." },
    { pergunta: "Quem é a Wise Makers?", resposta: "Uma consultoria de estrutura e gestão comercial de Maringá, Paraná. Já estruturou o processo comercial de mais de 225 empresas e capacitou mais de 100 times de vendas." },
    { pergunta: "Quando eu começo?", resposta: "Em até 24 horas úteis depois do cadastro, a equipe da Wise fala com você pelo WhatsApp. Cliente do grupo recebe o acesso logo depois da confirmação; quem quer ser parceiro, depois da conversa de entrada." },
  ],
};

// Campanha de parceiros CRM e ERP (/parceiros/crm-erp, 28/11/2026): mesma estrutura da página geral, com a conversa de quem
// vende software de gestão. O conteúdo fica só no código: mudanças de texto são feitas pelo Claude, não pelo portal (P1).
const SECOES_FORA_CRM_ERP = new Set<BlocoParceiros>(["caminhos", "grupo", "catalogo", "acessos"]);
export const PADRAO_CRM_ERP: ConteudoPronto<BlocoParceiros> = {
  secoes: {
    ...(Object.fromEntries(Object.entries(PADRAO_PARCEIROS.secoes).map(([k, b]) => [k, { ...b, visivel: b.visivel && !SECOES_FORA_CRM_ERP.has(k as BlocoParceiros) }])) as Record<BlocoParceiros, BlocoPronto>),
    topo: bloco({
      eyebrow: "Wise Partners · para empresas de CRM e ERP",
      titulo: "Seu sistema com consultoria comercial incluída, sem custo.",
      texto: "Ofereça aos seus clientes um diagnóstico comercial da Wise Makers que vale {valor_total}. Quem estrutura o comercial usa mais o sistema, renova com você e para de pedir desconto. E você ganha comissão quando o cliente segue com a Wise.",
      botao: "Quero ser parceiro",
      nota: "Cadastro em 2 minutos. A gente fala com você pelo WhatsApp.",
    }),
    para_quem: bloco({
      eyebrow: "Para quem é",
      titulo: "Para empresas que vendem CRM, ERP e sistemas de gestão para outras empresas.",
      texto: "Do time de vendas ao sucesso do cliente: a consultoria entra na venda, na implantação e na renovação.",
      itens: [
        { titulo: "CRM e força de vendas", texto: "Cliente com funil, metas e rotina definidos usa o CRM todo dia, e não só para cadastrar contato." },
        { titulo: "ERP e gestão", texto: "Quem organiza o comercial alimenta o ERP com pedido, previsão e meta, e enxerga valor no sistema inteiro." },
        { titulo: "Revendas e canais", texto: "Um argumento a mais para a revenda fechar sem baixar preço e acompanhar a base depois da venda." },
        { titulo: "Sucesso do cliente", texto: "Um motivo concreto para falar com quem usa pouco, antes da renovação." },
      ],
    }),
    como_funciona: bloco({
      eyebrow: "Como funciona",
      titulo: "Três passos, e o seu software passa a vir com consultoria.",
      itens: [
        { titulo: "Cadastre a sua empresa", texto: "Leva uns 2 minutos. Depois, a equipe da Wise fala com você pelo WhatsApp em até 24 horas úteis." },
        { titulo: "Conversa de entrada de 45 minutos", texto: "A Wise conhece a sua base e combina com você como oferecer o diagnóstico. Em seguida, você recebe o acesso ao portal e o seu link." },
        { titulo: "Mande o link para a sua base", texto: "Para os clientes de hoje e para cada cliente novo. Quem entrou por ele e em que pé está, você acompanha no portal." },
      ],
    }),
    beneficios: bloco({
      eyebrow: "O que muda para o seu software",
      titulo: "Você para de disputar preço e começa a entregar resultado.",
      itens: [
        { titulo: "Cliente que usa o sistema renova", texto: "Com processo, o time inteiro do cliente passa a trabalhar dentro do sistema. Quem vê resultado no seu software tem motivo para continuar com você." },
        { titulo: "Argumento na negociação além do preço", texto: "Na negociação apertada, em vez de baixar o preço, você inclui um diagnóstico comercial e o plano de ação no portal. O cliente leva mais, e você protege ticket e margem." },
        { titulo: "Receita a mais, sem esforço do seu time", texto: "Quando um cliente que chegou pelo seu link segue com a Wise, você recebe 6% do mês 1 e do mês 2 da jornada e 40% da primeira mensalidade do contrato contínuo, pago ao CNPJ da sua empresa." },
      ],
    }),
    faixa_meio: bloco({
      titulo: "Mais de 225 empresas com o comercial estruturado pela Wise Makers.",
      texto: "Agora esse método chega aos clientes do seu sistema pelas suas mãos, sem custo.",
      botao: "Quero ser parceiro",
      nota: "Sem custo · Sem exclusividade · Sai quando quiser",
    }),
    comparacao: bloco({
      eyebrow: "Lado a lado",
      titulo: "Vender só o sistema, ou vender o sistema com consultoria incluída.",
      itens: so(
        "Argumento na negociação além do preço",
        "Diagnóstico de maturidade comercial para o cliente",
        "Plano de ação para o cliente",
        "Formação e ferramentas de gestão comercial no portal",
        "Motivo para o seu time falar com quem usa pouco",
        "Comissão quando o cliente contrata a Wise",
      ),
    }),
    perguntas: bloco({ eyebrow: "Perguntas frequentes", titulo: "O que toda empresa de software pergunta antes de entrar." }),
    cadastro: bloco({
      eyebrow: "Cadastro",
      titulo: "Cadastre a sua empresa no programa de parceria.",
      texto: "A Wise confere cada cadastro e fala com você pelo WhatsApp em até 24 horas úteis para marcar a conversa de entrada.",
      botao: "Enviar cadastro",
      itens: so("Sem custo para você e para o seu cliente", "Sem exclusividade nem meta", "Seu link exclusivo no portal", "Sai quando quiser, avisando com 30 dias"),
    }),
  },
  perguntas: [
    { pergunta: "Quanto custa?", resposta: "Nada. Não tem mensalidade, taxa nem custo para você ou para o seu cliente." },
    { pergunta: "Por que é de graça? Qual é o porém?", resposta: "A Wise Makers ganha quando um cliente seu, depois do diagnóstico, decide seguir com a jornada da Wise. Isso só acontece se ele quiser. Para você, o programa é argumento de venda e retenção, sem custo." },
    { pergunta: "A Wise vai vender outra coisa para o meu cliente?", resposta: "O diagnóstico não é apresentação de vendas. A conversa comercial só acontece se o cliente pedir, e a Wise Makers não vende software. Se ele contratar a consultoria, você recebe comissão." },
    { pergunta: "A Wise concorre com o meu time de implantação ou de sucesso do cliente?", resposta: "Não. A Wise trata o processo comercial do cliente: meta, funil, rotina e time. Implantação, suporte e uso do seu sistema continuam com você. Na prática, o cliente chega mais preparado para usar o seu software." },
    { pergunta: "Vai dar trabalho para o meu time?", resposta: "Depois da conversa de entrada, o trabalho é mandar o seu link. A mensagem pronta, o treinamento e o acompanhamento ficam no portal." },
    { pergunta: "Quais dados dos meus clientes a Wise vê?", resposta: "Só o que o próprio cliente informa no diagnóstico. A Wise nunca recebe a sua lista de clientes, e o resultado individual só é compartilhado com você se o cliente autorizar." },
    { pergunta: "Todo cliente meu faz a reunião de diagnóstico?", resposta: "A reunião com a equipe da Wise é para empresas {perfil_reuniao}. As demais respondem um formulário guiado e recebem no portal o plano de ação de 3 meses, as aulas e as ferramentas." },
    { pergunta: "Como e quando recebo a comissão?", resposta: "Você recebe 6% do mês 1 e do mês 2 da jornada, se o cliente contratar, e 40% da primeira mensalidade do contrato contínuo. Cada comissão sai depois que o pagamento do cliente compensar, para o CNPJ da sua empresa, com nota fiscal. O acesso ao portal não gera comissão." },
    { pergunta: "Tem exclusividade ou meta de indicação?", resposta: "Não. Você continua trabalhando com quem quiser e não precisa bater nenhum número." },
    { pergunta: "Posso sair quando quiser?", resposta: "Pode. Basta avisar com 30 dias, sem multa. Comissões já geradas continuam sendo pagas." },
    { pergunta: "Quem é a Wise Makers?", resposta: "Uma consultoria de estrutura e gestão comercial de Maringá, Paraná, do Grupo Tríade. Já estruturou o processo comercial de mais de 225 empresas e capacitou mais de 100 times de vendas." },
  ],
};

export const META_PARCEIROS: MetaBloco<BlocoParceiros>[] = [
  { chave: "topo", rotulo: "Topo", descricao: "Promessa, vídeo e o primeiro botão.", ocultavel: false,
    campos: { eyebrow: "Sobretítulo", titulo: "Título", texto: "Texto", botao: "Botão", nota: "Nota ao lado do botão" } },
  { chave: "logos", rotulo: "Faixa de logos", descricao: "Logos de clientes da Wise Makers, logo abaixo do topo.", ocultavel: true, campos: { titulo: "Título" } },
  { chave: "caminhos", rotulo: "Dois jeitos de participar", descricao: "Comunidade e programa de parceria, lado a lado.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título" }, listas: { itens: { rotulo: "Caminhos", comTexto: true, nomeItem: "caminho" } } },
  { chave: "grupo", rotulo: "Empresas do Grupo Tríade", descricao: "As empresas do grupo vêm do cadastro de empresas do grupo, com a descrição de cada uma.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título", texto: "Texto" } },
  { chave: "para_quem", rotulo: "Para quem é", descricao: "Os perfis de empresa que entram no portal.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título", texto: "Texto" }, listas: { itens: { rotulo: "Áreas", comTexto: true, nomeItem: "área" } } },
  { chave: "como_funciona", rotulo: "Como funciona", descricao: "Os passos do cadastro ao uso do portal.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título" }, listas: { itens: { rotulo: "Passos", comTexto: true, nomeItem: "passo" } } },
  { chave: "catalogo", rotulo: "Catálogo de parceiros", descricao: "Números do catálogo e categorias com ofertas, calculados pelo banco.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título", texto: "Texto", nota: "Nota sobre as condições" } },
  { chave: "acessos", rotulo: "O que cada empresa acessa", descricao: "Tabela de acessos por vínculo. As linhas e as marcas seguem as regras do portal e não são editáveis.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título", texto: "Texto" } },
  { chave: "beneficios", rotulo: "Benefícios", descricao: "Três benefícios, cada um com um desenho ao lado (o desenho segue a ordem).", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título" }, listas: { itens: { rotulo: "Benefícios", comTexto: true, nomeItem: "benefício" } } },
  { chave: "faixa_meio", rotulo: "Chamada do meio", descricao: "Foto do evento, número de prova e botão.", ocultavel: true,
    campos: { titulo: "Título", texto: "Texto", botao: "Botão", nota: "Nota abaixo do botão" } },
  { chave: "incluido", rotulo: "O que está incluído", descricao: "O que o cliente recebe e o que o parceiro recebe.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título", texto: "Nota abaixo das listas" },
    listas: {
      itens: { rotulo: "O seu cliente recebe", comTexto: true, nomeItem: "entrega" },
      itens_parceiro: { rotulo: "Você recebe", comTexto: true, nomeItem: "entrega" },
    } },
  { chave: "jornada", rotulo: "Jornada da consultoria", descricao: "As etapas depois do diagnóstico, com os preços da proposta comercial pelos marcadores.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título", texto: "Texto", nota: "Nota abaixo das etapas" }, listas: { itens: { rotulo: "Etapas", comTexto: true, nomeItem: "etapa" } } },
  { chave: "niveis", rotulo: "Níveis", descricao: "Select, Premium e Elite, com o que leva a cada um (regra de 13/12/2026).", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título", texto: "Texto" }, listas: { itens: { rotulo: "Níveis", comTexto: true, nomeItem: "nível" } } },
  { chave: "valor", rotulo: "Portal e valores", descricao: "Quadro com os valores de referência e a tela do portal.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título", texto: "Texto", nota: "Frase de destaque" },
    listas: { itens: { rotulo: "Vantagens", comTexto: false, nomeItem: "vantagem" } } },
  { chave: "cases", rotulo: "Cases de resultado", descricao: "Os cases ativos da aba Cases, com a média calculada pelo banco.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título", texto: "Texto", nota: "Como o crescimento é medido" } },
  { chave: "depoimentos", rotulo: "Depoimentos em vídeo", descricao: "Os vídeos de clientes e a citação.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título" } },
  { chave: "comparacao", rotulo: "Comparação", descricao: "Tabela: sem o programa e com o Wise Partners.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título" }, listas: { itens: { rotulo: "Linhas da tabela", comTexto: false, nomeItem: "linha" } } },
  { chave: "perguntas", rotulo: "Perguntas frequentes", descricao: "Título da seção. As perguntas ficam no quadro abaixo.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título" } },
  { chave: "cadastro", rotulo: "Cadastro", descricao: "O formulário único, para qualquer empresa, e as garantias.", ocultavel: false,
    campos: { eyebrow: "Sobretítulo", titulo: "Título", texto: "Texto", botao: "Botão de envio" },
    listas: { itens: { rotulo: "Garantias", comTexto: false, nomeItem: "garantia" } } },
];

// ---------------------------------------------------------------------------
// Página do cliente do parceiro (/c/:codigo): igual para todos, sem citar parceiro
// ---------------------------------------------------------------------------
// 10/12/2026: a página segue a narrativa do roteiro do vídeo (docs/ux/roteiro-video-cliente.pdf, versão 2): o que a
// pessoa ganhou, quem é a Wise, o momento da empresa, como funciona, o portal, os resultados, por que é de graça e o
// pedido. A ordem do array é a ordem da página.
export const BLOCOS_CLIENTE = [
  "topo", "quem", "logos", "momento", "como_funciona", "matriz", "valor", "depoimentos", "cases", "gratis", "jornada", "comparacao",
  "perguntas", "equipe", "incluido", "cadastro",
] as const;
export type BlocoCliente = (typeof BLOCOS_CLIENTE)[number];

export const PADRAO_CLIENTE: ConteudoPronto<BlocoCliente> = {
  secoes: {
    topo: bloco({
      eyebrow: "Consultoria comercial Wise Makers",
      titulo: "Uma consultoria comercial que vale {valor_total}, sem custo pra sua empresa.",
      texto: "O fornecedor que te enviou este link é parceiro da Wise Makers e incluiu pra você um diagnóstico do seu comercial, um plano de ação de 3 meses e o acesso ao portal da Wise Makers.",
      botao: "Quero meu diagnóstico",
      nota: "Cadastro em 2 minutos. Sem cartão.",
    }),
    // Números do site da Wise Makers (contadores de wisemakers.com.br, lidos em 10/12/2026)
    quem: bloco({
      eyebrow: "Quem é a Wise Makers",
      titulo: "A Wise Makers estrutura o comercial de indústrias e empresas B2B.",
      texto: "Somos uma consultoria de estrutura e gestão comercial de Maringá, no Paraná. O seu fornecedor trouxe esse trabalho até você.",
      itens: [
        { titulo: "+225", texto: "empresas com o processo comercial estruturado" },
        { titulo: "+100", texto: "times de vendas capacitados" },
        { titulo: "+5.000", texto: "reuniões de estruturação comercial" },
      ],
    }),
    logos: bloco({ titulo: "Algumas das empresas que estruturaram o comercial com a Wise Makers" }),
    // O problema contado como uma fase natural do crescimento, nunca como defeito da empresa (pedido de 10/12/2026)
    momento: bloco({
      eyebrow: "O momento da sua empresa",
      titulo: "Toda empresa que cresce chega num ponto em que o comercial pede mais estrutura.",
      texto: "No começo, o comercial gira em torno do dono ou de um time pequeno que aprendeu junto com ele. E funciona: foi assim que a maioria das empresas chegou onde está.",
      itens: [
        { titulo: "Mais clientes, mais vendedores, mais negociações", texto: "Conforme a empresa cresce, tudo acontece ao mesmo tempo, e fica mais difícil enxergar o comercial inteiro: onde estão as melhores oportunidades e por onde começar." },
        { titulo: "Não é falta de esforço", texto: "Normalmente o time trabalha muito, e a empresa tem capacidade pra vender mais do que vende hoje." },
        { titulo: "Um método e um olhar de fora", texto: "Nessa fase, faz diferença ter um método e alguém com experiência pra ajudar a decidir o que fazer primeiro." },
      ],
    }),
    como_funciona: bloco({
      eyebrow: "Como funciona",
      titulo: "Três passos, do cadastro ao seu plano.",
      itens: [
        { titulo: "Cadastro rápido", texto: "Uns 2 minutos aqui na página: a sua empresa, o time comercial e o principal desafio." },
        { titulo: "Reunião de diagnóstico", texto: "Uma consultoria de cerca de 2 horas, online, com a equipe da Wise, que analisa os cinco pilares do seu comercial e mostra onde está o maior potencial. Para empresas {perfil_reuniao}; nas demais, o diagnóstico é online e na hora." },
        { titulo: "Grupo no WhatsApp", texto: "A Wise cria um grupo com você pra reunir as informações da empresa em até 5 dias úteis, sempre com a sua autorização e com os dados protegidos pela LGPD. Depois, numa segunda reunião, você recebe o plano de ação de 3 meses e o acesso ao portal." },
      ],
    }),
    matriz: bloco({
      eyebrow: "O diagnóstico",
      titulo: "Cinco pilares do seu comercial, vistos de cinco ângulos.",
      texto: "O diagnóstico usa a Matriz de Governança Comercial 5x5: cada pilar do comercial é avaliado por cinco critérios, pra mostrar onde está o maior potencial e por onde começar. Na reunião, a equipe da Wise conduz a análise com você.",
    }, false),
    // Não aparece como seção: é a lista ao lado do formulário de cadastro
    incluido: bloco({
      eyebrow: "O que você recebe",
      titulo: "A consultoria que o seu fornecedor incluiu pra você.",
      itens: [
        { titulo: "Reunião de diagnóstico de cerca de 2 horas", texto: "Online, com a equipe da Wise Makers. Para empresas {perfil_reuniao}." },
        { titulo: "Plano de ação de 3 meses", texto: "O que priorizar, quem faz e como medir, apresentado numa segunda reunião e acompanhado pelo portal." },
        { titulo: "Acesso ao portal", texto: "O plano virado em tarefas, o Método Wise, mais de 20 horas de aulas e ferramentas prontas." },
      ],
    }),
    // Formatos depois do diagnóstico (09/12/2026), do preço mais alto ao mais baixo: os avulsos ancoram o preço e a
    // consultoria contínua fecha a seção como a escolha que sai mais em conta por mês. Os preços vêm de VALORES_PADRAO.
    // O último item com planos é o destaque; os anteriores são as âncoras. O campo botao é a frase entre os dois.
    jornada: bloco({
      eyebrow: "Depois do diagnóstico",
      titulo: "Quer seguir com a Wise? Compare os formatos.",
      texto: "O diagnóstico não obriga a nada. Se quiser ajuda pra colocar o plano em prática, quanto mais tempo a Wise fica junto, menos você paga por mês.",
      botao: "Ou fique com a Wise todo mês, pagando bem menos por isso",
      itens: [
        {
          titulo: "2 meses",
          destaque: "Consultoria avulsa",
          texto: "Dois meses fechados: o primeiro pra estruturar, o segundo pra colocar o time pra vender com regra clara.",
          preco: "{preco_avulso_2m}",
          unidade: "pelos 2 meses",
          condicao: "Equivale a {avulso_2m_por_mes} por mês, com 10% de desconto sobre dois meses avulsos.",
          pontos: ["8 encontros semanais de 2 horas", "Metas por vendedor, comissão e bônus", "Playbook do time e reativação da base"],
        },
        {
          titulo: "1 mês",
          destaque: "Consultoria avulsa",
          texto: "Um mês fechado pra tirar o plano do papel com a equipe da Wise do lado.",
          preco: "{preco_avulso_1m}",
          unidade: "pelo mês",
          pontos: ["4 encontros semanais de 2 horas", "Ferramentas estruturadas e equipe treinada", "Perspectiva dos próximos 12 meses"],
        },
        {
          titulo: "Consultoria contínua",
          destaque: "O formato mais vantajoso",
          texto: "A Wise entra na rotina do seu comercial todo mês e acompanha o plano até virar resultado. Você escolhe o ritmo dos encontros.",
          planos: [
            { titulo: "4 encontros por mês, um por semana", preco: "{preco_continuidade_4}", unidade: "por mês", ganho: "{economia_continuidade_4} a menos por mês que o avulso, com os mesmos 4 encontros" },
            { titulo: "2 encontros por mês, de 3 a 4 horas", preco: "{preco_continuidade}", unidade: "por mês", ganho: "{economia_continuidade} a menos por mês que o avulso" },
          ],
          pontos: [
            "Leitura dos indicadores comerciais do mês",
            "Gestão do time de vendas",
            "Aquisição de clientes novos",
            "Retenção e venda pra quem já é cliente",
          ],
        },
      ],
      nota: "Cada formato é contratado sozinho, sem precisar passar pelos outros. Na reunião de diagnóstico, a Wise mostra qual faz mais sentido pra sua empresa.",
    }),
    // Área da empresa no portal (desde 11/12/2026, no lugar do antigo Wise Hub): plano, tarefas, aulas, Método Wise e ferramentas
    valor: bloco({
      eyebrow: "Portal da empresa",
      titulo: "O portal coloca o plano em prática no dia a dia do seu time.",
      texto: "É a plataforma da Wise Makers pra estruturar o comercial passo a passo, no computador ou no celular, no ritmo da sua empresa.",
      nota: "O diagnóstico, o plano e o portal valem {valor_total}. Pra você, sai de graça.",
      itens: [
        { titulo: "Método Wise", texto: "O passo a passo pra estruturar o seu comercial em 22 etapas, com o painel da sua evolução." },
        { titulo: "Mais de 20 horas de treinamentos", texto: "Pra você e pro seu time, com casos reais de empresas B2B." },
        { titulo: "Plano em tarefas", texto: "Cada ação do plano com dono, prazo e uma sugestão de como fazer." },
        { titulo: "Ferramentas prontas", texto: "Calculadoras, planilhas e checklists pra usar na rotina do time." },
      ],
    }),
    cases: bloco({
      eyebrow: "Cases",
      titulo: "Alguns cases, empresa por empresa.",
      texto: "Indústrias e empresas B2B que estruturaram o comercial com a Wise Makers.",
      nota: "Cada case compara os meses de trabalho com a Wise com os mesmos meses do ano anterior.",
    }),
    depoimentos: bloco({ eyebrow: "Resultados", titulo: "Quem estruturou o comercial com a Wise Makers conta o resultado." }),
    gratis: bloco({
      eyebrow: "Por que é de graça",
      titulo: "Seu fornecedor incluiu a consultoria. Continuar com a Wise é escolha sua.",
      texto: "O fornecedor que te enviou este link é parceiro da Wise Makers e escolheu oferecer essa consultoria pros clientes dele. Pra você, não tem custo nem compromisso: o diagnóstico, o plano e o acesso ao portal ficam com você.",
      itens: [
        { titulo: "A Wise ganha se você quiser continuar", texto: "Muitas empresas, depois de ver o plano, decidem colocar tudo em prática junto com a Wise. Os formatos estão logo abaixo." },
        { titulo: "Ninguém vai ficar te ligando", texto: "A equipe da Wise fala com você na reunião que você marcar e no grupo do seu diagnóstico. Fora isso, só se você pedir." },
        { titulo: "Seus dados ficam com você", texto: "O resultado do diagnóstico só vai para o seu fornecedor se você autorizar no cadastro." },
      ],
    }),
    comparacao: bloco({
      eyebrow: "Lado a lado",
      titulo: "Resolver sozinho, contratar à parte ou usar o que o seu fornecedor incluiu.",
      itens: so(
        "Saber onde o comercial tem mais potencial",
        "Plano de ação de 3 meses com prioridades",
        "Formação pra você e o time, mais de 20 horas",
        "Calculadoras, planilhas e checklists prontos",
        "Método aplicado em mais de 225 empresas",
        "Reunião de diagnóstico de 2 horas com a Wise",
      ),
    }, false),
    perguntas: bloco({ eyebrow: "Perguntas frequentes", titulo: "O que todo mundo pergunta antes de começar." }),
    equipe: bloco({ titulo: "Quem está por trás do seu diagnóstico" }),
    cadastro: bloco({
      eyebrow: "Seu diagnóstico",
      titulo: "Se esse é o momento da sua empresa, comece pelo diagnóstico.",
      botao: "Quero meu diagnóstico",
      itens: so("Sem custo e sem cartão", "Sem ligação insistente", "Seus dados só vão para o seu fornecedor com a sua autorização"),
    }),
  },
  perguntas: [
    { pergunta: "Por que é de graça? Qual é o porém?", resposta: "O fornecedor que te enviou este link é parceiro da Wise Makers e incluiu a consultoria pra quem é cliente dele. A Wise ganha se, depois de ver o plano, você quiser continuar com a Wise pra colocar tudo em prática. Isso só acontece se você quiser." },
    { pergunta: "Vão me ligar insistindo?", resposta: "Não. A equipe da Wise fala com você na reunião que você marcar e no grupo do seu diagnóstico. Fora isso, só se você pedir." },
    { pergunta: "Pra que serve o grupo no WhatsApp?", resposta: "Depois da reunião, a Wise cria um grupo com você pra pedir algumas informações da empresa que completam a análise, em até 5 dias úteis. Os dados só são usados com a sua autorização, conforme a LGPD. Com elas, a Wise apresenta o plano de ação de 3 meses numa segunda reunião e libera o acesso ao portal." },
    { pergunta: "O meu fornecedor vai ver os meus dados?", resposta: "Ele fica sabendo que a sua empresa se cadastrou e em que pé está. O resultado do diagnóstico só é compartilhado se você marcar a autorização no cadastro. Suas respostas e seus números ficam com a Wise Makers." },
    { pergunta: "Serve pra minha empresa?", resposta: "Serve pra qualquer empresa com time comercial. Para empresas {perfil_reuniao}, o diagnóstico é numa reunião online com a equipe da Wise. Nos outros casos, você responde um formulário guiado e recebe o plano de ação de 3 meses no portal." },
    { pergunta: "Quanto tempo leva?", resposta: "O cadastro leva uns 2 minutos. A reunião de diagnóstico dura cerca de 2 horas, online ou presencial, no horário combinado pelo WhatsApp. O plano de ação é apresentado numa segunda reunião. Quem está fora do perfil da reunião responde o formulário guiado em uns 20 minutos." },
    { pergunta: "É curso? Vou ter que assistir 20 horas?", resposta: "Não. Primeiro vem o diagnóstico e o plano. O portal tem o Método Wise, as aulas de mais de 20 horas e as ferramentas, e você usa o que fizer sentido, no seu ritmo." },
    { pergunta: "Depois vão me cobrar alguma coisa?", resposta: "Não. O diagnóstico com o plano de ação de 3 meses (valor de referência {valor_diagnostico}) e o acesso ao portal ({valor_hub}) não têm custo e não pedem cartão. Se quiser seguir com a Wise, você escolhe o formato: a consultoria contínua, a partir de {preco_continuidade} por mês, ou um período avulso de 1 mês ({preco_avulso_1m}) ou de 2 meses ({preco_avulso_2m}). Só se você quiser." },
    {
      pergunta: "Quem é a Wise Makers?",
      resposta: "Uma consultoria de estrutura e gestão comercial de Maringá, Paraná. Já estruturou o processo comercial de mais de 225 empresas, capacitou mais de 100 times de vendas e fez mais de 5.000 reuniões de estruturação comercial. Conheça mais ou fale direto com a gente:",
      links: [
        { tipo: "site", rotulo: "Site", url: "https://wisemakers.com.br" },
        { tipo: "instagram", rotulo: "Instagram", url: "https://www.instagram.com/wise.makers/" },
        { tipo: "youtube", rotulo: "YouTube", url: "https://www.youtube.com/@WiseMakers" },
        { tipo: "whatsapp", rotulo: "WhatsApp", url: "https://wa.me/5544998588389?text=Ol%C3%A1%2C%20vim%20pela%20p%C3%A1gina%20do%20diagn%C3%B3stico%20da%20Wise%20Makers." },
      ],
    },
  ],
};

export const META_CLIENTE: MetaBloco<BlocoCliente>[] = [
  { chave: "topo", rotulo: "Topo", descricao: "Convite geral, vídeo e o primeiro botão. Não cita parceiro.", ocultavel: false,
    campos: { eyebrow: "Sobretítulo", titulo: "Título", texto: "Texto", botao: "Botão", nota: "Nota ao lado do botão" } },
  { chave: "quem", rotulo: "Quem é a Wise Makers", descricao: "Foto do evento e os números da Wise (número no título, legenda no texto).", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título", texto: "Texto" }, listas: { itens: { rotulo: "Números", comTexto: true, nomeItem: "número" } } },
  { chave: "logos", rotulo: "Faixa de logos", descricao: "Logos de clientes da Wise Makers.", ocultavel: true, campos: { titulo: "Título" } },
  { chave: "momento", rotulo: "O momento da empresa", descricao: "O problema como fase do crescimento, com falas de clientes.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título", texto: "Texto" }, listas: { itens: { rotulo: "Pontos", comTexto: true, nomeItem: "ponto" } } },
  { chave: "como_funciona", rotulo: "Como funciona", descricao: "Os passos até o plano.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título" }, listas: { itens: { rotulo: "Passos", comTexto: true, nomeItem: "passo" } } },
  { chave: "matriz", rotulo: "O diagnóstico (Matriz 5x5)", descricao: "Os cinco pilares e os cinco critérios da matriz.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título", texto: "Texto" } },
  { chave: "valor", rotulo: "Portal e valores", descricao: "O que tem no portal, a tela do portal e o quadro com os valores de referência.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título", texto: "Texto", nota: "Frase do valor" }, listas: { itens: { rotulo: "O que tem no portal", comTexto: true, nomeItem: "item" } } },
  { chave: "depoimentos", rotulo: "Resultados e depoimentos", descricao: "Os números dos clientes, os vídeos e as falas.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título" } },
  { chave: "cases", rotulo: "Cases de resultado", descricao: "Os cases ativos da aba Cases, com a média calculada pelo banco.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título", texto: "Texto", nota: "Como o crescimento é medido" } },
  { chave: "gratis", rotulo: "Por que é de graça", descricao: "Quem paga a consultoria e o que acontece depois.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título", texto: "Texto" }, listas: { itens: { rotulo: "Pontos", comTexto: true, nomeItem: "ponto" } } },
  { chave: "jornada", rotulo: "Formatos depois do diagnóstico", descricao: "Os formatos pra seguir com a Wise, com os preços da proposta comercial pelos marcadores.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título", texto: "Texto", botao: "Frase entre os avulsos e a contínua", nota: "Nota abaixo dos formatos" }, listas: { itens: { rotulo: "Formatos", comTexto: true, nomeItem: "formato" } } },
  { chave: "comparacao", rotulo: "Comparação", descricao: "Tabela: sozinho, contratando à parte e incluído pelo fornecedor.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título" }, listas: { itens: { rotulo: "Linhas da tabela", comTexto: false, nomeItem: "linha" } } },
  { chave: "perguntas", rotulo: "Perguntas frequentes", descricao: "Título da seção. As perguntas ficam no quadro abaixo.", ocultavel: true,
    campos: { eyebrow: "Sobretítulo", titulo: "Título" } },
  { chave: "equipe", rotulo: "Fotos da equipe", descricao: "Quem está por trás do diagnóstico.", ocultavel: true, campos: { titulo: "Título" } },
  { chave: "incluido", rotulo: "O que você recebe", descricao: "A lista ao lado do formulário de cadastro.", ocultavel: false,
    campos: {}, listas: { itens: { rotulo: "Entregas", comTexto: true, nomeItem: "entrega" } } },
  { chave: "cadastro", rotulo: "Cadastro", descricao: "Formulário simples, o aviso do WhatsApp e as garantias.", ocultavel: false,
    campos: { eyebrow: "Sobretítulo", titulo: "Título", botao: "Botão de envio" },
    listas: { itens: { rotulo: "Garantias", comTexto: false, nomeItem: "garantia" } } },
];
