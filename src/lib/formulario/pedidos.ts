// Leitura do relatório de pedidos no navegador (o arquivo não sai do computador da pessoa: só os indicadores são guardados).
// Colunas mínimas: data, pedido, cliente, vendedor e valor. Os nomes das colunas são reconhecidos por palavras comuns dos ERPs.

export type Pedido = { data: Date; pedido: string; cliente: string; vendedor: string; valor: number };

export type Calculo = {
  origem: "calculado";
  pedidos: number; clientes: number; inicio: string; fim: string;
  fat_mes: { mes: string; valor: number }[];
  fat_ano: { ano: string; valor: number }[];
  fat_mensal_12m: number; tendencia_12m: number | null;
  sazonalidade: ("fraco" | "normal" | "forte")[];
  ticket_medio: number;
  novos_ano: { ano: string; novos: number }[];
  rfv: { segmento: string; clientes: number; valor: number }[];
  abc: { classe: "A" | "B" | "C"; clientes: number; pct_valor: number }[];
  top10_pct: number; maior_cliente_pct: number;
  intervalo_recompra_dias: number | null;
  carteira: { vendedor: string; ativos: number; esfriando: number; parados: number }[];
  valiosos_parados: number; valiosos_parados_lista: { cliente: string; valor: number; dias: number }[];
};

const sem = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const PADROES: Record<keyof Omit<Pedido, never>, RegExp> = {
  data: /^(data|dt|emissao|data emissao|data do pedido|data pedido|date|data venda|data de emissao)/,
  pedido: /^(pedido|n pedido|no pedido|numero|num|n\.|nº|numero do pedido|id|codigo|documento|nota)/,
  cliente: /^(cliente|razao|nome do cliente|nome cliente|comprador|cnpj|cpf|cliente nome)/,
  vendedor: /^(vendedor|representante|vend|responsavel|consultor)/,
  valor: /^(valor|total|valor total|vlr|valor liquido|total pedido|valor do pedido|preco total)/,
};

export function acharColunas(cabecalho: string[]): Partial<Record<keyof Pedido, number>> {
  const r: Partial<Record<keyof Pedido, number>> = {};
  cabecalho.forEach((c, i) => {
    const n = sem(c);
    for (const k of Object.keys(PADROES) as (keyof Pedido)[]) if (r[k] === undefined && PADROES[k].test(n)) { r[k] = i; break; }
  });
  return r;
}

export function lerData(s: string): Date | null {
  const t = String(s ?? "").trim();
  let m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) {
    const ano = Number(m[3].length === 2 ? `20${m[3]}` : m[3]);
    const d = new Date(Date.UTC(ano, Number(m[2]) - 1, Number(m[1])));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return null;
}

export function lerValor(s: string): number | null {
  let t = String(s ?? "").replace(/[R$\s]/g, "");
  if (!t) return null;
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
  else t = t.replace(/,/g, "");
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function pedidosDasLinhas(linhas: string[][]): { pedidos: Pedido[]; faltam: (keyof Pedido)[] } {
  if (!linhas.length) return { pedidos: [], faltam: ["data", "pedido", "cliente", "vendedor", "valor"] };
  const col = acharColunas(linhas[0]);
  const faltam = (["data", "cliente", "valor"] as (keyof Pedido)[]).filter((k) => col[k] === undefined);
  if (faltam.length) return { pedidos: [], faltam };
  const pedidos: Pedido[] = [];
  linhas.slice(1).forEach((l, i) => {
    const data = lerData(l[col.data!]);
    const valor = lerValor(l[col.valor!]);
    const cliente = String(l[col.cliente!] ?? "").trim();
    if (!data || valor === null || !cliente) return;
    pedidos.push({ data, valor, cliente, pedido: col.pedido !== undefined ? String(l[col.pedido] ?? i) : String(i), vendedor: col.vendedor !== undefined ? String(l[col.vendedor] ?? "").trim() || "Sem vendedor" : "Sem vendedor" });
  });
  return { pedidos, faltam: [] };
}

const DIA = 86_400_000;
const mesDe = (d: Date) => d.toISOString().slice(0, 7);
const quintil = (v: number, cortes: number[]) => 1 + cortes.filter((c) => v > c).length;
function cortesDe(xs: number[]) {
  const o = [...xs].sort((a, b) => a - b);
  return [0.2, 0.4, 0.6, 0.8].map((q) => o[Math.min(o.length - 1, Math.floor(q * o.length))]);
}

/** Segmentos RFV (recência, frequência e valor), os 11 usuais. */
function segmento(r: number, fm: number): string {
  if (r >= 4 && fm >= 4) return "Campeões";
  if (r >= 3 && fm >= 4) return "Leais";
  if (r >= 4 && fm === 3) return "Potenciais leais";
  if (r === 5 && fm <= 1) return "Novos";
  if (r >= 4 && fm <= 2) return "Promissores";
  if (r === 3 && fm === 3) return "Precisam de atenção";
  if (r === 3 && fm <= 2) return "Quase dormindo";
  if (r <= 2 && fm >= 4 && fm < 5) return "Em risco";
  if (r <= 2 && fm >= 5) return "Não pode perder";
  if (r === 2 && fm <= 3) return "Hibernando";
  return "Perdidos";
}

export function calcular(pedidos: Pedido[]): Calculo | null {
  if (!pedidos.length) return null;
  const fim = new Date(Math.max(...pedidos.map((p) => p.data.getTime())));
  const inicio = new Date(Math.min(...pedidos.map((p) => p.data.getTime())));
  const porMes = new Map<string, number>(), porAno = new Map<string, number>();
  type C = { valor: number; pedidos: Set<string>; datas: number[]; primeiro: number; ultimo: number; vendedor: string };
  const cli = new Map<string, C>();
  const ids = new Set<string>();
  for (const p of pedidos) {
    porMes.set(mesDe(p.data), (porMes.get(mesDe(p.data)) ?? 0) + p.valor);
    const a = String(p.data.getUTCFullYear());
    porAno.set(a, (porAno.get(a) ?? 0) + p.valor);
    ids.add(`${p.pedido}|${p.cliente}`);
    const t = p.data.getTime();
    const c = cli.get(p.cliente) ?? { valor: 0, pedidos: new Set(), datas: [], primeiro: t, ultimo: t, vendedor: p.vendedor };
    c.valor += p.valor; c.pedidos.add(p.pedido); c.datas.push(t);
    c.primeiro = Math.min(c.primeiro, t);
    if (t >= c.ultimo) { c.ultimo = t; c.vendedor = p.vendedor; }
    cli.set(p.cliente, c);
  }
  const total = pedidos.reduce((a, p) => a + p.valor, 0);
  const meses = [...porMes.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([mes, valor]) => ({ mes, valor: Math.round(valor) }));
  const ultimos12 = meses.slice(-12), anteriores12 = meses.slice(-24, -12);
  const soma = (xs: { valor: number }[]) => xs.reduce((a, b) => a + b.valor, 0);
  const tendencia = anteriores12.length === 12 && soma(anteriores12) > 0 ? Math.round(((soma(ultimos12) - soma(anteriores12)) / soma(anteriores12)) * 1000) / 10 : null;

  // Época do ano: média de cada mês do calendário sobre a média geral
  const porCal = Array.from({ length: 12 }, () => [] as number[]);
  for (const m of meses) porCal[Number(m.mes.slice(5, 7)) - 1].push(m.valor);
  const mediaCal = porCal.map((xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0));
  const mediaGeral = mediaCal.filter(Boolean).reduce((a, b) => a + b, 0) / Math.max(1, mediaCal.filter(Boolean).length);
  const sazonalidade = mediaCal.map((v) => (!v || !mediaGeral ? "normal" : v < mediaGeral * 0.9 ? "fraco" : v > mediaGeral * 1.1 ? "forte" : "normal")) as Calculo["sazonalidade"];

  const novosAno = new Map<string, number>();
  for (const c of cli.values()) { const a = String(new Date(c.primeiro).getUTCFullYear()); novosAno.set(a, (novosAno.get(a) ?? 0) + 1); }

  // RFV
  const lista = [...cli.entries()].map(([nome, c]) => ({ nome, ...c, rec: (fim.getTime() - c.ultimo) / DIA, freq: c.pedidos.size }));
  const cR = cortesDe(lista.map((c) => -c.rec)), cF = cortesDe(lista.map((c) => c.freq)), cM = cortesDe(lista.map((c) => c.valor));
  const seg = new Map<string, { clientes: number; valor: number }>();
  for (const c of lista) {
    const r = quintil(-c.rec, cR), fm = Math.round((quintil(c.freq, cF) + quintil(c.valor, cM)) / 2);
    const s = segmento(r, fm);
    const x = seg.get(s) ?? { clientes: 0, valor: 0 };
    x.clientes++; x.valor += c.valor; seg.set(s, x);
  }

  // Curva ABC e concentração
  const ord = [...lista].sort((a, b) => b.valor - a.valor);
  let acum = 0;
  const classe = new Map<string, "A" | "B" | "C">();
  for (const c of ord) { acum += c.valor; classe.set(c.nome, acum / total <= 0.8 || classe.size === 0 ? "A" : acum / total <= 0.95 ? "B" : "C"); }
  const abc = (["A", "B", "C"] as const).map((k) => {
    const cs = ord.filter((c) => classe.get(c.nome) === k);
    return { classe: k, clientes: cs.length, pct_valor: Math.round((cs.reduce((a, c) => a + c.valor, 0) / total) * 1000) / 10 };
  });

  // Intervalo de recompra: mediana dos intervalos entre compras do mesmo cliente
  const intervalos: number[] = [];
  for (const c of lista) {
    const ds = [...new Set(c.datas)].sort((a, b) => a - b);
    for (let i = 1; i < ds.length; i++) intervalos.push((ds[i] - ds[i - 1]) / DIA);
  }
  intervalos.sort((a, b) => a - b);

  // Carteira por vendedor
  const cart = new Map<string, { ativos: number; esfriando: number; parados: number }>();
  for (const c of lista) {
    const x = cart.get(c.vendedor) ?? { ativos: 0, esfriando: 0, parados: 0 };
    if (c.rec <= 90) x.ativos++; else if (c.rec <= 180) x.esfriando++; else x.parados++;
    cart.set(c.vendedor, x);
  }
  const valiosos = ord.filter((c) => classe.get(c.nome) === "A" && c.rec > 180);

  return {
    origem: "calculado", pedidos: ids.size, clientes: cli.size, inicio: inicio.toISOString().slice(0, 10), fim: fim.toISOString().slice(0, 10),
    fat_mes: meses.slice(-60), fat_ano: [...porAno.entries()].sort().map(([ano, valor]) => ({ ano, valor: Math.round(valor) })),
    fat_mensal_12m: Math.round(soma(ultimos12) / Math.max(1, ultimos12.length)), tendencia_12m: tendencia, sazonalidade,
    ticket_medio: Math.round(total / ids.size),
    novos_ano: [...novosAno.entries()].sort().map(([ano, novos]) => ({ ano, novos })),
    rfv: [...seg.entries()].map(([segmento, x]) => ({ segmento, clientes: x.clientes, valor: Math.round(x.valor) })).sort((a, b) => b.valor - a.valor),
    abc,
    top10_pct: Math.round((ord.slice(0, 10).reduce((a, c) => a + c.valor, 0) / total) * 1000) / 10,
    maior_cliente_pct: Math.round(((ord[0]?.valor ?? 0) / total) * 1000) / 10,
    intervalo_recompra_dias: intervalos.length ? Math.round(intervalos[Math.floor(intervalos.length / 2)]) : null,
    carteira: [...cart.entries()].map(([vendedor, x]) => ({ vendedor, ...x })).sort((a, b) => b.ativos - a.ativos).slice(0, 20),
    valiosos_parados: valiosos.length,
    valiosos_parados_lista: valiosos.slice(0, 20).map((c) => ({ cliente: c.nome, valor: Math.round(c.valor), dias: Math.round(c.rec) })),
  };
}
