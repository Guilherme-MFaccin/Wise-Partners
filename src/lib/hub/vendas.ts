import { lerData, lerValor } from "@/lib/formulario/pedidos";

// Leitura da planilha de vendas da empresa (01/2027), no navegador: o arquivo não sai do computador; só o total por mês e vendedor é gravado.
// Aceita três desenhos: uma linha por venda (data, vendedor, valor), uma linha por mês (mês, faturamento, vendas, propostas) e a tabela
// de vendedores por mês (nomes na primeira coluna, meses no cabeçalho, ou o contrário).

export type LinhaVenda = { mes: string; vendedor: string; valor: number; vendas: number | null; propostas: number | null };
export type Leitura = { linhas: LinhaVenda[]; ignoradas: number; erro: string | null };
type Celula = string | number | boolean | Date | null | undefined;

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const sem = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const primeiroDia = (ano: number, mes: number) => (mes >= 1 && mes <= 12 && ano >= 2000 && ano < 2100 ? `${ano}-${String(mes).padStart(2, "0")}-01` : null);

/** O mês de uma célula: data, "03/2026", "mar/26", "março de 2026", "2026-03". Só o nome do mês, sem ano, não basta */
export function lerMes(c: Celula): string | null {
  if (c instanceof Date) return primeiroDia(c.getUTCFullYear(), c.getUTCMonth() + 1);
  const t = sem(c);
  if (!t) return null;
  let m = t.match(/^(\d{1,2})[/.-](\d{4}|\d{2})$/);
  if (m) return primeiroDia(Number(m[2].length === 2 ? `20${m[2]}` : m[2]), Number(m[1]));
  m = t.match(/^(\d{4})[/.-](\d{1,2})$/);
  if (m) return primeiroDia(Number(m[1]), Number(m[2]));
  m = t.match(/^([a-z]{3,9})\.?\s*(?:de|\/|-)?\s*(\d{4}|\d{2})$/);
  if (m) return primeiroDia(Number(m[2].length === 2 ? `20${m[2]}` : m[2]), MESES.indexOf(m[1].slice(0, 3)) + 1);
  const d = lerData(t);
  return d ? primeiroDia(d.getUTCFullYear(), d.getUTCMonth() + 1) : null;
}

const numero = (c: Celula) => (typeof c === "number" ? (Number.isFinite(c) ? c : null) : c instanceof Date ? null : lerValor(String(c ?? "")));
const inteiro = (c: Celula) => { const n = numero(c); return n === null || n < 0 ? null : Math.round(n); };
const TOTAL = /^(sub)?total( geral)?$|^soma$/;

const COLUNAS = {
  mes: /^(mes|competencia|periodo)/, data: /^(data|dt|emissao|date|dia)/,
  vendedor: /^(vendedor|representante|vend\b|responsavel|consultor|atendente)/, valor: /^(faturamento|valor|total|receita|vlr|preco total|venda total|vendido)/,
  vendas: /^(vendas|qtd|quantidade|n.? de vendas|numero de vendas|pedidos)/, propostas: /^(propostas|orcamentos|qtd de propostas|qtd de orcamentos)/, pedido: /^(pedido|n.? pedido|numero|nota|nf|id|codigo|documento)/,
};
type Coluna = keyof typeof COLUNAS;

function cabecalho(linhas: Celula[][]) {
  // O cabeçalho pode vir depois de um título: vale a primeira linha, entre as dez de cima, com o tempo e o valor
  for (let i = 0; i < Math.min(10, linhas.length); i++) {
    const col: Partial<Record<Coluna, number>> = {};
    linhas[i].forEach((c, j) => { const n = sem(c); for (const k of Object.keys(COLUNAS) as Coluna[]) if (n && col[k] === undefined && COLUNAS[k].test(n)) { col[k] = j; break; } });
    if ((col.mes !== undefined || col.data !== undefined) && col.valor !== undefined) return { i, col };
  }
  return null;
}

type Soma = { valor: number; vendas: number | null; propostas: number | null; pedidos: Set<string>; linhas: number; nome: string };
class Tabela {
  mapa = new Map<string, Soma>();
  por(mes: string, vendedor: string) {
    const nome = vendedor.trim().replace(/\s+/g, " ").slice(0, 120);
    const k = `${mes}|${nome.toLowerCase()}`;
    const s = this.mapa.get(k) ?? { valor: 0, vendas: null, propostas: null, pedidos: new Set<string>(), linhas: 0, nome };
    this.mapa.set(k, s);
    return s;
  }
  linhas(contar: (s: Soma) => number | null): LinhaVenda[] {
    return [...this.mapa.entries()].map(([k, s]) => ({ mes: k.slice(0, 10), vendedor: s.nome, valor: Math.round(s.valor * 100) / 100, vendas: contar(s), propostas: s.propostas }))
      .sort((a, b) => a.mes.localeCompare(b.mes) || b.valor - a.valor);
  }
}

export function lerVendas(linhas: Celula[][], hoje: string): Leitura {
  const corpo = linhas.filter((l) => l.some((c) => String(c ?? "").trim()));
  if (corpo.length < 2) return { linhas: [], ignoradas: 0, erro: "A planilha está vazia." };
  const t = new Tabela();
  let ignoradas = 0;
  const futuro = (m: string) => m.slice(0, 7) > hoje.slice(0, 7);

  // Vendedores nas linhas e meses nas colunas, ou meses nas linhas e vendedores nas colunas
  const topo = corpo.findIndex((l) => l.slice(1).filter((c) => lerMes(c)).length >= 2);
  if (topo >= 0 && topo < 10) {
    const meses = corpo[topo].map((c, j) => (j ? lerMes(c) : null));
    for (const l of corpo.slice(topo + 1)) {
      const nome = String(l[0] ?? "").trim();
      if (!nome || TOTAL.test(sem(nome))) { ignoradas++; continue; }
      const unico = /^(faturamento|vendas|receita|valor)/.test(sem(nome));
      meses.forEach((m, j) => { const v = numero(l[j]); if (m && v !== null && !futuro(m)) t.por(m, unico ? "" : nome).valor += v; });
    }
    return fim(t.linhas(() => null), ignoradas);
  }

  const h = cabecalho(corpo);
  if (!h) {
    const l = corpo[0], porMes = corpo.slice(1).filter((x) => lerMes(x[0])).length;
    if (porMes < 1 || l.length < 2) return { linhas: [], ignoradas: 0, erro: "Não achamos as colunas de mês (ou data) e de valor. Confira os nomes na primeira linha ou use o modelo." };
    for (const x of corpo.slice(1)) {
      const m = lerMes(x[0]);
      if (!m || futuro(m)) { ignoradas++; continue; }
      l.forEach((nome, j) => { const v = numero(x[j]); if (j && String(nome ?? "").trim() && !TOTAL.test(sem(nome)) && v !== null) t.por(m, String(nome)).valor += v; });
    }
    return fim(t.linhas(() => null), ignoradas);
  }

  const { col } = h;
  for (const l of corpo.slice(h.i + 1)) {
    const m = lerMes(l[(col.mes ?? col.data)!]) ?? (col.data !== undefined ? lerMes(l[col.data]) : null);
    const v = numero(l[col.valor!]);
    const nome = col.vendedor !== undefined ? String(l[col.vendedor] ?? "") : "";
    if (!m || v === null || futuro(m) || TOTAL.test(sem(nome))) { ignoradas++; continue; }
    const s = t.por(m, nome);
    s.valor += v; s.linhas++;
    if (col.pedido !== undefined) s.pedidos.add(String(l[col.pedido] ?? s.linhas));
    if (col.vendas !== undefined) { const n = inteiro(l[col.vendas]); if (n !== null) s.vendas = (s.vendas ?? 0) + n; }
    if (col.propostas !== undefined) { const n = inteiro(l[col.propostas]); if (n !== null) s.propostas = (s.propostas ?? 0) + n; }
  }
  // Uma linha por venda: conta os pedidos diferentes. Uma linha por mês, sem a coluna de vendas: não dá para saber quantas foram
  const porVenda = col.mes === undefined && [...t.mapa.values()].some((s) => s.linhas > 1);
  return fim(t.linhas((s) => s.vendas ?? (col.vendas === undefined && porVenda ? (col.pedido !== undefined ? s.pedidos.size : s.linhas) : null)), ignoradas);
}

function fim(linhas: LinhaVenda[], ignoradas: number): Leitura {
  return linhas.length ? { linhas, ignoradas, erro: null } : { linhas: [], ignoradas, erro: "Não achamos nenhuma venda com mês e valor nesta planilha." };
}

export async function lerArquivoDeVendas(f: File, hoje: string): Promise<Leitura> {
  if (f.size > 20 * 1024 * 1024) return { linhas: [], ignoradas: 0, erro: "O arquivo passa de 20 MB. Exporte um período menor." };
  if (/\.xlsx$/i.test(f.name)) {
    const { default: ler } = await import("read-excel-file");
    return lerVendas((await ler(f)) as Celula[][], hoje);
  }
  if (/\.(csv|txt)$/i.test(f.name)) {
    const { default: Papa } = await import("papaparse");
    const bytes = await f.arrayBuffer();
    // Planilhas brasileiras costumam sair em Windows-1252; UTF-8 inválido mostra isso
    let texto: string;
    try { texto = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { texto = new TextDecoder("windows-1252").decode(bytes); }
    return lerVendas(Papa.parse<string[]>(texto, { skipEmptyLines: true }).data, hoje);
  }
  return { linhas: [], ignoradas: 0, erro: "Envie um arquivo do Excel (.xlsx) ou CSV. Planilha antiga (.xls): abra e salve como .xlsx." };
}

export const MODELO_CSV = "\ufeffMês;Vendedor;Faturamento;Vendas;Propostas\r\n01/2026;Nome do vendedor;25000,00;10;32\r\n01/2026;Outro vendedor;18000,00;7;20\r\n";
