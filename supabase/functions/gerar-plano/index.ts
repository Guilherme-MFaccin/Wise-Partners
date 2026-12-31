// Plano de ação de 3 meses (antigo Wise Hub, 11/12/2026). Modos:
//   { modo: "plano", indicacao_id }    gente interna. Cria a linha em planos_empresa (consultoria, "gerando") e devolve
//                                      { plano_id }. Em segundo plano: conferência dos dados do diagnóstico e, se der,
//                                      o plano (numa segunda chamada desta função, para cada etapa ter o próprio tempo).
//                                      Termina em "rascunho" (conteudo nulo se a conferência barrar) ou "erro".
//   { modo: "conferencia", indicacao_id } gente interna. Só a conferência: { conferencia }.
//   { modo: "solo", cadastro_id }      rotina (x-cron-secret), chamada por cliente-parceiro ao concluir o formulário, só com a chave
//                                      plano_com_ia ligada em configuracoes.
//                                      IA com o prompt planejamento_solo; sem IA ou se ela falhar, plano por regras
//                                      (Wise Score). Publica na hora: as tarefas aparecem na área da empresa.
//   { modo: "sugestao", tarefa_id }    a empresa dona da tarefa ou gente interna: passo a passo da tarefa do plano.
//   { modo: "continuar", plano_id }    interno desta função (x-cron-secret): a etapa do plano depois da conferência.
// Prompts em prompts_ia (conteúdo interno da Wise, só no banco). Chave: ANTHROPIC_API_KEY.
// Modelo do plano: prompts_ia.modelo, ou CLAUDE_MODEL_PLANO, ou claude-sonnet-5-5. Sugestão: CLAUDE_MODEL (padrão Haiku).
import Anthropic from "npm:@anthropic-ai/sdk@1.8.0";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";
import { cors, erro, json } from "../_shared/cors.ts";
import { admin, doUsuario, ehRotina, perfilDaRequisicao } from "../_shared/supabase.ts";
import { planoPorRegras } from "./regras.ts";
import { exportarRoteiro, planoPorRegras360, type PontoTrava, type Questionario, type Respostas } from "../_shared/diagnostico360.ts";

const MODELO_PLANO = Deno.env.get("CLAUDE_MODEL_PLANO") || "claude-sonnet-5-5";
const MODELO_SUGESTAO = Deno.env.get("CLAUDE_MODEL") || "claude-haiku-5-5";
const URL_BASE = Deno.env.get("SUPABASE_URL")!;
const UUID = /^[0-9a-f-]{36}$/i;
const temReserva = (m: string) => /^claude-(opus-5-5|sonnet-5-5|fable-5)/.test(m);

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;
function emSegundoPlano(p: Promise<unknown>) {
  const seguro = p.catch((e) => console.error("gerar-plano", e instanceof Error ? e.message : String(e)));
  if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(seguro);
}

// ------------------------------------------------------------------ utilidades
const semTraco = (s: string) => s.replace(/\s*[–—]\s*/g, ", ").replace(/[ \t]+/g, " ").trim();
function limpar(v: unknown): unknown {
  if (typeof v === "string") return semTraco(v);
  if (Array.isArray(v)) return v.map(limpar);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, limpar(x)]));
  return v;
}
function hoje() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
function proximaSegunda(base: string, minDias: number) {
  const d = new Date(base + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + minDias);
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
const somaDias = (base: string, n: number) => { const d = new Date(base + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dataBr = (iso?: string | null) => iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "não informada";

// JSON do texto da resposta: aceita bloco ```json e texto em volta
function extrairJson(texto: string): Record<string, unknown> {
  const t = texto.replace(/^```(?:json)?\s*/m, "").replace(/```\s*$/m, "");
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("A IA não devolveu JSON.");
  return JSON.parse(t.slice(a, b + 1));
}
function textoDa(r: { content: { type: string }[] }) {
  return r.content.filter((b) => b.type === "text").map((b) => (b as unknown as { text: string }).text).join("");
}

// O radar do prompt da consultoria vem de 0 a 3; a tela mostra de 0 a 100
function normalizarPlano(c: Record<string, unknown>) {
  // A rubrica do prompt é de 0 a 3 (15/12/2026): a nota fica como veio e a escala vai junto, para a tela
  // mostrar "1 de 3". Plano antigo, sem escala, segue de 0 a 100.
  const p = c.pilares as { escala?: number; radar?: { nota: number }[] } | undefined;
  const radar = p?.radar ?? [];
  if (p && radar.length && radar.every((x) => typeof x.nota === "number" && x.nota <= 3)) p.escala = 3;
  return c;
}
function validarPlano(c: Record<string, unknown>) {
  const r = c.roteiro;
  if (!Array.isArray(r) || r.length === 0) throw new Error("O plano veio sem o roteiro dos 3 meses.");
  const acoes = r.flatMap((m: { frentes?: { acoes?: unknown[] }[] }) => (m.frentes ?? []).flatMap((f) => f.acoes ?? []));
  if (acoes.length === 0) throw new Error("O plano veio sem ações.");
}

type Cliente = Anthropic;
async function chamar(cliente: Cliente, o: {
  modelo: string; sistema: string; insumos: string; pedido: string; esforco: "low" | "medium" | "high";
  maxTokens: number; esquema?: Record<string, unknown>;
}) {
  const params = {
    model: o.modelo,
    max_tokens: o.maxTokens,
    ...(temReserva(o.modelo) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } : {}),
    system: [{ type: "text", text: o.sistema, cache_control: { type: "ephemeral" } }],
    output_config: { effort: o.esforco, ...(o.esquema ? { format: { type: "json_schema", schema: o.esquema } } : {}) },
    // Os insumos ficam no mesmo bloco nas duas chamadas (conferência e plano), para o cache servir à segunda
    messages: [{ role: "user", content: [
      { type: "text", text: o.insumos, cache_control: { type: "ephemeral" } },
      { type: "text", text: o.pedido },
    ] }],
  };
  const r = await cliente.beta.messages.stream(params as unknown as Anthropic.Beta.Messages.MessageCreateParamsStreaming).finalMessage();
  if (r.stop_reason === "refusal") throw new Error("A IA recusou o pedido.");
  if (r.stop_reason === "max_tokens") throw new Error("A resposta da IA passou do tamanho máximo.");
  return { texto: textoDa(r), modelo: r.model };
}

// ------------------------------------------------------------------ dados comuns
async function prompt(sb: SupabaseClient, chave: string) {
  const { data } = await sb.from("prompts_ia").select("texto, modelo").eq("chave", chave).eq("ativo", true).maybeSingle();
  return data as { texto: string; modelo: string | null } | null;
}
async function catalogo(sb: SupabaseClient) {
  const { data } = await sb.from("formacao_conteudos").select("codigo, titulo, tema, minutos, subtitulo")
    .eq("publicado", true).not("codigo", "is", null).order("ordem");
  return (data ?? []) as { codigo: string; titulo: string; tema: string | null; minutos: number | null; subtitulo: string | null }[];
}
// A Imersão Wise Makers é uma trilha (cinco aulas), com o código IMS; as aulas avulsas têm A01 a A13
const LINHA_IMERSAO = "| IMS | Imersão Wise Makers (trilha com 5 aulas, base de todo o método) | Todos os pilares | 324 min | Assistir primeiro, pelo time todo |";
const textoCatalogo = (c: Awaited<ReturnType<typeof catalogo>>) => c.length
  ? [LINHA_IMERSAO, ...c.map((a) => `| ${a.codigo} | ${a.titulo} | ${a.tema ?? ""} | ${a.minutos ?? ""} min | ${a.subtitulo ?? ""} |`)].join("\n")
  : "(catálogo vazio)";

// Insumos da consultoria, montados sempre do mesmo jeito (o cache depende disso)
async function insumosConsultoria(sb: SupabaseClient, indicacaoId: string) {
  const { data: i } = await sb.from("indicacoes").select("*").eq("id", indicacaoId).maybeSingle();
  if (!i) throw new Error("Lead não encontrado.");
  const [cli, par, cons, diag, cat, ped] = await Promise.all([
    sb.from("clientes").select("razao_social").eq("id", i.cliente_id).maybeSingle(),
    sb.from("parceiros").select("nome_fantasia, categoria_empresa, oferta_valor").eq("id", i.parceiro_id).maybeSingle(),
    i.responsavel_id ? sb.from("perfis").select("nome").eq("id", i.responsavel_id).maybeSingle() : Promise.resolve({ data: null }),
    sb.from("diagnosticos_lead").select("*").eq("indicacao_id", indicacaoId).maybeSingle(),
    catalogo(sb),
    // Cliente do parceiro (13/12/2026): o que a empresa mandou pelo portal, item por item
    sb.from("dados_pedidos").select("grupo, titulo, status, resposta, arquivos, comentario_wise").eq("indicacao_id", indicacaoId).order("ordem"),
  ]);
  const pedidos = ((ped as { data: unknown[] | null }).data ?? []) as {
    grupo: string | null; titulo: string; status: string; resposta: string | null; arquivos: { nome?: string }[]; comentario_wise: string | null;
  }[];
  const d = diag.data as Record<string, unknown> | null;
  let roteiro: unknown = null;
  {
    const q = sb.from("roteiros_diagnostico").select("versao, conteudo");
    const { data: r } = d?.roteiro_versao ? await q.eq("versao", d.roteiro_versao as string).maybeSingle() : await q.eq("ativo", true).maybeSingle();
    roteiro = r;
  }
  const cliente = (cli.data as { razao_social?: string } | null)?.razao_social ?? "Empresa";
  const parceiro = par.data as { nome_fantasia?: string; categoria_empresa?: string; oferta_valor?: string } | null;
  const consultor = (cons.data as { nome?: string } | null)?.nome ?? "não informado";
  const base = (i.data_reuniao as string | null)?.slice(0, 10) ?? hoje();
  const inicio = proximaSegunda(hoje(), 7);
  const texto = [
    "# INSUMOS DO PROJETO",
    "## Identidade do projeto",
    `Cliente: ${cliente}`,
    `Parceiro Wise Partners: ${parceiro?.nome_fantasia ?? "não informado"}`,
    `Solução do parceiro usada pelo cliente: ${parceiro?.categoria_empresa ?? "não informada"}${parceiro?.oferta_valor ? ` (${parceiro.oferta_valor})` : ""}`,
    `Data da reunião de diagnóstico: ${dataBr((d?.realizado_em as string) ?? base)}`,
    "Data da segunda reunião: a combinar",
    `Início do plano: ${dataBr(inicio)}`,
    `Consultor responsável: ${consultor}`,
    `Participantes do cliente: ${(d?.participantes as string) || "não informado"}`,
    `Necessidade registrada no lead: ${(i.necessidade as string) || "não informada"}`,
    "",
    "## Insumo 1. Transcrição da reunião de diagnóstico",
    (d?.transcricao as string)?.trim() || "(não enviada)",
    "",
    "## Insumo 2. Roteiro usado e anotações do consultor",
    roteiro ? `Roteiro (JSON):\n${JSON.stringify(roteiro)}` : "(roteiro não cadastrado)",
    `Respostas e anotações por pergunta (JSON):\n${JSON.stringify(d?.respostas ?? {})}`,
    (d?.observacoes as string) ? `Observações do consultor:\n${d!.observacoes}` : "",
    "",
    "## Insumo 3. Matriz 5x5 (notas oficiais do consultor pela evidência, de 1 a 5, chave pilar.critério)",
    JSON.stringify(d?.matriz ?? {}),
    d?.matriz_resultado ? `Resultado calculado: ${JSON.stringify(d.matriz_resultado)}` : "",
    Object.keys((d?.matriz_cliente as object) ?? {}).length
      ? `Nota que o próprio cliente deu (0 = não sei). A diferença para a nota do consultor mostra onde o cliente se vê melhor ou pior do que a evidência:\n${JSON.stringify(d!.matriz_cliente)}`
      : "",
    "",
    "## Insumo 4. Dados e documentos enviados no grupo",
    JSON.stringify(d?.dados ?? {}),
    pedidos.length ? `Itens pedidos à empresa e o que ela respondeu pelo portal (JSON):\n${JSON.stringify(pedidos.map((p) => ({
      grupo: p.grupo, item: p.titulo, situacao: p.status, resposta: p.resposta, arquivos: (p.arquivos ?? []).map((a) => a.nome), nota_wise: p.comentario_wise,
    })))}` : "",
    "",
    "## Insumo 6. Catálogo de aulas (código | título | tema | duração | resumo)",
    textoCatalogo(cat),
  ].filter((l) => l !== "").join("\n");
  return { texto, inicio, i };
}

// ------------------------------------------------------------------ conferência e plano da consultoria
const ESQ_CONF = {
  type: "object", additionalProperties: false, required: ["pode_produzir", "faltando_obrigatorio", "dados_ausentes", "perguntas_ao_consultor"],
  properties: {
    pode_produzir: { type: "boolean" },
    faltando_obrigatorio: { type: "array", items: { type: "string" } },
    dados_ausentes: { type: "array", items: { type: "object", additionalProperties: false, required: ["bloco", "dado", "efeito"],
      properties: { bloco: { type: "string" }, dado: { type: "string" }, efeito: { type: "string" } } } },
    perguntas_ao_consultor: { type: "array", items: { type: "string" } },
  },
};
const Conf = z.object({
  pode_produzir: z.boolean(), faltando_obrigatorio: z.array(z.string()),
  dados_ausentes: z.array(z.object({ bloco: z.string(), dado: z.string(), efeito: z.string() })),
  perguntas_ao_consultor: z.array(z.string()).max(3),
});
const PEDIDO_CONF = "Primeira chamada: conferência. Devolva só o objeto da conferência (seção 3.3), sem o invólucro \"conferencia\".";
const PEDIDO_PLANO = "Segunda chamada: planejamento. Devolva só o JSON completo da seção 7, válido, sem texto antes ou depois.";

async function conferir(sb: SupabaseClient, cliente: Cliente, indicacaoId: string) {
  const p = await prompt(sb, "planejamento_consultoria");
  if (!p) throw new Error("Falta o prompt de planejamento da consultoria (prompts_ia).");
  const extra = await prompt(sb, "conferencia");
  const { texto } = await insumosConsultoria(sb, indicacaoId);
  const r = await chamar(cliente, {
    modelo: p.modelo || MODELO_PLANO, sistema: p.texto, insumos: texto,
    pedido: extra ? `${PEDIDO_CONF}\n\n${extra.texto}` : PEDIDO_CONF, esforco: "low", maxTokens: 8000, esquema: ESQ_CONF,
  });
  return limpar(Conf.parse(JSON.parse(r.texto))) as z.infer<typeof Conf>;
}

async function falhar(sb: SupabaseClient, planoId: string, e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  console.error("gerar-plano", planoId, msg);
  await sb.from("planos_empresa").update({ situacao: "erro", etapa_ia: null, erro: msg.slice(0, 500) }).eq("id", planoId);
}

// Etapa 1: conferência. Se der para produzir, chama a etapa 2 numa nova execução da função
async function etapaConferencia(sb: SupabaseClient, cliente: Cliente, planoId: string, indicacaoId: string) {
  try {
    const conferencia = await conferir(sb, cliente, indicacaoId);
    if (!conferencia.pode_produzir) {
      await sb.from("planos_empresa").update({ conferencia, situacao: "rascunho", etapa_ia: null, conteudo: null }).eq("id", planoId);
      return;
    }
    await sb.from("planos_empresa").update({ conferencia, etapa_ia: "plano" }).eq("id", planoId);
    const segredo = Deno.env.get("CRON_SECRET");
    if (segredo) {
      const r = await fetch(`${URL_BASE}/functions/v1/gerar-plano`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-cron-secret": segredo, Authorization: `Bearer ${Deno.env.get("SUPABASE_ANON_KEY")}` },
        body: JSON.stringify({ modo: "continuar", plano_id: planoId }),
      });
      if (!r.ok) throw new Error(`Não consegui seguir para o plano (${r.status}).`);
    } else {
      await etapaPlano(sb, cliente, planoId);
    }
  } catch (e) {
    await falhar(sb, planoId, e);
  }
}

async function etapaPlano(sb: SupabaseClient, cliente: Cliente, planoId: string) {
  try {
    const { data: pl } = await sb.from("planos_empresa").select("indicacao_id, situacao").eq("id", planoId).maybeSingle();
    if (!pl?.indicacao_id || pl.situacao !== "gerando") return;
    const p = await prompt(sb, "planejamento_consultoria");
    if (!p) throw new Error("Falta o prompt de planejamento da consultoria (prompts_ia).");
    const { texto, inicio } = await insumosConsultoria(sb, pl.indicacao_id);
    const r = await chamar(cliente, { modelo: p.modelo || MODELO_PLANO, sistema: p.texto, insumos: texto, pedido: PEDIDO_PLANO, esforco: "medium", maxTokens: 64000 });
    const conteudo = normalizarPlano(limpar(extrairJson(r.texto)) as Record<string, unknown>);
    validarPlano(conteudo);
    const capa = (conteudo.capa ?? {}) as { inicio_plano?: string; fim_plano?: string };
    const ini = /^\d{4}-\d{2}-\d{2}$/.test(capa.inicio_plano ?? "") ? capa.inicio_plano! : inicio;
    const fim = /^\d{4}-\d{2}-\d{2}$/.test(capa.fim_plano ?? "") ? capa.fim_plano! : somaDias(ini, 90);
    await sb.from("planos_empresa").update({
      conteudo, situacao: "rascunho", etapa_ia: null, feito_por: "ia", modelo: r.modelo, erro: null,
      inicio: ini, fim, gerado_em: new Date().toISOString(),
    }).eq("id", planoId);
  } catch (e) {
    await falhar(sb, planoId, e);
  }
}

// ------------------------------------------------------------------ plano solo
async function planoSolo(sb: SupabaseClient, cadastroId: string) {
  const { data: c } = await sb.from("cadastros_cliente")
    .select("id, empresa, segmento, parceiro_id, empresa_id, formulario, diagnostico_resultado, faturamento_faixa, vendedores, respostas, questionario_versao")
    .eq("id", cadastroId).maybeSingle();
  if (!c?.empresa_id) throw new Error("Cadastro sem empresa.");
  const { data: existente } = await sb.from("planos_empresa").select("id, situacao").eq("cadastro_id", cadastroId)
    .in("situacao", ["gerando", "rascunho", "publicado"]).limit(1).maybeSingle();
  if (existente) return existente.id as string;

  const { data: novo, error } = await sb.from("planos_empresa").insert({
    parceiro_id: c.empresa_id, cadastro_id: cadastroId, origem: "solo", situacao: "gerando", etapa_ia: "plano",
  }).select("id").single();
  if (error) throw error;
  const planoId = novo.id as string;

  // Questionário v2 (Diagnóstico 360 em autopreenchimento, 18/12/2026): respostas em "respostas", plano na forma da devolutiva
  const v2 = c.respostas && typeof c.respostas === "object" && Object.keys(c.respostas as object).some((k) => k.startsWith("matriz."));
  if (v2) {
    emSegundoPlano(planoSoloV2(sb, planoId, c as unknown as CadastroV2).catch((e) => falhar(sb, planoId, e)));
    return planoId;
  }

  emSegundoPlano((async () => {
    const [{ data: par }, cat] = await Promise.all([
      sb.from("parceiros").select("nome_fantasia").eq("id", c.parceiro_id).maybeSingle(),
      catalogo(sb),
    ]);
    const parceiro = (par as { nome_fantasia?: string } | null)?.nome_fantasia ?? null;
    const empresa = ((c.formulario as Record<string, Record<string, unknown>>)?.geral?.empresa as string) || c.empresa;
    const inicio = hoje();
    let conteudo: Record<string, unknown> | null = null;
    let feitoPor = "regras", modelo: string | null = null;

    const chave = Deno.env.get("ANTHROPIC_API_KEY");
    const p = chave ? await prompt(sb, "planejamento_solo") : null;
    if (chave && p) {
      try {
        const insumos = [
          "# INSUMOS DA EMPRESA",
          `Empresa: ${empresa}`, `Parceiro que indicou: ${parceiro ?? "não informado"}`,
          `Faixa de faturamento informada: ${c.faturamento_faixa ?? "não informada"}. Vendedores: ${c.vendedores ?? "não informado"}.`,
          `Início do plano: ${dataBr(inicio)}. Fim: ${dataBr(somaDias(inicio, 90))}.`,
          "", "## Formulário guiado (JSON por bloco)", JSON.stringify({ ...(c.formulario as object), matriz: undefined }),
          "", "## Matriz 5x5 (notas de 1 a 5, chave pilar.critério)", JSON.stringify((c.formulario as { matriz?: unknown })?.matriz ?? {}),
          c.diagnostico_resultado ? `Resultado calculado: ${JSON.stringify(c.diagnostico_resultado)}` : "",
          "", "## Catálogo de aulas (código | título | tema | duração | resumo)", textoCatalogo(cat),
        ].filter((l) => l !== "").join("\n");
        const r = await chamar(new Anthropic({ apiKey: chave }), {
          modelo: p.modelo || MODELO_PLANO, sistema: p.texto, insumos,
          pedido: "Devolva só o JSON do plano, válido, sem texto antes ou depois.", esforco: "medium", maxTokens: 48000,
        });
        conteudo = normalizarPlano(limpar(extrairJson(r.texto)) as Record<string, unknown>);
        validarPlano(conteudo);
        feitoPor = "ia"; modelo = r.modelo;
      } catch (e) {
        console.error("gerar-plano solo, plano por regras no lugar", e instanceof Error ? e.message : String(e));
        conteudo = null;
      }
    }
    if (!conteudo) {
      conteudo = planoPorRegras({
        formulario: (c.formulario ?? {}) as Record<string, Record<string, unknown>>, empresa, parceiro, hoje: inicio,
        aulas: new Map(cat.map((a) => [a.codigo, a.titulo])),
      }) as unknown as Record<string, unknown>;
    }
    const { error: e1 } = await sb.from("planos_empresa").update({
      conteudo, situacao: "rascunho", etapa_ia: null, feito_por: feitoPor, modelo, inicio, fim: somaDias(inicio, 90),
      gerado_em: new Date().toISOString(), erro: null,
    }).eq("id", planoId);
    if (e1) throw e1;
    const { error: e2 } = await sb.rpc("_publicar_plano", { p_plano: planoId, p_quem: null });
    if (e2) throw e2;
  })().catch((e) => falhar(sb, planoId, e)));
  return planoId;
}

type CadastroV2 = { id: string; empresa: string; parceiro_id: string; faturamento_faixa: string | null; respostas: Respostas; questionario_versao: string | null };

const PEDIDO_V2 = `Abaixo estão as respostas do Diagnóstico Comercial 360 (formulário de autopreenchimento) e o "Plano calculado" em JSON,
montado por regras a partir dessas respostas. Devolva o MESMO JSON, válido, sem texto antes ou depois, reescrevendo só:
- sumario_executivo.texto (até 5 frases, com os números da empresa que já estão nos insumos);
- tres_pontos[].sintoma, causa_provavel, consequencia e por_que (mantenha ordem, pilar, angulo, nota e numeros);
- roteiro: os 3 blocos "Dias 0 a 30", "Dias 30 a 60" e "Dias 60 a 90", cada um atacando o ponto da mesma ordem, com 3 a 5 ações
  práticas no formato das ações recebidas (id, titulo, o_que_produzir, criterio_pronto, responsavel_cargo, prazo, esforco,
  horas_estimadas, pilar, prioridade, depende_de, aula). Em aula, use o código do catálogo quando uma aula ajudar, senão null.
  Respeite as horas por semana e o investimento que a empresa informou em Próximos passos;
- rituais.
Não mude capa, pilares, meta_escada, indicadores, hipoteses, dito_x_dados nem dados_ausentes.
Nunca invente número: use só os que estão nos insumos. Toda estimativa leva a palavra Hipótese.
Português do Brasil, frases curtas. Nunca use travessão nem meia-risca. Termo em inglês (lead, CRM, ticket, funil) ganha uma explicação curta na primeira vez.`;

/** Plano do questionário v2: regras sempre (os números saem daqui); a IA só reescreve textos e ações por cima. */
async function planoSoloV2(sb: SupabaseClient, planoId: string, c: CadastroV2) {
  const [{ data: par }, cat, { data: q }] = await Promise.all([
    sb.from("parceiros").select("nome_fantasia").eq("id", c.parceiro_id).maybeSingle(),
    catalogo(sb),
    sb.from("questionarios").select("config").eq("versao", c.questionario_versao ?? "2").maybeSingle(),
  ]);
  const cfg = (q as { config?: Questionario } | null)?.config;
  if (!cfg) throw new Error("Questionário não encontrado.");
  const parceiro = (par as { nome_fantasia?: string } | null)?.nome_fantasia ?? null;
  const inicio = hoje();
  const ctx = { faixa: c.faturamento_faixa, empresa: c.empresa, parceiro, hoje: inicio };
  const base = planoPorRegras360(cfg, c.respostas, ctx) as unknown as Record<string, unknown>;
  let conteudo: Record<string, unknown> = base;
  let feitoPor = "regras", modelo: string | null = null;

  const chave = Deno.env.get("ANTHROPIC_API_KEY");
  const p = chave ? await prompt(sb, "planejamento_solo") : null;
  if (chave && p) {
    try {
      const insumos = [
        "# INSUMOS DA EMPRESA", exportarRoteiro(cfg, c.respostas, ctx),
        "", "## Plano calculado (JSON)", JSON.stringify(base),
        "", "## Catálogo de aulas (código | título | tema | duração | resumo)", textoCatalogo(cat),
      ].join("\n");
      const r = await chamar(new Anthropic({ apiKey: chave }), {
        modelo: p.modelo || MODELO_PLANO, sistema: p.texto, insumos, pedido: PEDIDO_V2, esforco: "medium", maxTokens: 48000,
      });
      const ia = limpar(extrairJson(r.texto)) as Record<string, unknown>;
      const pontosBase = (base.tres_pontos ?? []) as PontoTrava[];
      const pontosIa = Array.isArray(ia.tres_pontos) ? ia.tres_pontos as Partial<PontoTrava>[] : [];
      conteudo = {
        ...base,
        sumario_executivo: { ...(base.sumario_executivo as object), ...((ia.sumario_executivo as object) ?? {}) },
        tres_pontos: pontosBase.map((pt, i) => {
          const x = pontosIa[i] ?? {};
          const txt = (k: keyof PontoTrava) => (typeof x[k] === "string" && (x[k] as string).trim() ? x[k] : pt[k]);
          return { ...pt, sintoma: txt("sintoma"), causa_provavel: txt("causa_provavel"), consequencia: txt("consequencia"), por_que: txt("por_que") };
        }),
        roteiro: Array.isArray(ia.roteiro) && ia.roteiro.length ? ia.roteiro : base.roteiro,
        rituais: Array.isArray(ia.rituais) && ia.rituais.length ? ia.rituais : base.rituais,
      };
      validarPlano(conteudo);
      feitoPor = "ia"; modelo = r.modelo;
    } catch (e) {
      console.error("gerar-plano solo v2, plano por regras no lugar", e instanceof Error ? e.message : String(e));
      conteudo = base;
    }
  }
  validarPlano(conteudo);
  const { error: e1 } = await sb.from("planos_empresa").update({
    conteudo, situacao: "rascunho", etapa_ia: null, feito_por: feitoPor, modelo, inicio, fim: somaDias(inicio, 90),
    gerado_em: new Date().toISOString(), erro: null,
  }).eq("id", planoId);
  if (e1) throw e1;
  const { error: e2 } = await sb.rpc("_publicar_plano", { p_plano: planoId, p_quem: null });
  if (e2) throw e2;
}

// ------------------------------------------------------------------ sugestão de como fazer a tarefa
const SISTEMA_SUGESTAO = `Você ajuda uma empresa a executar o plano de ação comercial de 3 meses que recebeu da Wise Makers.
Diga, de forma prática, como a empresa faz a tarefa recebida.
Regras obrigatórias:
- Português do Brasil, frases curtas e diretas, tratando a pessoa por você.
- Nunca use travessão nem meia-risca. Use vírgula, dois-pontos ou ponto. Sem emoji e sem exclamação.
- De 3 a 5 passos, na ordem em que se faz, cada um começando por um verbo no infinitivo e com no máximo 200 caracteres.
- Use o contexto enviado (o que produzir, critério de pronto, aula ligada, dados da empresa). Não invente fatos, nomes, valores nem números.
- Se houver aula ligada, diga em que passo assistir.
- Não indique outras empresas nem ferramentas pagas pelo nome.
- Se a tarefa pede falar com alguém (time, clientes), escreva em "mensagem" um texto curto pronto para enviar. Caso contrário, mensagem = null.`;
const ESQ_SUG = {
  type: "object", additionalProperties: false, required: ["passos", "mensagem"],
  properties: { passos: { type: "array", items: { type: "string" } }, mensagem: { anyOf: [{ type: "string" }, { type: "null" }] } },
};
const Sug = z.object({ passos: z.array(z.string()).min(1), mensagem: z.string().nullable() });

async function sugerir(sb: SupabaseClient, cliente: Cliente, tarefaId: string) {
  const { data: t } = await sb.from("tarefas_empresa")
    .select("id, titulo, o_que_produzir, criterio_pronto, responsavel_cargo, prazo, esforco, horas, mes, frente, aula_codigo, parceiro_id, conteudo_id")
    .eq("id", tarefaId).maybeSingle();
  if (!t) throw new Error("Tarefa não encontrada.");
  const [{ data: emp }, aula, p] = await Promise.all([
    sb.from("parceiros").select("nome_fantasia, categoria_empresa").eq("id", t.parceiro_id).maybeSingle(),
    t.conteudo_id ? sb.from("formacao_conteudos").select("titulo, minutos").eq("id", t.conteudo_id).maybeSingle() : Promise.resolve({ data: null }),
    prompt(sb, "sugestao_tarefa"),
  ]);
  const contexto = { tarefa: { ...t, parceiro_id: undefined, conteudo_id: undefined }, empresa: emp, aula: aula.data };
  const modelo = p?.modelo || MODELO_SUGESTAO;
  const r = await chamar(cliente, {
    modelo, sistema: p?.texto || SISTEMA_SUGESTAO, insumos: `Hoje é ${hoje()}. Tarefa e contexto (JSON):\n${JSON.stringify(contexto)}`,
    pedido: "Como fazer esta tarefa?", esforco: "low", maxTokens: 3000, esquema: ESQ_SUG,
  });
  const v = Sug.parse(JSON.parse(r.texto));
  const sugestao = {
    passos: v.passos.map(semTraco).filter(Boolean).slice(0, 5).map((x) => x.slice(0, 300)),
    mensagem: v.mensagem ? semTraco(v.mensagem).slice(0, 1200) || null : null,
  };
  const { error } = await sb.from("tarefas_empresa").update({ sugestao, sugestao_em: new Date().toISOString() }).eq("id", tarefaId);
  if (error) throw error;
  return sugestao;
}

// ------------------------------------------------------------------ entrada
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return erro("Use POST.", 405);
  try {
    const b = await req.json().catch(() => ({})) as Record<string, unknown>;
    const modo = String(b.modo ?? "");
    const sb = admin();
    const rotina = ehRotina(req);
    const chave = Deno.env.get("ANTHROPIC_API_KEY");
    const semChave = () => erro("A IA ainda não foi ligada: falta a chave ANTHROPIC_API_KEY nos segredos das Edge Functions do Supabase.", 503);

    if (modo === "solo") {
      if (!rotina) return erro("Sem permissão.", 403);
      const id = String(b.cadastro_id ?? "");
      if (!UUID.test(id)) return erro("Informe o cadastro.");
      return json({ plano_id: await planoSolo(sb, id) });
    }

    if (modo === "continuar") {
      if (!rotina) return erro("Sem permissão.", 403);
      const id = String(b.plano_id ?? "");
      if (!UUID.test(id) || !chave) return erro("Pedido inválido.");
      emSegundoPlano(etapaPlano(sb, new Anthropic({ apiKey: chave }), id));
      return json({ ok: true });
    }

    if (modo === "sugestao") {
      const id = String(b.tarefa_id ?? "");
      if (!UUID.test(id)) return erro("Informe a tarefa.");
      if (!rotina) {
        const perfil = await perfilDaRequisicao(req);
        if (!perfil) return erro("Não autenticado.", 401);
        // A regra da tabela decide: a empresa vê as próprias tarefas, o time vê todas
        const { data: vista } = await doUsuario(req).from("tarefas_empresa").select("id, sugestao_em").eq("id", id).maybeSingle();
        if (!vista) return erro("Tarefa não encontrada ou sem acesso.", 403);
        if (vista.sugestao_em && Date.now() - new Date(vista.sugestao_em).getTime() < 60_000) {
          return erro("Uma sugestão acabou de ser feita. Espere um minuto para pedir outra.", 429);
        }
      }
      if (!chave) return semChave();
      return json({ sugestao: await sugerir(sb, new Anthropic({ apiKey: chave }), id) });
    }

    if (modo === "plano" || modo === "conferencia") {
      const perfil = await perfilDaRequisicao(req);
      if (!perfil) return erro("Não autenticado.", 401);
      if (perfil.papel === "parceiro") return erro("Só o time da Wise gera o plano da consultoria.", 403);
      const id = String(b.indicacao_id ?? "");
      if (!UUID.test(id)) return erro("Informe o lead.");
      const { data: vista } = await doUsuario(req).from("indicacoes").select("id, empresa_id").eq("id", id).maybeSingle();
      if (!vista) return erro("Lead não encontrado ou sem acesso.", 403);
      if (!chave) return semChave();
      const cliente = new Anthropic({ apiKey: chave });

      if (modo === "conferencia") return json({ conferencia: await conferir(sb, cliente, id) });

      // Um pedido por vez: se já há um plano gerando há menos de 15 minutos, devolve ele
      const { data: andando } = await sb.from("planos_empresa").select("id, updated_at").eq("indicacao_id", id).eq("situacao", "gerando")
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (andando && Date.now() - new Date(andando.updated_at).getTime() < 15 * 60_000) return json({ plano_id: andando.id });
      if (andando) await sb.from("planos_empresa").update({ situacao: "erro", etapa_ia: null, erro: "A geração passou do tempo. Gere de novo." }).eq("id", andando.id);
      // Rascunhos e erros antigos saem de cena; o publicado continua valendo até o novo ser publicado
      await sb.from("planos_empresa").update({ situacao: "arquivado" }).eq("indicacao_id", id).in("situacao", ["rascunho", "erro"]);

      const { data: novo, error } = await sb.from("planos_empresa").insert({
        indicacao_id: id, parceiro_id: vista.empresa_id ?? null, origem: "consultoria", situacao: "gerando",
        etapa_ia: "conferencia", gerado_por: perfil.id,
      }).select("id").single();
      if (error) throw error;
      emSegundoPlano(etapaConferencia(sb, cliente, novo.id, id));
      return json({ plano_id: novo.id });
    }

    return erro("Modo desconhecido.");
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return erro("Limite de uso da IA atingido. Tente de novo em alguns minutos.", 429);
    if (e instanceof z.ZodError || e instanceof SyntaxError) return erro("A IA respondeu fora do formato. Tente de novo.", 502);
    if (e instanceof Anthropic.APIError) return erro("A IA não respondeu agora. Tente de novo em alguns minutos.", 502);
    return erro(e instanceof Error ? e.message : String(e), 500);
  }
});
