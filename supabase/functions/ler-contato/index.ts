// Lê um arquivo de contato (transcrição de reunião em PDF, e-mail, print de conversa, documento ou texto colado) com o Claude
// e propõe o que muda na ficha: resumo, próximo passo, tarefas novas, tarefas abertas que a conversa resolveu e a etapa do funil.
// Nada é gravado aqui além do registro da leitura: a pessoa confere e confirma no portal (registrar_contato_lido).
// Chave: ANTHROPIC_API_KEY nos segredos das Edge Functions. Modelo: CLAUDE_MODEL (padrão claude-haiku-5-5, escolhido pelo
// patrocinador em 30/11/2026 pelo custo: centavos por reunião).
import Anthropic from "npm:@anthropic-ai/sdk@1.8.0";
import { z } from "npm:zod@3";
import { cors, erro, json } from "../_shared/cors.ts";
import { admin, doUsuario, perfilDaRequisicao } from "../_shared/supabase.ts";
import { limparProfundo } from "../_shared/texto.ts";

const PAPEIS = ["admin", "parcerias", "consultor", "comercial"];
const TIPOS = ["reuniao_presencial", "reuniao_online", "ligacao", "whatsapp", "email", "evento", "documento_enviado", "outro"] as const;
const ETAPAS_IA = ["sem_contato", "contato_feito", "retornou", "reuniao_agendada", "reuniao_realizada", "qualificacao", "proposta_decisor", "fechamento"];
const LIMITE_BASE64 = 22_000_000; // cerca de 16 MB de arquivo

// O mesmo sistema nas duas chamadas (identificar a empresa e ler o contato) para o documento ficar no cache entre elas
const SISTEMA = `Você trabalha no Portal Wise Partners, da Wise Makers (consultoria de estruturação comercial de Maringá, PR).
O time registra no portal as conversas com empresas parceiras, clientes do grupo e empresas da comunidade.
Regras obrigatórias:
- Escreva em português do Brasil, frases curtas e diretas.
- Nunca use travessão nem meia-risca. Use vírgula, dois-pontos ou ponto.
- Não invente fatos. O que o documento não diz fica null ou lista vazia.
- Datas relativas ("semana que vem", "dia 10") viram datas absolutas no formato AAAA-MM-DD, a partir da data de hoje informada.
- Use somente os ids que aparecem nos dados enviados.`;

const nulo = <T extends Record<string, unknown>>(s: T) => ({ anyOf: [s, { type: "null" }] });
const ESQUEMA_ID = {
  type: "object", additionalProperties: false, required: ["parceiro_id", "confianca", "motivo"],
  properties: {
    parceiro_id: nulo({ type: "string" }),
    confianca: { type: "string", enum: ["alta", "media", "baixa"] },
    motivo: { type: "string" },
  },
};
const ESQUEMA_LEITURA = {
  type: "object", additionalProperties: false,
  required: ["tipo_contato", "data_contato", "participantes", "resumo", "decisoes", "pendencias_wise", "pendencias_parceiro",
    "proximo_passo", "outras_tarefas", "tarefas_concluidas", "etapa_sugerida"],
  properties: {
    tipo_contato: { type: "string", enum: [...TIPOS] },
    data_contato: nulo({ type: "string", format: "date" }),
    participantes: { type: "string" },
    resumo: { type: "string" },
    decisoes: { type: "array", items: { type: "string" } },
    pendencias_wise: { type: "array", items: { type: "string" } },
    pendencias_parceiro: { type: "array", items: { type: "string" } },
    proximo_passo: nulo({
      type: "object", additionalProperties: false, required: ["descricao", "data", "responsavel_id"],
      properties: { descricao: { type: "string" }, data: nulo({ type: "string", format: "date" }), responsavel_id: nulo({ type: "string" }) },
    }),
    outras_tarefas: {
      type: "array", items: {
        type: "object", additionalProperties: false, required: ["titulo", "prazo", "responsavel_id"],
        properties: { titulo: { type: "string" }, prazo: nulo({ type: "string", format: "date" }), responsavel_id: nulo({ type: "string" }) },
      },
    },
    tarefas_concluidas: {
      type: "array", items: {
        type: "object", additionalProperties: false, required: ["tarefa_id", "motivo"],
        properties: { tarefa_id: { type: "string" }, motivo: { type: "string" } },
      },
    },
    etapa_sugerida: nulo({
      type: "object", additionalProperties: false, required: ["codigo", "motivo"],
      properties: { codigo: { type: "string" }, motivo: { type: "string" } },
    }),
  },
};

const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable();
const Leitura = z.object({
  tipo_contato: z.enum(TIPOS),
  data_contato: data,
  participantes: z.string().max(500),
  resumo: z.string().max(4000),
  decisoes: z.array(z.string().max(500)).max(20),
  pendencias_wise: z.array(z.string().max(500)).max(20),
  pendencias_parceiro: z.array(z.string().max(500)).max(20),
  proximo_passo: z.object({ descricao: z.string().max(300), data, responsavel_id: z.string().nullable() }).nullable(),
  outras_tarefas: z.array(z.object({ titulo: z.string().max(200), prazo: data, responsavel_id: z.string().nullable() })).max(10),
  tarefas_concluidas: z.array(z.object({ tarefa_id: z.string(), motivo: z.string().max(300) })).max(30),
  etapa_sugerida: z.object({ codigo: z.string(), motivo: z.string().max(300) }).nullable(),
});
const Identificacao = z.object({ parceiro_id: z.string().nullable(), confianca: z.enum(["alta", "media", "baixa"]), motivo: z.string() });

type Arquivo = { nome: string; mime: string; base64: string };
type Bloco = Anthropic.Beta.Messages.BetaContentBlockParam;

function hojeBrasilia() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

// O conteúdo do contato vai primeiro e com cache: a segunda chamada reaproveita o documento já lido
function blocoDoContato(arquivo: Arquivo | null, texto: string | null): Bloco[] {
  const blocos: Bloco[] = [];
  if (arquivo?.mime === "application/pdf") {
    blocos.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: arquivo.base64 }, title: arquivo.nome, cache_control: { type: "ephemeral" } });
  } else if (arquivo && /^image\/(png|jpeg|webp|gif)$/.test(arquivo.mime)) {
    blocos.push({ type: "image", source: { type: "base64", media_type: arquivo.mime as "image/png", data: arquivo.base64 }, cache_control: { type: "ephemeral" } });
  }
  if (texto?.trim()) blocos.push({ type: "text", text: `Conteúdo do contato${arquivo ? ` (${arquivo.nome})` : ""}:\n\n${texto.trim()}`, cache_control: { type: "ephemeral" } });
  return blocos;
}

const MODELO = Deno.env.get("CLAUDE_MODEL") || "claude-haiku-5-5";
// Reserva automática quando o modelo recusa: só existe para Opus 5.5, Sonnet 5.5 e Fable. O Haiku 5.5 não tem.
const TEM_RESERVA = /^claude-(opus-5-5|sonnet-5-5|fable-5)/.test(MODELO);

async function perguntar<T>(cliente: Anthropic, contato: Bloco[], instrucao: string, esquema: object, validar: z.ZodType<T>) {
  const params = {
    model: MODELO,
    max_tokens: 16000,
    ...(TEM_RESERVA ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } : {}),
    system: SISTEMA,
    output_config: { effort: "medium", format: { type: "json_schema", schema: esquema } },
    messages: [{ role: "user", content: [...contato, { type: "text", text: instrucao }] }],
  };
  const r = await cliente.beta.messages.create(params as unknown as Anthropic.Beta.Messages.MessageCreateParamsNonStreaming);
  if (r.stop_reason === "refusal") throw new Error("A IA não conseguiu ler este arquivo. Registre o contato à mão.");
  if (r.stop_reason === "max_tokens") throw new Error("O arquivo é longo demais para ler de uma vez. Divida em partes.");
  const textoResposta = r.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("");
  const valor = validar.parse(JSON.parse(textoResposta));
  return { valor, uso: r.usage, modelo: r.model };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const perfil = await perfilDaRequisicao(req);
    if (!perfil) return erro("Não autenticado.", 401);
    if (!PAPEIS.includes(perfil.papel)) return erro("Seu acesso não registra contatos.", 403);
    const chave = Deno.env.get("ANTHROPIC_API_KEY");
    if (!chave) return erro("A leitura por IA ainda não foi ligada: falta a chave ANTHROPIC_API_KEY nos segredos das Edge Functions do Supabase.", 503);

    const corpo = await req.json() as { parceiro_id?: string | null; texto?: string | null; arquivo?: Arquivo | null };
    const arquivo = corpo.arquivo?.base64 ? corpo.arquivo : null;
    const texto = corpo.texto ? String(corpo.texto).slice(0, 400_000) : null;
    if (!arquivo && !texto?.trim()) return erro("Envie um arquivo ou cole o texto da conversa.");
    if (arquivo && arquivo.base64.length > LIMITE_BASE64) return erro("O arquivo passa de 16 MB.");
    if (arquivo && arquivo.mime !== "application/pdf" && !/^image\//.test(arquivo.mime)) return erro("Envie PDF ou imagem. Word e texto são lidos no navegador antes do envio.");

    // Leituras com o acesso de quem chamou: a regra das tabelas decide o que a IA pode ver
    const sb = doUsuario(req);
    const cliente = new Anthropic({ apiKey: chave });
    const contato = blocoDoContato(arquivo, texto);
    const hoje = hojeBrasilia();
    let entrada = 0, saida = 0, modelo = "";
    const somar = (u: Anthropic.Beta.Messages.BetaUsage, m: string) => {
      entrada += (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
      saida += u.output_tokens ?? 0;
      modelo = m;
    };

    // 1. Qual é a empresa (quando a pessoa não escolheu)
    let parceiroId = corpo.parceiro_id ?? null;
    let identificacao: z.infer<typeof Identificacao> | null = null;
    if (!parceiroId) {
      const { data: candidatos, error } = await sb.from("parceiros").select("id, nome_fantasia, razao_social, cidade, uf").order("nome_fantasia").limit(800);
      if (error) throw error;
      const r = await perguntar(cliente, contato,
        `Hoje é ${hoje}. Diga de qual empresa da lista é esta conversa. Considere o nome da empresa, a razão social e as pessoas citadas.
Se nenhuma empresa da lista bater com segurança, devolva parceiro_id null.
Empresas: ${JSON.stringify(candidatos ?? [])}`,
        ESQUEMA_ID, Identificacao);
      somar(r.uso, r.modelo);
      identificacao = r.valor;
      parceiroId = (candidatos ?? []).some((c) => c.id === r.valor.parceiro_id) ? r.valor.parceiro_id : null;
      if (!parceiroId) {
        return json({ precisa_escolher: true, identificacao, uso: { entrada, saida, modelo } });
      }
    }

    // 2. Contexto da empresa: etapa, tarefas abertas, próximo passo e quem é do time
    const [p, tarefas, passos, perfis, contatos] = await Promise.all([
      sb.from("parceiros").select("id, nome_fantasia, razao_social, tipo_parceria, etapa, responsavel_id").eq("id", parceiroId).maybeSingle(),
      sb.from("tarefas").select("id, titulo, detalhe, prazo, origem").eq("parceiro_id", parceiroId).not("status", "in", "(feito,cancelada)").limit(60),
      sb.from("proximos_passos").select("descricao, data").eq("parceiro_id", parceiroId).eq("estado", "aberto").limit(1),
      sb.from("perfis").select("id, nome, papel").in("papel", ["admin", "parcerias", "consultor", "comercial"]).eq("ativo", true),
      sb.from("parceiro_contatos").select("contato:contatos(nome, cargo)").eq("parceiro_id", parceiroId).limit(20),
    ]);
    if (p.error) throw p.error;
    if (!p.data) return erro("Empresa não encontrada ou sem acesso.", 404);
    const etapasPermitidas = ETAPAS_IA;
    const r = await perguntar(cliente, contato,
      `Hoje é ${hoje}. Leia o contato acima com a empresa ${p.data.nome_fantasia} e devolva o registro para a ficha.
- tipo_contato: o canal da conversa (transcrição do Meet ou Zoom é reuniao_online).
- data_contato: a data da conversa, se o documento disser; senão null.
- participantes: nomes e papéis de quem participou, numa linha.
- resumo: até 6 frases com o que importa para a parceria.
- decisoes, pendencias_wise, pendencias_parceiro: itens curtos.
- proximo_passo: a principal ação combinada, com data e responsável (id de alguém do time, ou null se for da empresa ou não estiver claro).
- outras_tarefas: outras ações que alguém da Wise precisa fazer, no máximo 5, cada uma com verbo no infinitivo.
- tarefas_concluidas: só tarefas abertas da lista que a conversa claramente resolveu, com o motivo.
- etapa_sugerida: só se a conversa mostrar que a empresa avançou ou recuou no funil; use um código da lista de etapas; senão null.
Dados: ${JSON.stringify({
        empresa: p.data,
        etapas_do_funil: etapasPermitidas,
        tarefas_abertas: tarefas.data ?? [],
        proximo_passo_atual: passos.data?.[0] ?? null,
        time_da_wise: (perfis.data ?? []).map((x) => ({ id: x.id, nome: x.nome })),
        contatos_da_empresa: (contatos.data ?? []).map((c: any) => c.contato).filter(Boolean),
      })}`,
      ESQUEMA_LEITURA, Leitura);
    somar(r.uso, r.modelo);

    // Só ids que existem: a IA não inventa tarefa, pessoa nem etapa
    const idsTarefas = new Set((tarefas.data ?? []).map((t) => t.id));
    const idsPerfis = new Set((perfis.data ?? []).map((x) => x.id));
    const v = r.valor;
    const leitura = limparProfundo({
      ...v,
      proximo_passo: v.proximo_passo && v.proximo_passo.descricao.trim()
        ? { ...v.proximo_passo, responsavel_id: idsPerfis.has(v.proximo_passo.responsavel_id ?? "") ? v.proximo_passo.responsavel_id : null } : null,
      outras_tarefas: v.outras_tarefas.filter((t) => t.titulo.trim()).map((t) => ({ ...t, responsavel_id: idsPerfis.has(t.responsavel_id ?? "") ? t.responsavel_id : null })),
      tarefas_concluidas: v.tarefas_concluidas.filter((t) => idsTarefas.has(t.tarefa_id))
        .map((t) => ({ ...t, titulo: (tarefas.data ?? []).find((x) => x.id === t.tarefa_id)?.titulo ?? "" })),
      etapa_sugerida: v.etapa_sugerida && etapasPermitidas.includes(v.etapa_sugerida.codigo) && v.etapa_sugerida.codigo !== p.data.etapa ? v.etapa_sugerida : null,
    });

    // Registro da leitura (custo e auditoria), com a service_role porque a tabela não aceita escrita direta
    const { data: reg } = await admin().from("leituras_ia").insert({
      parceiro_id: parceiroId, autor_id: perfil.id, arquivo_nome: arquivo?.nome ?? null, modelo,
      tokens_entrada: entrada, tokens_saida: saida, resultado: leitura,
    }).select("id").single();

    return json({ parceiro_id: parceiroId, identificacao, leitura, leitura_id: reg?.id ?? null, etapa_atual: p.data.etapa, uso: { entrada, saida, modelo } });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return erro("A chave da IA foi recusada. Confira ANTHROPIC_API_KEY nos segredos do Supabase.", 502);
    if (e instanceof Anthropic.RateLimitError) return erro("Limite de uso da IA atingido. Tente de novo em alguns minutos.", 429);
    if (e instanceof Anthropic.APIError) return erro(`A IA respondeu com erro ${e.status}. Tente de novo.`, 502);
    if (e instanceof z.ZodError) return erro("A IA devolveu um resultado fora do formato. Tente de novo.", 502);
    return erro(e instanceof Error ? e.message : String(e), 500);
  }
});
