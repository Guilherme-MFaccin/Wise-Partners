// Diagnóstico Comercial 360, autopreenchimento: cálculos sobre as respostas do formulário v2.
// Sem importações: o mesmo arquivo roda no navegador (Vite) e nas funções de borda (Deno).
// Regras da metodologia: pilar = média das 5 frases; ângulo = média dos 5 pilares;
// "Não sei" (0) fica fora das médias; respostas objetivas só limitam nota, nunca aumentam.

// ---------- tipos ----------
export type Opcao = { v: string; r: string; d?: string };
export type Campo = {
  id: string; formato: string; rotulo: string; exemplo?: string; exemplos?: Record<string, string>; ajuda?: string;
  opcoes?: Opcao[]; outro?: boolean; opcoesDe?: string; percentual?: boolean; unidade?: string; naoSei?: boolean;
  semNaoSei?: boolean; ditado?: boolean; anexo?: boolean; modo?: string; min?: number; max?: number; semMilhar?: boolean;
  naoSoDono?: boolean; maximo?: number; comDe?: string;
  se?: { campo: string; em?: string[]; preenchido?: boolean; diferente?: string };
};
export type VisualGuia =
  | { tipo: "conta"; titulo?: string; itens: ({ rotulo: string; valor: string; op?: undefined } | { op: "+" | "−" | "×" | "÷" | "="; rotulo?: undefined; valor?: undefined })[] }
  | { tipo: "fluxo"; titulo?: string; passos: string[]; destaque?: number }
  | { tipo: "escada"; titulo?: string; niveis: { rotulo: string; d?: string }[]; ideal?: number }
  | { tipo: "divisao"; titulo?: string; partes: { rotulo: string; pct: number }[] }
  | { tipo: "meses"; titulo?: string; valores: ("fraco" | "normal" | "forte")[] }
  | { tipo: "lista"; titulo?: string; linhas: { rotulo: string; valor: string }[] };
/** Explicação do "i": por que, como responder, onde buscar, o bom caminho, diagrama e exemplos. */
export type Guia = { paragrafos: string[]; onde?: { icone: string; texto: string }[]; bom?: string; vago?: string; visual?: VisualGuia };
/** Explicação das 5 frases de um pilar: como dar a nota e o que conta como 4 ou 5 em cada ângulo. */
export type GuiaFrases = { paragrafos: string[]; criterios?: Record<string, string> };
export type Pergunta = {
  id: string; roteiro?: string; essencial?: boolean; minutos?: number; angulo?: string; texto: string;
  textoSoDono?: string; porque?: string; ajuda?: string; campos: Campo[]; guia?: Guia;
};
export type ItemDados = { id: string; roteiro?: string; essencial?: boolean; tipo?: string; texto: string; ajuda?: string };
export type Etapa = {
  id: string; tipo: "combinados" | "perguntas" | "pilar" | "dados"; titulo: string; curto?: string; pergunta?: string;
  descricao?: string; pilar?: string; numero?: number; frases?: Record<string, string>; perguntas?: Pergunta[];
  itens?: ItemDados[]; privacidade?: string; guia?: { sistema: string; passos: string }[]; retrato?: boolean;
  complementos?: boolean; minutos?: number; guia_frases?: GuiaFrases;
};
export type Questionario = {
  versao: string; titulo: string; roteiro?: string;
  escala: { nota: number; rotulo: string }[];
  angulos: { chave: string; nome: string }[];
  regra_frases: string; combinados: string[]; pesquisa: string; dores: Opcao[]; etapas: Etapa[];
};
export type Resposta = {
  v?: unknown; em?: string; o?: "informado" | "calculado" | "estimado";
  outro?: string; pct?: Record<string, number>; c?: string; x?: string; anexos?: string[]; calc?: Record<string, unknown>;
};
export type Respostas = Record<string, Resposta>;
export type Contexto = { faixa?: string | null; empresa?: string | null; parceiro?: string | null; hoje?: string };

// ---------- utilidades ----------
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const val = (r: Respostas, id: string) => r?.[id]?.v;
const media = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
export const brl = (v: number | null | undefined) =>
  typeof v === "number" ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }) : "";
const pct = (v: number) => `${Math.round(v)}%`;

/** Faixas do cadastro: valor central por mês, para quando o faturamento exato não veio. */
export const FAIXAS: Record<string, { rotulo: string; centro: number; ordem: number }> = {
  ate_50k: { rotulo: "Até R$ 50 mil", centro: 35000, ordem: 0 },
  "50k_100k": { rotulo: "De R$ 50 mil a R$ 100 mil", centro: 75000, ordem: 50 },
  "100k_200k": { rotulo: "De R$ 100 mil a R$ 200 mil", centro: 150000, ordem: 100 },
  "200k_300k": { rotulo: "De R$ 200 mil a R$ 300 mil", centro: 250000, ordem: 200 },
  "300k_500k": { rotulo: "De R$ 300 mil a R$ 500 mil", centro: 400000, ordem: 300 },
  acima_500k: { rotulo: "Acima de R$ 500 mil", centro: 650000, ordem: 500 },
};

export function todasPerguntas(cfg: Questionario): Pergunta[] {
  return cfg.etapas.flatMap((e) => e.perguntas ?? []);
}
export function campoPorId(cfg: Questionario): Map<string, Campo> {
  const m = new Map<string, Campo>();
  for (const p of todasPerguntas(cfg)) for (const c of p.campos) if (!m.has(c.id)) m.set(c.id, c);
  return m;
}
export function pilares(cfg: Questionario) {
  return cfg.etapas.filter((e) => e.tipo === "pilar");
}

/** O dono é o único vendedor? (time com uma linha marcada como dono, ou ninguém além do dono). */
export function soDono(r: Respostas): boolean {
  const time = val(r, "time");
  if (!Array.isArray(time) || !time.length) return false;
  return time.length === 1 && (time[0] as { funcao?: string })?.funcao === "dono";
}

/** Regra de exibição de um campo (o "se" da configuração). */
export function campoVisivel(c: Campo, r: Respostas): boolean {
  if (c.naoSoDono && soDono(r)) return false;
  if (!c.se) return true;
  const v = val(r, c.se.campo);
  if (c.se.preenchido) return v !== undefined && v !== null && v !== "" && v !== "nao_sei";
  if (c.se.diferente !== undefined) return v !== undefined && v !== null && v !== "" && v !== c.se.diferente;
  if (c.se.em) return Array.isArray(v) ? v.some((x) => c.se!.em!.includes(String(x))) : c.se.em.includes(String(v));
  return true;
}

export function respondido(c: Campo, r: Respostas): boolean {
  const x = r?.[c.id];
  if (!x) return false;
  const v = x.v;
  if (v === undefined || v === null || v === "") return false;
  if (Array.isArray(v)) return v.length > 0;
  return true;
}

/** Uma pergunta conta como respondida quando todos os campos visíveis dela têm resposta. */
export function perguntaRespondida(p: Pergunta, r: Respostas): boolean {
  const vis = p.campos.filter((c) => campoVisivel(c, r));
  const exigidos = vis.filter((c) => c.formato !== "texto" || vis.length === 1);
  return exigidos.length > 0 && exigidos.every((c) => respondido(c, r));
}

// ---------- matriz ----------
export const chaveFrase = (pilar: string, angulo: string) => `matriz.${pilar}.${angulo}`;

export function notaFrase(r: Respostas, pilar: string, angulo: string): number | null {
  const v = num(val(r, chaveFrase(pilar, angulo)));
  return v === null ? null : v;
}

export function frasesRespondidas(cfg: Questionario, r: Respostas): number {
  let n = 0;
  for (const p of pilares(cfg)) for (const a of cfg.angulos) if (notaFrase(r, p.pilar!, a.chave) !== null) n++;
  return n;
}

export type Retrato = {
  pilares: { chave: string; nome: string; curto: string; numero: number; media: number | null; notas: Record<string, number | null>; naoSei: number }[];
  angulos: { chave: string; nome: string; media: number | null }[];
  geral: number | null;
  respondidas: number;
  total: number;
  naoSei: number;
  maisFraco: string | null;
  celulasFracas: { pilar: string; angulo: string; nota: number }[];
};

/** Notas por pilar e por ângulo. "Não sei" (0) conta como respondida, mas fica fora das médias. */
export function retrato(cfg: Questionario, r: Respostas, ajustes?: Map<string, number>): Retrato {
  const ps = pilares(cfg);
  const total = ps.length * cfg.angulos.length;
  let respondidas = 0, naoSeiTotal = 0;
  const lista = ps.map((p) => {
    const notas: Record<string, number | null> = {};
    let naoSei = 0;
    const validas: number[] = [];
    for (const a of cfg.angulos) {
      let n = notaFrase(r, p.pilar!, a.chave);
      if (n !== null) respondidas++;
      if (n === 0) { naoSei++; naoSeiTotal++; }
      if (n !== null && n >= 1 && ajustes?.has(chaveFrase(p.pilar!, a.chave))) n = Math.min(n, ajustes.get(chaveFrase(p.pilar!, a.chave))!);
      notas[a.chave] = n !== null && n >= 1 ? n : n === 0 ? 0 : null;
      if (n !== null && n >= 1) validas.push(n);
    }
    return { chave: p.pilar!, nome: p.titulo, curto: p.curto ?? p.titulo, numero: p.numero ?? 0, media: media(validas), notas, naoSei };
  });
  const angulos = cfg.angulos.map((a) => ({
    chave: a.chave, nome: a.nome,
    media: media(lista.map((p) => p.notas[a.chave]).filter((n): n is number => typeof n === "number" && n >= 1)),
  }));
  const comMedia = lista.filter((p) => p.media !== null);
  const geral = media(comMedia.map((p) => p.media!));
  const maisFraco = comMedia.length ? [...comMedia].sort((a, b) => a.media! - b.media!)[0].chave : null;
  const celulas = lista.flatMap((p) => cfg.angulos.map((a) => ({ pilar: p.chave, angulo: a.chave, nota: p.notas[a.chave] })))
    .filter((c): c is { pilar: string; angulo: string; nota: number } => typeof c.nota === "number" && c.nota >= 1)
    .sort((a, b) => a.nota - b.nota);
  const corte = celulas.length ? celulas[Math.min(4, celulas.length - 1)].nota : 0;
  return { pilares: lista, angulos, geral, respondidas, total, naoSei: naoSeiTotal, maisFraco, celulasFracas: celulas.filter((c) => c.nota <= corte).slice(0, 6) };
}

// ---------- percepção x dados ----------
export type Revisao = { pilar: string; angulo: string; nota: number; teto: number; motivo: string; resposta: string };

/** Respostas objetivas que contradizem uma nota 4 ou 5: viram "revisão" e limitam a nota em 3 no plano. */
export function revisoes(cfg: Questionario, r: Respostas): Revisao[] {
  const out: Revisao[] = [];
  const add = (pilar: string, angulo: string, cond: boolean, motivo: string, resposta: string) => {
    const n = notaFrase(r, pilar, angulo);
    if (cond && n !== null && n >= 4 && pilares(cfg).some((p) => p.pilar === pilar)) out.push({ pilar, angulo, nota: n, teto: 3, motivo, resposta });
  };
  const g5 = val(r, "g5"), wpp = val(r, "e8_whatsapp"), crm = val(r, "g7_tem");
  add("governanca", "processo", g5 === "nenhuma", "A nota diz que a rotina de gestão acontece, mas não há reunião comercial.", "Reunião comercial: nenhuma");
  for (const p of ["conversao", "governanca"]) {
    add(p, "tecnologia", wpp === "vendedor" || wpp === "os_dois", "O WhatsApp do vendedor guarda conversas que a empresa não vê.", "WhatsApp no celular do vendedor");
  }
  add("conversao", "tecnologia", crm === "nao", "Sem CRM, as negociações não ficam registradas num lugar só.", "Usam CRM: não");
  add("governanca", "tecnologia", crm === "nao", "Sem CRM, os números dependem de planilha ou memória.", "Usam CRM: não");
  add("governanca", "dados", ["cabeca", "nao_olha"].includes(String(val(r, "g6_fonte"))), "Os números vêm da cabeça ou não são olhados.", "Números de " + (val(r, "g6_fonte") === "cabeca" ? "cabeça" : "ninguém olha"));
  add("governanca", "dados", val(r, "g6_confia") === "pouco", "A própria empresa confia pouco nos números.", "Confiança nos números: pouca");
  add("identidade", "estrategia", val(r, "i2_escrito") === "nao", "O perfil de cliente ideal não está escrito.", "Perfil escrito: não");
  add("identidade", "processo", val(r, "i4_igual") === "nao", "Os vendedores apresentam a empresa de jeitos diferentes.", "Respostas iguais: não");
  add("conversao", "dados", val(r, "c10_registra") === "nao", "O motivo de perda não é registrado.", "Motivo registrado: não");
  add("conversao", "processo", val(r, "c11") === "nao", "Não existe material ou roteiro de venda.", "Roteiro de venda: não existe");
  add("conversao", "processo", val(r, "c6_retornos") === "0", "Ninguém volta a falar com o cliente depois da proposta.", "Retornos depois da proposta: nenhum");
  add("expansao", "dados", val(r, "x1_regra") === "nao", "Não existe regra para dizer quando um cliente ficou inativo.", "Regra de inativo: não há");
  add("demanda", "processo", val(r, "d6_faz") === "nao", "O time não vai atrás de clientes novos.", "Prospecção: não");
  add("governanca", "estrategia", val(r, "g4_como") === "nao_ha", "Não há meta definida.", "Meta: não há");
  add("governanca", "pessoas", Array.isArray(val(r, "g9_fica")) && (val(r, "g9_fica") as string[]).includes("nada"), "Se um vendedor sai, nada fica com a empresa.", "Fica com a empresa: nada");
  return out;
}

export function ajustesDeRevisao(rv: Revisao[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const x of rv) m.set(chaveFrase(x.pilar, x.angulo), x.teto);
  return m;
}

// ---------- números e alertas ----------
export function faturamentoMensal(r: Respostas, faixa?: string | null): { valor: number | null; origem: "informado" | "estimado" | "faixa" | null } {
  const v = num(val(r, "e2_fat"));
  if (v !== null && v > 0) return { valor: v, origem: val(r, "e2_fat_origem") === "estimado" ? "estimado" : "informado" };
  const calc = r?.dados_pedidos?.calc as { fat_mensal_12m?: number } | undefined;
  if (calc?.fat_mensal_12m) return { valor: calc.fat_mensal_12m, origem: "informado" };
  if (faixa && FAIXAS[faixa]) return { valor: FAIXAS[faixa].centro, origem: "faixa" };
  return { valor: null, origem: null };
}
export function metaAnual(r: Respostas): number | null {
  return val(r, "e2_meta_tipo") === "valor" ? num(val(r, "e2_meta")) : null;
}
export function vendedores(r: Respostas): number {
  const t = val(r, "time");
  return Array.isArray(t) ? t.filter((p: { funcao?: string }) => p?.funcao !== "gestor" && p?.funcao !== "pre_vendas").length : 0;
}

export type Alerta = { id: string; texto: string; pergunta: string };

/** Avisos de coerência mostrados enquanto a pessoa preenche. Nunca travam o envio. */
export function alertasCoerencia(r: Respostas, faixa?: string | null): Alerta[] {
  const out: Alerta[] = [];
  const fat = num(val(r, "e2_fat"));
  const meta = metaAnual(r);
  if (fat && meta) {
    const anual = fat * 12;
    if (meta < anual * 0.6) out.push({ id: "meta_mensal", pergunta: "e2", texto: `A meta do ano (${brl(meta)}) é menor que 12 meses do faturamento de hoje (${brl(anual)}). Ela é do ano inteiro? Se for por mês, multiplique por 12.` });
    else if (meta > anual * 2) out.push({ id: "escada", pergunta: "e2", texto: `A meta pede mais que o dobro do que a empresa vende hoje (${brl(anual)} no ano). O plano vai sugerir uma meta em escada, mês a mês, ao lado da sua.` });
  }
  const ticket = num(val(r, "e5_ticket")), pedidos = num(val(r, "e5_pedidos"));
  const base = fat ?? (faixa && FAIXAS[faixa] ? FAIXAS[faixa].centro : null);
  if (ticket && pedidos && base) {
    const conta = ticket * pedidos;
    const dif = Math.abs(conta - base) / base;
    if (dif > 0.35) out.push({ id: "ticket_pedidos", pergunta: "e5", texto: `Valor do pedido vezes pedidos por mês dá ${brl(conta)}, e o faturamento informado é ${brl(base)}. Vale conferir um dos dois.` });
  }
  const prods = val(r, "produtos");
  if (Array.isArray(prods) && prods.length) {
    const soma = prods.reduce((a: number, p: { pct?: number }) => a + (num(p?.pct) ?? 0), 0);
    if (soma > 0 && Math.abs(soma - 100) > 5) out.push({ id: "produtos_100", pergunta: "e6", texto: `As participações dos produtos somam ${pct(soma)}. O ideal é chegar perto de 100%.` });
  }
  const orig = r?.d1_origens?.pct;
  if (orig) {
    const soma = Object.values(orig).reduce((a, b) => a + (num(b) ?? 0), 0);
    if (soma > 0 && Math.abs(soma - 100) > 5) out.push({ id: "origens_100", pergunta: "d1", texto: `As origens das vendas somam ${pct(soma)}. O ideal é chegar perto de 100%.` });
  }
  const cont = num(val(r, "d2_contatos")), cli = num(val(r, "d2_clientes"));
  if (cont !== null && cli !== null && cli > cont) out.push({ id: "contatos_clientes", pergunta: "d2", texto: "Há mais clientes novos do que contatos novos por mês. Contato novo é toda pessoa nova que conversou com a empresa, comprando ou não." });
  return out;
}

/** Até 4 números calculados na hora, depois da parte 2 de "Sua empresa em números". */
export function miniRetrato(r: Respostas, faixa?: string | null): { rotulo: string; valor: string; nota?: string }[] {
  const out: { rotulo: string; valor: string; nota?: string }[] = [];
  const f = faturamentoMensal(r, faixa);
  const meta = metaAnual(r);
  if (f.valor) out.push({ rotulo: "Faturamento por mês", valor: brl(f.valor), nota: f.origem === "faixa" ? "Hipótese: centro da faixa do cadastro" : f.origem === "estimado" ? "Estimativa sua" : undefined });
  if (f.valor && meta) {
    const falta = meta / 12 - f.valor;
    out.push({ rotulo: "Distância até a meta", valor: falta > 0 ? `${brl(falta)} por mês` : "Meta já coberta", nota: falta > 0 ? `${pct((falta / f.valor) * 100)} acima de hoje` : undefined });
  }
  const ticket = num(val(r, "e5_ticket"));
  if (ticket && meta && f.valor && meta / 12 > f.valor) out.push({ rotulo: "Vendas a mais por mês", valor: String(Math.ceil((meta / 12 - f.valor) / ticket)), nota: `Com pedidos de ${brl(ticket)}` });
  const vend = vendedores(r);
  if (f.valor && vend > 0) out.push({ rotulo: "Venda por pessoa que vende", valor: brl(f.valor / vend), nota: `${vend} ${vend === 1 ? "pessoa" : "pessoas"}` });
  const conc = concentracaoTime(r);
  if (conc && out.length < 4) out.push({ rotulo: "Concentração da venda", valor: pct(conc.pct), nota: `Em ${conc.quem}` });
  const prods = val(r, "produtos");
  if (Array.isArray(prods) && prods.length && out.length < 4) {
    const top = [...prods].sort((a: { pct?: number }, b: { pct?: number }) => (num(b?.pct) ?? 0) - (num(a?.pct) ?? 0))[0] as { nome?: string; pct?: number };
    if (num(top?.pct)) out.push({ rotulo: "Produto que mais vende", valor: pct(top.pct!), nota: top.nome });
  }
  return out.slice(0, 4);
}

/** Faixas de venda por pessoa do time, para a frase "Uma pessoa responde por X% da venda". */
export const FAIXA_VENDA_PESSOA: Record<string, number> = { ate20k: 10000, "20a50k": 35000, "50a100k": 75000, "100a200k": 150000, mais200k: 250000 };
export function concentracaoTime(r: Respostas): { pct: number; quem: string } | null {
  const t = val(r, "time");
  if (!Array.isArray(t) || t.length < 2) return null;
  const vals = t.map((p: { faixa?: string; nome?: string; funcao?: string }) => ({ v: FAIXA_VENDA_PESSOA[p?.faixa ?? ""] ?? 0, quem: p?.nome || p?.funcao || "uma pessoa" }));
  const soma = vals.reduce((a, b) => a + b.v, 0);
  if (!soma) return null;
  const top = vals.sort((a, b) => b.v - a.v)[0];
  return { pct: (top.v / soma) * 100, quem: top.quem === "dono" ? "o dono" : top.quem };
}

// ---------- meta em escada ----------
const PESO_MES: Record<string, number> = { fraco: 0.85, normal: 1, forte: 1.15 };
export const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export type MetaEscada = {
  base_mensal: number; meta_anual: number | null; escada: { mes: string; valor: number }[];
  total_escada: number; crescimento_mes: number; hipotese: boolean; leitura: string;
};

/** Sobe a partir do faturamento de hoje com crescimento constante (no máximo 4% ao mês), ajustado pela época do ano. */
export function metaEscada(r: Respostas, faixa?: string | null, inicioMes = new Date().getMonth()): MetaEscada | null {
  const f = faturamentoMensal(r, faixa);
  if (!f.valor) return null;
  const meta = metaAnual(r);
  const meses = val(r, "e7_meses");
  const pesos = Array.from({ length: 12 }, (_, i) => PESO_MES[Array.isArray(meses) ? String(meses[i] ?? "normal") : "normal"] ?? 1);
  const mediaPeso = pesos.reduce((a, b) => a + b, 0) / 12;
  const saz = pesos.map((p) => p / mediaPeso);
  const soma = (g: number) => Array.from({ length: 12 }, (_, k) => f.valor! * Math.pow(1 + g, k + 1) * saz[(inicioMes + k) % 12]).reduce((a, b) => a + b, 0);
  let g = 0.02;
  if (meta) {
    let lo = 0, hi = 0.04;
    if (soma(hi) <= meta) g = hi; else if (soma(0) >= meta) g = 0; else {
      for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (soma(m) < meta) lo = m; else hi = m; }
      g = hi;
    }
  }
  const escada = Array.from({ length: 12 }, (_, k) => ({ mes: MESES[(inicioMes + k) % 12], valor: Math.round((f.valor! * Math.pow(1 + g, k + 1) * saz[(inicioMes + k) % 12]) / 100) * 100 }));
  const total = escada.reduce((a, b) => a + b.valor, 0);
  const leitura = meta
    ? total >= meta * 0.98
      ? `Com crescimento de ${(g * 100).toFixed(1).replace(".", ",")}% ao mês sobre ${brl(f.valor)}, a empresa chega à meta de ${brl(meta)} no ano.`
      : `Crescendo ${(g * 100).toFixed(1).replace(".", ",")}% ao mês, um ritmo forte e possível, a empresa chega a ${brl(total)} em 12 meses, abaixo da meta de ${brl(meta)}. Os degraus abaixo são o caminho; a diferença pede mais estrutura antes.`
    : `Sem meta informada, a escada mostra o efeito de crescer 2% ao mês sobre ${brl(f.valor)}.`;
  return { base_mensal: f.valor, meta_anual: meta, escada, total_escada: total, crescimento_mes: g, hipotese: f.origem !== "informado", leitura };
}

// ---------- três pontos que travam ----------
const DOR_PILAR: Record<string, string> = {
  contatos: "demanda", conversao: "conversao", recompra: "expansao", dono: "governanca",
  padrao: "conversao", numeros: "governanca", margem: "identidade", time: "governanca",
};
const CONSEQUENCIA: Record<string, string> = {
  identidade: "Sem clareza de para quem vender e por quê, o time gasta energia com clientes que dão pouco resultado e acaba disputando só no preço.",
  demanda: "Sem entrada constante de contatos novos, as vendas dependem da carteira e não acompanham a meta quando ela sobe.",
  conversao: "Sem um jeito de vender combinado, propostas esfriam sem retorno e o resultado muda conforme quem atende.",
  expansao: "Sem cuidar da carteira, clientes param de comprar sem ninguém perceber, e trazer um novo custa mais do que manter.",
  governanca: "Sem rotina, metas ligadas à capacidade e números confiáveis, os problemas aparecem tarde e a venda fica presa ao dono.",
};
const FALA_ANGULO: Record<string, string> = {
  estrategia: "falta uma decisão clara de rumo",
  processo: "falta um jeito combinado de fazer",
  dados: "faltam números para enxergar o que acontece",
  tecnologia: "falta registro em sistema",
  pessoas: "falta dono, preparo ou combinado com as pessoas",
};

function sintomas(pilar: string, r: Respostas, faixa?: string | null): string[] {
  const s: string[] = [];
  const t = (id: string) => val(r, id);
  const n = (id: string) => num(t(id));
  if (pilar === "demanda") {
    if (n("d2_contatos") !== null) s.push(`${n("d2_contatos")} contatos novos por mês${n("d2_clientes") !== null ? ` e ${n("d2_clientes")} clientes novos` : ""}.`);
    if (t("d6_faz") === "nao") s.push("O time não vai atrás de clientes novos.");
    if (t("d3_verba") === "nada") s.push("Não há verba de marketing.");
    const o = r?.d1_origens?.pct;
    if (o?.carteira && o.carteira >= 60) s.push(`${pct(o.carteira)} das vendas vêm de quem já era cliente.`);
  }
  if (pilar === "conversao") {
    const tempo: Record<string, string> = { ate2h: "até 2 horas", mais: "mais de 2 horas" };
    if (tempo[String(t("c2_tempo"))]) s.push(`Primeira resposta ao cliente em ${tempo[String(t("c2_tempo"))]}.`);
    if (t("c6_retornos") === "0") s.push("Nenhum retorno depois de enviar a proposta.");
    if (t("c6_retornos") === "1") s.push("Só um retorno depois da proposta.");
    if (t("c10_registra") === "nao") s.push("O motivo de perda não é registrado.");
    if (t("c7_quem") === "vendedor") s.push("O vendedor dá desconto sem limite combinado.");
  }
  if (pilar === "expansao") {
    const a = n("x1_ativos"), i = n("x1_inativos");
    if (a !== null && i !== null) s.push(`${a} clientes ativos e ${i} inativos.`);
    if (t("x1_regra") === "nao") s.push("Não existe regra para dizer quando um cliente parou.");
    if (t("x5") === "nao") s.push("Nunca fizeram uma ação para trazer clientes parados de volta.");
    const calc = r?.dados_pedidos?.calc as { valiosos_parados?: number } | undefined;
    if (calc?.valiosos_parados) s.push(`${calc.valiosos_parados} clientes valiosos sem comprar há mais de 180 dias (calculado do seu relatório).`);
  }
  if (pilar === "governanca") {
    if (t("g5") === "nenhuma") s.push("Não há reunião comercial.");
    if (t("e9_fora") === "muito" || t("e9_fora") === "parariam") s.push(`Com o dono 30 dias fora, as vendas ${t("e9_fora") === "parariam" ? "parariam" : "cairiam muito"}.`);
    if (t("g4_como") === "nao_ha") s.push("Não há meta definida.");
    if (t("g6_confia") === "pouco") s.push("A empresa confia pouco nos próprios números.");
    const wpp = t("e8_whatsapp");
    if (wpp === "vendedor" || wpp === "os_dois") s.push("As conversas com clientes ficam no WhatsApp do vendedor.");
    const c = concentracaoTime(r);
    if (c && c.pct >= 50) s.push(`Uma pessoa responde por ${pct(c.pct)} da venda.`);
  }
  if (pilar === "identidade") {
    if (t("i2_escrito") === "nao") s.push("O perfil de cliente ideal não está escrito.");
    if (t("i4_igual") === "nao") s.push("Cada vendedor apresenta a empresa de um jeito.");
    const top: Record<string, string> = { "30a50": "de 30% a 50%", mais50: "mais de 50%" };
    if (top[String(t("i5_top10"))]) s.push(`Os 10 maiores clientes somam ${top[String(t("i5_top10"))]} do faturamento.`);
  }
  if (!s.length) {
    const f = faturamentoMensal(r, faixa);
    if (f.valor) s.push(`Faturamento de ${brl(f.valor)} por mês${f.origem !== "informado" ? " (hipótese)" : ""}.`);
  }
  return s.slice(0, 3);
}

export type PontoTrava = {
  ordem: number; pilar: string; titulo: string; nota: number | null; angulo: string; sintoma: string;
  causa_provavel: string; numeros: string[]; consequencia: string; por_que: string;
};

/** Combina as menores notas (já limitadas pelas revisões), as contradições e a dor principal do dono. */
export function tresPontos(cfg: Questionario, r: Respostas, faixa?: string | null): PontoTrava[] {
  const rv = revisoes(cfg, r);
  const ret = retrato(cfg, r, ajustesDeRevisao(rv));
  const dores = Array.isArray(val(r, "f4")) ? (val(r, "f4") as string[]) : [];
  const score = new Map<string, number>();
  for (const p of ret.pilares) score.set(p.chave, p.media ?? 3);
  for (const x of rv) score.set(x.pilar, (score.get(x.pilar) ?? 3) - 0.3);
  dores.forEach((d, i) => { const p = DOR_PILAR[d]; if (p && score.has(p)) score.set(p, score.get(p)! - (0.8 - i * 0.25)); });
  const ordem = [...ret.pilares].sort((a, b) => score.get(a.chave)! - score.get(b.chave)!).slice(0, 3);
  return ordem.map((p, i) => {
    const notas = cfg.angulos.map((a) => ({ a, n: p.notas[a.chave] })).filter((x) => typeof x.n === "number" && x.n >= 1) as { a: { chave: string; nome: string }; n: number }[];
    const fraco = notas.sort((x, y) => x.n - y.n)[0]?.a ?? cfg.angulos[0];
    const etapa = pilares(cfg).find((e) => e.pilar === p.chave)!;
    const frase = etapa.frases?.[fraco.chave] ?? "";
    const sint = sintomas(p.chave, r, faixa);
    const revDoPilar = rv.filter((x) => x.pilar === p.chave);
    const dor = dores.findIndex((d) => DOR_PILAR[d] === p.chave);
    const porque = [
      p.media !== null ? `Nota ${String(p.media).replace(".", ",")} de 5 no pilar` : "Pilar sem notas suficientes",
      revDoPilar.length ? `${revDoPilar.length === 1 ? "uma resposta" : `${revDoPilar.length} respostas`} que pedem revisão da nota` : "",
      dor >= 0 ? `é a dor número ${dor + 1} que você apontou` : "",
    ].filter(Boolean).join(", ") + ".";
    return {
      ordem: i + 1, pilar: p.chave, titulo: etapa.titulo, nota: p.media, angulo: fraco.chave,
      sintoma: sint[0] ?? `A frase "${frase}" acontece pouco hoje.`,
      causa_provavel: `No ângulo ${fraco.nome.toLowerCase()}, ${FALA_ANGULO[fraco.chave]}: a frase "${frase}" recebeu ${p.notas[fraco.chave] ?? "?"} de 5.`,
      numeros: sint.slice(sint[0] ? 1 : 0),
      consequencia: CONSEQUENCIA[p.chave] ?? "",
      por_que: porque,
    };
  });
}

// ---------- ações do plano ----------
type AcaoBase = [string, string, string, string, number];
const ACOES: Record<string, AcaoBase> = {
  "identidade.estrategia": ["Escrever o perfil do cliente ideal", "Uma página com quem é o cliente ideal, por que ele compra da empresa e quem não é cliente.", "Página aprovada pelos sócios e lida com o time.", "Sócio", 4],
  "identidade.processo": ["Criar o roteiro de apresentação da empresa", "Roteiro de 2 minutos: quem somos, para quem, por que nós, com 3 provas.", "Todo vendedor apresenta seguindo o roteiro.", "Gestor comercial", 4],
  "identidade.dados": ["Separar o faturamento por segmento e região", "Tabela com faturamento e margem por segmento e região nos últimos 12 meses.", "Tabela revisada na reunião comercial.", "Gestor comercial", 3],
  "identidade.tecnologia": ["Marcar o perfil de cada cliente no sistema", "Campo de perfil (A, B ou C) preenchido em cada cliente da carteira.", "Ao menos 80% da carteira marcada.", "Gestor comercial", 6],
  "identidade.pessoas": ["Treinar a frase de valor com o time", "A frase de por que escolher a empresa, treinada em uma reunião.", "Cada vendedor fala a frase sem ler.", "Gestor comercial", 2],
  "demanda.estrategia": ["Definir de onde virão os clientes novos", "Lista de 2 ou 3 canais prioritários, com meta de contatos novos por mês em cada um.", "Canais e metas aprovados pelos sócios.", "Sócio", 3],
  "demanda.processo": ["Montar a rotina de prospecção", "Rotina semanal: quantos contatos, por qual canal, em que dia e horário. Prospecção é ir atrás de clientes novos.", "Rotina rodando há 2 semanas seguidas.", "Gestor comercial", 4],
  "demanda.dados": ["Medir contatos novos e clientes novos por mês", "Planilha ou painel com contatos, orçamentos e clientes novos por origem.", "Primeiro mês medido e apresentado.", "Gestor comercial", 3],
  "demanda.tecnologia": ["Registrar todo contato novo num lugar só", "Todos os contatos novos entram no CRM (o sistema que guarda clientes e negociações) ou numa planilha única.", "Nenhum contato da semana fora do registro.", "Gestor comercial", 4],
  "demanda.pessoas": ["Dar dono para a busca de clientes novos", "Nome de quem prospecta, com horas reservadas na agenda da semana.", "Horas na agenda e primeira semana cumprida.", "Sócio", 2],
  "conversao.estrategia": ["Definir as etapas da venda", "Etapas escritas, do primeiro contato ao fechamento, com o que faz o cliente passar de uma para outra.", "Etapas aprovadas e usadas no registro das negociações.", "Gestor comercial", 3],
  "conversao.processo": ["Combinar resposta, proposta e retorno", "Prazo da primeira resposta, um modelo de proposta e 3 retornos marcados depois de cada proposta.", "As propostas da semana seguem o modelo e têm retorno marcado.", "Gestor comercial", 6],
  "conversao.dados": ["Medir quantas propostas viram venda", "Taxa de fechamento por vendedor e motivo de cada perda registrado.", "Um mês medido, com os motivos de perda.", "Gestor comercial", 3],
  "conversao.tecnologia": ["Levar as negociações para o CRM", "Toda proposta aberta registrada com valor, etapa e próximo passo.", "Nenhuma proposta aberta fora do sistema.", "Gestor comercial", 6],
  "conversao.pessoas": ["Treinar o time no jeito de vender", "Duas sessões de treino com casos reais de propostas ganhas e perdidas.", "Treinos feitos, com os combinados escritos.", "Gestor comercial", 4],
  "expansao.estrategia": ["Escolher os clientes para crescer e reativar", "Lista dos clientes com mais potencial e dos clientes valiosos que pararam de comprar.", "Lista aprovada, com um responsável por cliente.", "Sócio", 3],
  "expansao.processo": ["Criar a rotina de pós-venda e de reativação", "Contato combinado depois da entrega e tentativa de volta para clientes parados.", "Rotina rodando há 2 semanas seguidas.", "Gestor comercial", 4],
  "expansao.dados": ["Definir quando um cliente vira inativo", "Regra de inatividade (sugestão: 180 dias sem comprar) e a contagem de ativos e inativos.", "Ativos e inativos no relatório do mês.", "Gestor comercial", 2],
  "expansao.tecnologia": ["Gerar a lista de clientes esfriando", "Lista mensal dos clientes que passaram do intervalo normal de compra.", "A lista sai todo mês e alguém liga para eles.", "Gestor comercial", 4],
  "expansao.pessoas": ["Dar dono para cada cliente da carteira", "Cada cliente ativo com um vendedor responsável.", "Carteira dividida e conhecida pelo time.", "Gestor comercial", 3],
  "governanca.estrategia": ["Ligar a meta à capacidade do time", "Meta do ano dividida por mês e por pessoa, com o número de vendas que ela exige.", "Meta dividida e apresentada ao time.", "Sócio", 4],
  "governanca.processo": ["Começar a reunião comercial semanal", "Reunião de 30 minutos com pauta fixa: números, negócios travados e combinados.", "4 reuniões seguidas feitas.", "Gestor comercial", 2],
  "governanca.dados": ["Montar o painel de números do comercial", "Painel com vendas, propostas, taxa de fechamento e clientes novos, atualizado toda semana.", "Painel usado na reunião semanal.", "Gestor comercial", 6],
  "governanca.tecnologia": ["Tirar os dados da cabeça e do celular", "Contatos, histórico e propostas guardados num sistema da empresa, e não no WhatsApp pessoal.", "Um vendedor novo acharia tudo sem perguntar.", "Sócio", 6],
  "governanca.pessoas": ["Combinar papéis, metas e remuneração", "Papel de cada pessoa, meta individual e regra de comissão por escrito.", "Cada pessoa confirmou o combinado.", "Sócio", 4],
};

const iso = (d: Date) => d.toISOString().slice(0, 10);
function somaDias(base: string, dias: number) { const d = new Date(base + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + dias); return iso(d); }
function diaUtil(data: string) {
  const d = new Date(data + "T12:00:00Z"); const s = d.getUTCDay();
  if (s === 6) d.setUTCDate(d.getUTCDate() - 1); if (s === 0) d.setUTCDate(d.getUTCDate() - 2);
  return iso(d);
}

// ---------- dados que faltam e hipóteses ----------
export function dadosQueFaltam(cfg: Questionario, r: Respostas): { dado: string; por_que_importa: string; onde_buscar: string; prazo_sugerido?: string }[] {
  const out: { dado: string; por_que_importa: string; onde_buscar: string; prazo_sugerido?: string }[] = [];
  for (const p of todasPerguntas(cfg).filter((p) => p.essencial)) {
    const falta = p.campos.filter((c) => campoVisivel(c, r) && !["texto", "longo"].includes(c.formato))
      .some((c) => !respondido(c, r) || r[c.id]?.v === "nao_sei");
    if (falta) out.push({ dado: p.texto, por_que_importa: p.porque ?? "", onde_buscar: "Responder no formulário ou na conversa com a Wise." });
  }
  const dados = cfg.etapas.find((e) => e.tipo === "dados");
  for (const it of dados?.itens ?? []) {
    const s = r[it.id]?.v;
    if (s === "depois") out.push({ dado: it.texto, por_que_importa: "Deixa os números do plano exatos.", onde_buscar: it.ajuda ?? "", prazo_sugerido: "Até 5 dias úteis" });
  }
  return out.slice(0, 12);
}

export function hipotesesUsadas(r: Respostas, faixa?: string | null): string[] {
  const h: string[] = [];
  const f = faturamentoMensal(r, faixa);
  if (f.origem === "faixa") h.push(`Hipótese: faturamento de ${brl(f.valor)} por mês, o centro da faixa informada no cadastro.`);
  if (f.origem === "estimado") h.push(`Hipótese: faturamento de ${brl(f.valor)} por mês, estimado por você.`);
  if (!Array.isArray(val(r, "e7_meses"))) h.push("Hipótese: todos os meses do ano vendem parecido, porque a época do ano não foi informada.");
  if (metaAnual(r) === null) h.push("Hipótese: sem meta informada, a escada usa crescimento de 2% ao mês.");
  return h;
}

// ---------- plano por regras ----------
export function planoPorRegras360(cfg: Questionario, r: Respostas, ctx: Contexto) {
  const hoje = ctx.hoje ?? iso(new Date());
  const rv = revisoes(cfg, r);
  const ret = retrato(cfg, r);
  const pontos = tresPontos(cfg, r, ctx.faixa);
  const escada = metaEscada(r, ctx.faixa, new Date(hoje + "T12:00:00Z").getUTCMonth());
  const quem = String(val(r, "f1_quem") ?? "").trim();
  const ritmo = val(r, "f2_ritmo") === "quinzenal" ? "Quinzenal" : "Semanal";
  const usados = new Set<string>();
  const roteiro = pontos.map((p, i) => {
    const ini = somaDias(hoje, i * 30);
    const angulosOrdem = Object.entries(ret.pilares.find((x) => x.chave === p.pilar)?.notas ?? {})
      .sort((a, b) => (a[1] ?? 9) - (b[1] ?? 9)).map(([a]) => a);
    const chaves = [p.angulo, ...angulosOrdem.filter((a) => a !== p.angulo)].slice(0, 3).map((a) => `${p.pilar}.${a}`);
    if (i === 0 && (val(r, "g5") === "nenhuma" || !val(r, "g5")) && !chaves.includes("governanca.processo")) chaves.push("governanca.processo");
    const acoes = chaves.filter((k) => ACOES[k] && !usados.has(k) && usados.add(k)).map((k, j, lista) => {
      const [titulo, produzir, pronto, cargo, horas] = ACOES[k];
      return {
        id: `M${i + 1}.${j + 1}`, titulo, o_que_produzir: produzir, criterio_pronto: pronto,
        responsavel_cargo: quem && cargo !== "Sócio" ? `${cargo} (${quem})` : cargo,
        prazo: diaUtil(somaDias(ini, Math.round(((j + 1) * 27) / lista.length))),
        esforco: (horas >= 6 ? "alto" : horas >= 3 ? "medio" : "baixo") as "alto" | "medio" | "baixo",
        horas_estimadas: horas, pilar: p.titulo, prioridade: j + 1, depende_de: [] as string[], aula: null,
      };
    });
    return {
      mes: i + 1, inicio: ini, fim: somaDias(ini, 29),
      tema: `Dias ${i * 30} a ${(i + 1) * 30}: ${p.titulo}`,
      objetivo_de_negocio: p.consequencia,
      frentes: [{ nome: p.titulo, acoes }],
      ritual: `Reunião comercial ${ritmo.toLowerCase()} de 30 minutos, abrindo com os números.`,
      indicadores_saida: acoes.map((a) => a.criterio_pronto),
    };
  });
  const f = faturamentoMensal(r, ctx.faixa);
  const meta = metaAnual(r);
  const limita = pontos[0]?.titulo;
  const texto = [
    ret.geral !== null ? `A média das 25 frases da Matriz é ${String(ret.geral).replace(".", ",")} de 5.` : "",
    limita ? `O que mais segura as vendas hoje está em ${limita}.` : "",
    f.valor ? `A empresa fatura ${f.origem === "informado" ? "" : "cerca de "}${brl(f.valor)} por mês${meta ? ` e quer chegar a ${brl(meta)} no ano` : ""}.` : "",
    "Os 90 dias atacam os três pontos que travam, um a cada 30 dias.",
  ].filter(Boolean).join(" ");
  const percepcao = rv.map((x) => {
    const et = pilares(cfg).find((e) => e.pilar === x.pilar)!;
    return { tema: `${et.titulo}, ${cfg.angulos.find((a) => a.chave === x.angulo)?.nome}`, versao_reuniao: `Nota ${x.nota}: "${et.frases?.[x.angulo]}"`, versao_dados: x.resposta, leitura: `${x.motivo} No plano, a nota conta como no máximo ${x.teto} até a revisão.` };
  });
  const dados = r?.dados_pedidos?.calc as Record<string, number | null> | undefined;
  return {
    capa: {
      titulo: "Plano de ação de 90 dias", cliente: ctx.empresa ?? undefined, parceiro: ctx.parceiro ?? undefined,
      assinatura: ctx.parceiro ? `Wise Makers em parceria com ${ctx.parceiro}` : "Wise Makers",
      metodologia: "Diagnóstico Comercial 360: formulário guiado e Matriz de Governança Comercial 5x5", inicio_plano: hoje, fim_plano: somaDias(hoje, 90),
    },
    como_ler: "Primeiro o retrato: a nota de cada pilar e de cada ângulo. Depois os três pontos que mais travam as vendas, cada um com o sintoma, a causa provável, os seus números e o que acontece se nada mudar. Por fim, os 90 dias em três blocos de 30, como uma lista de tarefas. O que tiver a palavra Hipótese é estimativa, não número seu.",
    sumario_executivo: { texto, estagio: ret.geral === null ? undefined : ret.geral < 2.5 ? "Inicial" : ret.geral < 3.6 ? "Em estruturação" : "Estruturado", o_que_os_3_meses_resolvem: pontos.map((p) => p.titulo).join(", ") + "." },
    pilares: {
      escala: 5,
      radar: ret.pilares.map((p) => ({ pilar: p.curto, nota: p.media ?? 0 })),
      frase_do_radar: "Média de 1 a 5 das cinco frases de cada pilar. \"Não sei\" fica fora da média.",
      media: ret.geral, pilar_que_limita: limita,
      grade: ret.pilares.map((p) => ({ pilar: p.curto, notas: cfg.angulos.map((a) => ({ angulo: a.nome, nota: p.notas[a.chave] })) })),
      angulos: ret.angulos.map((a) => ({ angulo: a.nome, nota: a.media })),
    },
    tres_pontos: pontos,
    dito_x_dados: percepcao.length ? { resumo: "Algumas notas altas não batem com respostas objetivas. Elas não somam ponto: viram revisão.", divergencias: percepcao } : undefined,
    meta_escada: escada,
    roteiro,
    rituais: [{ nome: `Reunião comercial ${ritmo.toLowerCase()}`, frequencia: ritmo, objetivo: "Olhar os números, destravar negócios e combinar a semana.", pauta: ["Números", "Negócios travados", "Tarefas do plano", "Combinados"], duracao_min: 30, participantes: String(val(r, "f2_quem") ?? "").trim() ? [String(val(r, "f2_quem"))] : ["Sócio", "Gestor comercial", "Vendedores"] }],
    indicadores: { tabela: [
      { indicador: "Vendas no mês", formula: "Soma do valor vendido no mês", linha_base: f.valor, unidade: "R$", fonte_linha_base: f.origem === "informado" ? "Informado" : "Hipótese", meta_mes3: escada ? escada.escada[2].valor : null, frequencia: "Mensal", responsavel: "Sócio" },
      { indicador: "Valor médio do pedido", formula: "Vendas do mês ÷ número de pedidos", linha_base: num(val(r, "e5_ticket")) ?? dados?.ticket_medio ?? null, unidade: "R$", frequencia: "Mensal", responsavel: "Gestor comercial" },
      { indicador: "Contatos novos por mês", formula: "Pessoas novas que conversaram com a empresa", linha_base: num(val(r, "d2_contatos")), unidade: "contatos", frequencia: "Semanal", responsavel: "Gestor comercial" },
      { indicador: "Taxa de fechamento", formula: "Propostas fechadas ÷ propostas enviadas", linha_base: null, unidade: "%", frequencia: "Semanal", responsavel: "Gestor comercial" },
    ] },
    dados_ausentes: { resumo: "O que ainda falta para deixar o plano mais preciso.", tabela: dadosQueFaltam(cfg, r) },
    hipoteses: hipotesesUsadas(r, ctx.faixa),
    alertas: alertasCoerencia(r, ctx.faixa).map((a) => ({ risco: a.texto })),
    acompanhamento: [{ quando: somaDias(hoje, 90), gatilho: "90 dias", mensagem: "Hora da reavaliação: responda de novo as 25 frases e os números essenciais para ver o antes e o depois." }],
  };
}

// ---------- texto das respostas (copiar e exportar) ----------
export function textoDaResposta(c: Campo, x: Resposta | undefined, cfg?: Questionario): string {
  if (!x || x.v === undefined || x.v === null || x.v === "") return "";
  const v = x.v;
  const rot = (k: string) => (k === "outro" ? x.outro || "Outro" : c.opcoes?.find((o) => o.v === k)?.r ?? (cfg ? cfg.dores.find((d) => d.v === k)?.r : undefined) ?? k);
  if (v === "nao_sei") return "Não sei";
  // Respostas antigas (migradas do formulário anterior) podem trazer texto onde o formato pede lista.
  const listas = ["multipla", "ordem", "meses", "produtos", "time"];
  if (listas.includes(c.formato) && !Array.isArray(v)) return typeof v === "object" ? JSON.stringify(v) : rot(String(v));
  switch (c.formato) {
    case "dinheiro": return typeof v === "number" ? brl(v) : String(v);
    case "numero": return `${v}${c.unidade ? " " + c.unidade : ""}`;
    case "percentual": return `${v}%`;
    case "sns": return ({ sim: "Sim", parte: "Em parte", nao: "Não" } as Record<string, string>)[String(v)] + (x.c ? `: ${x.c}` : "");
    case "unica": return rot(String(v));
    case "multipla": return (v as string[]).map((k) => rot(k) + (x.pct?.[k] ? ` (${x.pct[k]}%)` : "")).join("; ");
    case "ordem": return (v as string[]).map((k, i) => `${i + 1}. ${rot(k)}`).join("; ");
    case "meses": return (v as string[]).map((m, i) => `${MESES[i]} ${m ?? "normal"}`).join(", ");
    case "produtos": return (v as { nome?: string; pct?: number; margem?: string; papel?: string }[]).map((p) => [p.nome, p.pct ? `${p.pct}%` : "", p.margem ? `margem ${p.margem}` : "", p.papel ?? ""].filter(Boolean).join(", ")).join("; ");
    case "time": return (v as Record<string, string>[]).map((p) => [p.nome || p.funcao, p.contrato, p.tempo, p.faixa, p.remuneracao, p.meta ? `meta ${p.meta}` : "", p.recontrataria ? `contrataria de novo: ${p.recontrataria}` : ""].filter(Boolean).join(", ")).join("; ");
    default: return String(v);
  }
}

/** Resumo em texto de uma etapa (botão "Copiar respostas"). */
export function textoDaEtapa(cfg: Questionario, etapa: Etapa, r: Respostas): string {
  const linhas: string[] = [etapa.pergunta ?? etapa.titulo];
  for (const p of etapa.perguntas ?? []) {
    const partes = p.campos.filter((c) => campoVisivel(c, r)).map((c) => {
      const t = textoDaResposta(c, r[c.id], cfg);
      return t ? `${c.rotulo}: ${t}${r[c.id]?.x ? ` (exemplo: ${r[c.id]!.x})` : ""}` : "";
    }).filter(Boolean);
    if (partes.length) linhas.push(`\n${p.roteiro ? p.roteiro + " " : ""}${p.texto}\n${partes.map((s) => "  " + s).join("\n")}`);
  }
  if (etapa.tipo === "pilar") {
    const fr = cfg.angulos.map((a) => {
      const n = notaFrase(r, etapa.pilar!, a.chave);
      if (n === null) return "";
      const ex = r[chaveFrase(etapa.pilar!, a.chave)]?.x;
      return `  ${a.nome}: ${n === 0 ? "Não sei" : `${n} de 5`}${ex ? ` (exemplo: ${ex})` : ""}`;
    }).filter(Boolean);
    if (fr.length) linhas.push(`\nFrases do pilar\n${fr.join("\n")}`);
  }
  if (etapa.tipo === "dados") {
    for (const it of etapa.itens ?? []) {
      const s = r[it.id]?.v;
      if (s) linhas.push(`${it.texto}: ${({ enviado: "enviado", depois: "vou enviar depois", nao_existe: "não existe" } as Record<string, string>)[String(s)] ?? s}`);
    }
  }
  return linhas.join("\n");
}

/** Exportação no formato do roteiro do Diagnóstico 360 (painel da Wise). */
export function exportarRoteiro(cfg: Questionario, r: Respostas, ctx: Contexto): string {
  const cab = [`${cfg.titulo}${cfg.roteiro ? `, roteiro ${cfg.roteiro}` : ""}`, ctx.empresa ? `Empresa: ${ctx.empresa}` : "", ctx.parceiro ? `Parceiro: ${ctx.parceiro}` : "", ctx.faixa && FAIXAS[ctx.faixa] ? `Faixa do cadastro: ${FAIXAS[ctx.faixa].rotulo}` : ""].filter(Boolean);
  const corpo = cfg.etapas.filter((e) => e.tipo !== "combinados").map((e) => textoDaEtapa(cfg, e, r));
  const ret = retrato(cfg, r);
  const matriz = ["Matriz 5x5 (médias)", ...ret.pilares.map((p) => `  ${p.nome}: ${p.media ?? "sem nota"}`), ...ret.angulos.map((a) => `  Ângulo ${a.nome}: ${a.media ?? "sem nota"}`)];
  return [...cab, "", ...corpo, "", ...matriz].join("\n");
}

/** Minutos estimados de uma etapa, só com as essenciais ou com tudo. */
const SEG: Record<string, number> = { unica: 6, multipla: 10, sns: 5, numero: 10, dinheiro: 10, percentual: 8, texto: 20, longo: 45, time: 90, produtos: 75, meses: 20, ordem: 20 };
export function minutosEtapa(e: Etapa, tudo: boolean): number {
  let s = 0;
  for (const p of e.perguntas ?? []) if (tudo || p.essencial) for (const c of p.campos) s += SEG[c.formato] ?? 10;
  if (e.tipo === "pilar") s += 60;
  if (e.tipo === "dados") s += 150;
  if (e.tipo === "combinados") s += 40;
  return Math.max(1, Math.round(s / 60));
}
