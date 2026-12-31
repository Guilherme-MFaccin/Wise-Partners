import { semTravessao } from "@/lib/formato";
import type { IndiceMetodo, PassoDoPlano, Projeto, Reuniao, Tarefa } from "@/components/carteira/dados";

// Lógica da consultoria integral (31/12/2026, migração 115), sem tela e sem banco. O consultor escreve com o Claude: daqui sai o texto para copiar
// e por aqui entra a resposta colada. Os nomes dos passos e das aulas chegam prontos do banco: nada do método mora neste arquivo.

const SP = "America/Sao_Paulo";
const em = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString("pt-BR", { timeZone: SP, ...o }).replace(/\./g, "");
export const horaDe = (iso: string) => em(iso, { hour: "2-digit", minute: "2-digit" }).replace(/^0/, "").replace(":00", "h").replace(/^(\d+):(\d+)$/, "$1h$2");
export const diaDaSemana = (iso: string) => em(iso, { weekday: "long" });
/** "ter, 5 jan, 9h": o dia da semana sempre sai da data, para nunca dizer sexta no lugar de quinta */
export const quandoCurto = (iso: string) => `${em(iso, { weekday: "short" })}, ${em(iso, { day: "numeric" })} ${em(iso, { month: "short" })}, ${horaDe(iso)}`;
export const quandoLongo = (iso: string) => `${em(iso, { weekday: "long" })}, ${em(iso, { day: "numeric" })} de ${em(iso, { month: "long" })}, às ${horaDe(iso)}`;
export const diaISO = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: SP });
/** O valor que o campo de data e hora entende, na hora de Brasília */
export const paraCampo = (iso: string) => `${diaISO(iso)}T${new Date(iso).toLocaleTimeString("en-GB", { timeZone: SP, hour: "2-digit", minute: "2-digit" })}`;
export const deCampo = (campo: string) => new Date(`${campo}:00-03:00`).toISOString();
const dma = (d: string | null | undefined) => (d ? d.slice(0, 10).split("-").reverse().join("/") : null);

export function valorEscrito(v: number | null | undefined, unidade: string) {
  if (v === null || v === undefined) return "sem medida";
  if (/^R\$/.test(unidade)) return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: Math.abs(v) >= 1000 ? 0 : 2 });
  const n = v.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  return unidade === "%" ? `${n}%` : unidade ? `${n} ${unidade}` : n;
}
export const linhas = (t: string) => t.split("\n").map((x) => x.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim()).filter(Boolean);
export const minutosDaAula = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)}h${String(Math.round((s % 3600) / 60)).padStart(2, "0")}` : `${Math.max(1, Math.round(s / 60))} min`);

export function nomeDaReuniao(r: { tipo?: string; titulo?: string | null }) {
  const T: Record<string, string> = { abertura: "Abertura", diagnostico: "Diagnóstico", plano: "Apresentação do plano", sessao: "Reunião de trabalho", balanco: "Balanço", encerramento: "Encerramento" };
  return r.titulo || T[r.tipo ?? ""] || "Reunião";
}
/** Abre o Google Agenda com a reunião preenchida: quem marca é a pessoa, e a data oficial continua sendo a do portal */
export function linkAgenda(empresa: string, r: Pick<Reuniao, "quando" | "minutos" | "local" | "tipo" | "titulo">) {
  const t = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const ini = new Date(r.quando), q = new URLSearchParams({ action: "TEMPLATE", text: `${nomeDaReuniao(r)}: ${empresa} e Wise Makers`, dates: `${t(ini)}/${t(new Date(ini.getTime() + r.minutos * 60_000))}` });
  if (r.local) q.set("location", r.local);
  return `https://calendar.google.com/calendar/render?${q}`;
}

/** A próxima pauta: o que ficou para fazer na reunião, o que o cliente devia trazer e a próxima data */
export function pautaSugerida(tarefas: Tarefa[], reuniao: string, hoje: string): string[] {
  const devia = tarefas.filter((t) => t.quem === "cliente" && t.status !== "feito" && t.prazo && t.prazo <= hoje);
  return [...(devia.length ? [`Conferir o combinado: ${devia.slice(0, 3).map((t) => t.titulo).join("; ")}`] : []),
    ...tarefas.filter((t) => t.reuniao_id === reuniao && t.momento === "reuniao" && t.status !== "feito").map((t) => t.titulo), "Combinar as tarefas até a próxima reunião"];
}

/** O recado que o cliente recebe depois da reunião. Só o que foi combinado: nada do método nem das anotações do consultor */
export function resumoParaMandar(empresa: string, contato: string | null, r: Pick<Reuniao, "quando" | "resumo" | "decisoes">, tarefas: Pick<Tarefa, "quem" | "titulo" | "responsavel" | "prazo" | "status" | "para_o_cliente">[], proxima: string | null, noPortal: boolean) {
  const dele = tarefas.filter((t) => t.quem !== "consultor" && t.status !== "feito");
  const nossa = tarefas.filter((t) => t.quem === "consultor" && t.status !== "feito" && t.para_o_cliente);
  const item = (t: (typeof tarefas)[number]) => `• ${t.titulo}${t.responsavel ? ` (${t.responsavel})` : ""}${t.prazo ? `, até ${dma(t.prazo)!.slice(0, 5)}` : ""}`;
  return [`Olá${contato ? `, ${contato.split(" ")[0]}` : ""}! Este é o resumo da nossa reunião de ${dma(diaISO(r.quando))!.slice(0, 5)}, ${empresa} e Wise Makers.`, r.resumo ?? "",
    r.decisoes.length ? `*O que decidimos*\n${r.decisoes.map((d) => `• ${d}`).join("\n")}` : "", dele.length ? `*O que fica com vocês*\n${dele.map(item).join("\n")}` : "", nossa.length ? `*O que fica com a Wise*\n${nossa.map(item).join("\n")}` : "",
    proxima ? `Próxima reunião: ${quandoLongo(proxima)}.` : "", noPortal ? "Está tudo também na sua área do portal, em Minha consultoria." : ""].filter(Boolean).join("\n\n");
}
export function cobranca(contato: string | null, tarefas: Pick<Tarefa, "titulo" | "prazo" | "responsavel">[], proxima: string | null) {
  return [`Olá${contato ? `, ${contato.split(" ")[0]}` : ""}! Tudo bem? Para a gente aproveitar bem ${proxima ? `a reunião de ${quandoCurto(proxima)}` : "a próxima reunião"}, falta isto do nosso combinado:`,
    tarefas.map((t) => `• ${t.titulo}${t.responsavel ? ` (${t.responsavel})` : ""}`).join("\n"), "Precisa de ajuda em alguma? Me avise por aqui."].join("\n\n");
}

// ------------------------------------------------------------------ ida: o texto que o consultor leva ao Claude
const bloco = (titulo: string, texto: string | null | undefined) => (texto?.trim() ? `\n## ${titulo}\n${texto.trim()}\n` : "");
const REGRAS = ["Use só o que está neste texto e nos arquivos que eu anexar. O que não estiver escrito, não invente: marque como hipótese ou coloque na lista do que falta.",
  "Escreva para esta empresa. Uma recomendação que serviria para qualquer empresa não serve aqui.",
  "Nunca prometa prazo máximo de projeto, valor de comissão ou resultado garantido.",
  "O que o cliente lê (títulos, textos em para_o_cliente, resumo e decisões) nunca cita o método, o número do passo, aula nem curso.",
  "Português do Brasil, frases curtas, sem travessão e sem emojis."];

const situacaoDe = (p: Projeto) => [`Empresa: ${p.empresa}`, p.segmento && `Segmento: ${p.segmento}`, p.cidade && `Cidade: ${p.cidade}`, p.tipo === "crm" ? "Projeto: implantação de CRM (projeto curto)" : "Projeto: consultoria de gestão comercial",
  p.cadencia && `Reuniões: ${{ semanal: "toda semana", quinzenal: "a cada 15 dias", mensal: "uma vez por mês" }[p.cadencia]}`, p.inicio && `Início: ${dma(p.inicio)}`, p.fim_previsto && `Contrato até: ${dma(p.fim_previsto)}`,
  p.pessoas.length && `Pessoas: ${p.pessoas.map((x) => [x.nome, x.cargo].filter(Boolean).join(", ")).join("; ")}`, p.objetivo && `O que o cliente quer: ${p.objetivo}`].filter(Boolean).join("\n");
const numerosDe = (p: Projeto) => p.numeros.map((n) => `- ${n.nome}: hoje ${valorEscrito(n.atual ?? n.base, n.unidade)}${n.meta !== null ? `, meta ${valorEscrito(n.meta, n.unidade)}${n.meta_ate ? ` até ${dma(n.meta_ate)}` : ""}` : ""}${n.origem ? ` (${n.origem})` : ""}`).join("\n");
const reunioesDe = (p: Projeto, max = 4) => p.reunioes.filter((r) => r.situacao === "realizada" && (r.resumo || r.anotacoes)).slice(-max)
  .map((r) => `### ${dma(diaISO(r.quando))}, ${nomeDaReuniao(r)}\n${r.anotacoes?.trim() || r.resumo}`).join("\n\n");

export function textoDoPlano(p: Projeto, m: IndiceMetodo, material = "") {
  const futuras = p.reunioes.filter((r) => r.situacao === "marcada").map((r) => `- ${dma(diaISO(r.quando))} (${diaDaSemana(r.quando)}), ${nomeDaReuniao(r)}`).join("\n");
  const ult = p.diagnosticos[p.diagnosticos.length - 1];
  const daCrm = p.tipo === "crm";
  return semTravessao(`Você é o apoio de um consultor sênior da Wise Makers, que atende a empresa ${p.empresa}. ${daCrm ? "Monte o plano de implantação" : "Faça o diagnóstico e monte o plano de trabalho"} com base no material abaixo. O consultor vai conferir tudo antes de usar.

## Regras
${REGRAS.map((x, i) => `${i + 1}. ${x}`).join("\n")}
${bloco("O cliente", situacaoDe(p))}${bloco("Contexto", p.contexto)}${bloco("Números que já temos", numerosDe(p))}${bloco("Reuniões já marcadas", futuras)}${bloco("O que foi dito nas reuniões", reunioesDe(p))}${bloco("Decisões já tomadas", p.registros.filter((r) => r.tipo === "decisao").map((r) => `- ${dma(r.data)}: ${r.texto}`).join("\n"))}${bloco("Material novo", material)}${ult ? bloco(`Diagnóstico anterior, de ${dma(ult.data)}`, JSON.stringify(ult.notas)) : ""}
## O método da Wise (só para você se orientar, nunca para o cliente ler)
Pilares, avaliados de 0 a 3 (0 não existe, 1 muito fraco, 2 existe em parte, 3 funciona):
${m.pilares.map((x) => `${x.n}. ${x.nome}`).join("\n")}

Passos, na ordem padrão. Escolha só os que este cliente precisa, na ordem que faz sentido para ele:
${m.passos.map((x) => `${x.n}. ${x.titulo}: ${x.objetivo}`).join("\n")}

## O que fazer
1. ${daCrm ? "Deixe \"diagnostico\" como null: este projeto não usa a nota dos pilares." : "Dê a nota de cada pilar com sintoma, causa e evidência (a frase ou o número que prova). Sem evidência, use hipotese: true. Pilar sem nenhuma informação fica de fora."}
2. ${daCrm ? "Diga o que falta saber em perguntas que eu possa fazer ao cliente." : "Escreva as 3 decisões mais importantes: o que decidir, por que agora e o que acontece se ficar para depois."}
3. Escolha os passos e ponha em ordem. O que já foi feito entra como "feito". No máximo dois como "agora"; o resto, "depois".
4. Em cada passo, explique em por_que o motivo com um fato deste cliente. O portal já traz as tarefas do passo: em tarefas, coloque só o que é específico desta empresa.
5. Sugira de 1 a 4 números para acompanhar, com a origem de cada um. Só um é o principal.

## Formato da resposta
Responda só com um bloco de código JSON, sem nada antes nem depois:
\`\`\`json
{
  "diagnostico": ${daCrm ? "null" : `{
    "resumo": "até 15 linhas, em linguagem que o dono da empresa entende",
    "decisoes": ["decisão 1", "decisão 2", "decisão 3"],
    "alertas": ["risco que só o consultor deve ler"],
    "faltam": ["informação que falta e com quem pedir"],
    "pilares": { "1": { "nota": 0, "sintoma": "", "causa": "", "evidencia": "", "hipotese": false } }
  }`},
  "passos": [
    { "n": 1, "situacao": "feito, agora ou depois", "por_que": "", "inicio": "AAAA-MM-DD ou null", "fim": "AAAA-MM-DD ou null", "para_o_cliente": "nome simples da etapa, ou null para usar o padrão",
      "tarefas": [{ "titulo": "", "quem": "consultor, cliente ou juntos", "momento": "antes, reuniao ou depois", "responsavel": "nome ou null", "prazo": "AAAA-MM-DD ou null", "para_o_cliente": "", "como_fazer": [""] }] }
  ],
  "numeros": [{ "nome": "", "unidade": "R$, % ou vazio", "direcao": "subir ou descer", "base": 0, "meta": 0, "meta_ate": "AAAA-MM-DD ou null", "origem": "declarado, apurado ou estimado", "fonte": "", "principal": true }]
}
\`\`\``);
}

export function textoDaReuniao(p: Projeto, r: Reuniao, tarefas: Tarefa[], anotacoes: string) {
  const dela = tarefas.filter((t) => t.reuniao_id === r.id && t.momento === "reuniao");
  return semTravessao(`Você é o apoio de um consultor da Wise Makers. Organize a reunião de ${dma(diaISO(r.quando))} com a empresa ${p.empresa}. Vou conferir antes de mandar ao cliente.

## Regras
${REGRAS.map((x, i) => `${i + 1}. ${x}`).join("\n")}
6. A transcrição automática erra nome, ano e número. Se algo parecer errado, escreva em "conferir".
7. Assunto delicado de pessoas (demissão, salário, conflito entre sócios) nunca entra no resumo nem nas decisões: vai em "conferir".
8. Tarefa sem dono ou sem prazo dito na reunião fica com null, e entra em "conferir".
${bloco("O cliente", situacaoDe(p))}${bloco("A pauta", r.pauta.map((x) => `- ${x}`).join("\n"))}${bloco("O que era para fazer nesta reunião", dela.map((t) => `- [${t.id}] ${t.titulo}`).join("\n"))}${bloco("Tarefas do cliente em aberto", tarefas.filter((t) => t.quem === "cliente" && t.status !== "feito").map((t) => `- ${t.titulo}`).join("\n"))}${bloco("Anotações e transcrição", anotacoes || "(cole aqui a transcrição ou anexe o arquivo)")}
## Formato da resposta
Responda só com um bloco de código JSON, sem nada antes nem depois:
\`\`\`json
{
  "resumo": "o que foi tratado, em até 8 linhas, do jeito que o cliente vai ler",
  "decisoes": ["só o que foi decidido de verdade"],
  "participantes": "nomes separados por vírgula",
  "ficaram": ["o código entre colchetes do que estava previsto e não deu tempo"],
  "tarefas": [{ "titulo": "", "quem": "consultor, cliente ou juntos", "responsavel": "nome ou null", "prazo": "AAAA-MM-DD ou null", "para_o_cliente": "uma frase que explica" }],
  "conferir": ["o que eu preciso confirmar antes de mandar"]
}
\`\`\``);
}

// ------------------------------------------------------------------ volta: a resposta colada
type Lido<T> = { ok: true; valor: T } | { ok: false; erro: string };
/** Acha o JSON na resposta inteira, com ou sem a cerca de código e com aspas curvas de quem copiou do celular */
export function lerJSON(colado: string): Lido<Record<string, unknown>> {
  const cerca = colado.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1] ?? colado;
  const de = cerca.indexOf("{"), ate = cerca.lastIndexOf("}");
  if (de < 0 || ate <= de) return { ok: false, erro: "Não encontrei o plano neste texto. Copie a resposta inteira do Claude, do primeiro { até o último }." };
  const cru = cerca.slice(de, ate + 1);
  for (const t of [cru, cru.replace(/[“”]/g, '"'), cru.replace(/[“”]/g, '"').replace(/,\s*([}\]])/g, "$1")]) {
    try { const v = JSON.parse(t); if (v && typeof v === "object" && !Array.isArray(v)) return { ok: true, valor: v as Record<string, unknown> }; } catch { /* tenta a próxima forma */ }
  }
  return { ok: false, erro: "O texto veio cortado ou com um erro de formato. Peça ao Claude: \"responda de novo, só com o JSON completo\"." };
}
const lista = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
const frases = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => semTravessao(x.trim())) : []);
const str = (v: unknown) => (typeof v === "string" && v.trim() && v.trim().toLowerCase() !== "null" ? semTravessao(v.trim()) : "");
const dataDe = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : "");

export type PlanoLido = { bruto: Record<string, unknown>; pilares: number; passos: { n: number | null; titulo: string; situacao: string; tarefas: number }[]; numeros: string[]; faltam: string[]; avisos: string[] };
/** Confere o plano colado e mostra o que vai entrar, antes de gravar */
export function lerPlano(colado: string, m: IndiceMetodo): Lido<PlanoLido> {
  const j = lerJSON(colado);
  if (j.ok === false) return j;
  const diag = (j.valor.diagnostico ?? null) as Record<string, unknown> | null;
  const nome = new Map(m.passos.map((x) => [x.n, x.titulo]));
  const avisos: string[] = [];
  const passos = lista(j.valor.passos).map((s) => {
    const n = Number(s.n), conhecido = nome.has(n);
    if (!conhecido && !str(s.titulo)) avisos.push(`Um passo veio sem nome e não vai entrar (número ${String(s.n)}).`);
    return { n: conhecido ? n : null, titulo: conhecido ? nome.get(n)! : str(s.titulo), situacao: ["feito", "agora", "depois", "fora"].includes(String(s.situacao)) ? String(s.situacao) : "depois", tarefas: lista(s.tarefas).length };
  }).filter((s) => s.titulo);
  const pilares = diag && typeof diag === "object" && diag.pilares && typeof diag.pilares === "object" ? Object.values(diag.pilares as Record<string, { nota?: unknown }>).filter((x) => [0, 1, 2, 3].includes(x?.nota as number)).length : 0;
  if (!passos.length && !pilares) return { ok: false, erro: "O texto não tem passos nem notas do diagnóstico. Confira se copiou a resposta certa." };
  if (passos.filter((s) => s.situacao === "agora").length > 2) avisos.push("Mais de dois passos começam agora. Confira se cabe na agenda do cliente.");
  if (passos.length && !passos.some((s) => s.situacao === "agora")) avisos.push("Nenhum passo começa agora: escolha um depois de gravar, para as tarefas aparecerem.");
  if (diag && pilares && pilares < m.pilares.length) avisos.push(`${m.pilares.length - pilares} ${m.pilares.length - pilares === 1 ? "pilar ficou" : "pilares ficaram"} sem nota.`);
  return { ok: true, valor: { bruto: j.valor, pilares, passos, numeros: lista(j.valor.numeros).map((n) => str(n.nome)).filter(Boolean), faltam: frases(diag?.faltam), avisos } };
}

export type TarefaNova = { titulo: string; quem: "consultor" | "cliente" | "juntos"; responsavel: string; prazo: string; para_o_cliente: string };
export type ReuniaoLida = { resumo: string; decisoes: string[]; participantes: string; ficaram: string[]; tarefas: TarefaNova[]; conferir: string[] };
export function lerReuniao(colado: string): Lido<ReuniaoLida> {
  const j = lerJSON(colado);
  if (j.ok === false) return j;
  const v = j.valor;
  const r: ReuniaoLida = {
    resumo: str(v.resumo), decisoes: frases(v.decisoes), participantes: str(v.participantes), ficaram: frases(v.ficaram).map((x) => x.replace(/[[\]]/g, "")), conferir: frases(v.conferir),
    tarefas: lista(v.tarefas).filter((t) => str(t.titulo)).map((t) => ({ titulo: str(t.titulo), quem: t.quem === "cliente" || t.quem === "juntos" ? t.quem : "consultor", responsavel: str(t.responsavel), prazo: dataDe(t.prazo), para_o_cliente: str(t.para_o_cliente) })),
  };
  return r.resumo || r.decisoes.length || r.tarefas.length ? { ok: true, valor: r } : { ok: false, erro: "O texto não tem resumo, decisões nem tarefas. Confira se copiou a resposta certa." };
}

/** Os passos na ordem de leitura: o de agora, o que vem, o que já foi */
export const porMomento = (passos: PassoDoPlano[]) => ({ agora: passos.filter((p) => p.situacao === "agora"), depois: passos.filter((p) => p.situacao === "depois"), feito: passos.filter((p) => p.situacao === "feito"), fora: passos.filter((p) => p.situacao === "fora") });
