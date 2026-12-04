// Webhook da Read AI (04/12/2026): ao fim de cada reunião (Meet ou gravação presencial pelo app de celular) a Read AI manda
// título, participantes, resumo e transcrição. Só a conversa do Wise Partners é guardada (empresa_da_conversa); as outras são
// descartadas na hora, sem gravar nada. A IA lê a conversa e a leitura fica em Tarefas, Conversas, para a Gestão conferir.
// Acesso: a URL leva a chave READAI_WEBHOOK_CHAVE (?chave=...). Função pública (verify_jwt = false).
import { cors, erro, json } from "../_shared/cors.ts";
import { admin } from "../_shared/supabase.ts";
import { lerConversa } from "../_shared/leitura.ts";

type Reuniao = { id: string; titulo: string; inicio: string | null; emails: string[]; participantes: string[]; texto: string };

// O formato da Read AI é lido com tolerância: campos ausentes ficam vazios e nada quebra
function normalizar(c: any): Reuniao {
  const pessoas: any[] = [...(Array.isArray(c?.participants) ? c.participants : []), ...(Array.isArray(c?.attendees) ? c.attendees : []), ...(c?.owner ? [c.owner] : [])];
  const emails = [...new Set(pessoas.map((p) => String(p?.email ?? "").trim().toLowerCase()).filter((e) => e.includes("@")))];
  const nomes = [...new Set(pessoas.map((p) => String(p?.name ?? p?.email ?? "").trim()).filter(Boolean))];
  const titulo = String(c?.title ?? c?.meeting_title ?? c?.name ?? "Reunião sem título").slice(0, 300);
  const inicio = c?.start_time ?? c?.started_at ?? c?.start ?? null;
  const itens = (Array.isArray(c?.action_items) ? c.action_items : []).map((a: any) => (typeof a === "string" ? a : a?.text ?? "")).filter(Boolean);
  const blocos = Array.isArray(c?.transcript?.speaker_blocks) ? c.transcript.speaker_blocks : [];
  const transcricao = blocos.length
    ? blocos.map((b: any) => `${b?.speaker?.name ?? "Participante"}: ${b?.words ?? b?.text ?? ""}`).join("\n")
    : typeof c?.transcript === "string" ? c.transcript : "";
  const partes = [
    `Reunião: ${titulo}`,
    inicio ? `Quando: ${inicio}` : "",
    nomes.length ? `Participantes: ${nomes.join(", ")}` : "",
    c?.summary ? `Resumo da Read AI: ${typeof c.summary === "string" ? c.summary : JSON.stringify(c.summary)}` : "",
    itens.length ? `Itens de ação da Read AI:\n- ${itens.join("\n- ")}` : "",
    transcricao ? `Transcrição:\n${transcricao}` : "",
  ].filter(Boolean);
  const id = String(c?.session_id ?? c?.id ?? c?.meeting_id ?? `${titulo}|${inicio ?? ""}`);
  return { id, titulo, inicio: typeof inicio === "string" ? inicio : null, emails, participantes: nomes, texto: partes.join("\n\n").slice(0, 400_000) };
}

async function processar(r: Reuniao, parceiroId: string | null) {
  const sb = admin();
  const chave = Deno.env.get("ANTHROPIC_API_KEY");
  let resultado: Record<string, unknown> | null = null;
  let parceiro = parceiroId;
  let uso = { entrada: 0, saida: 0, modelo: "" };
  if (chave) {
    try {
      const l = await lerConversa(sb, chave, [{ type: "text", text: r.texto, cache_control: { type: "ephemeral" } }], parceiroId);
      uso = l.uso;
      if (!l.precisaEscolher) { resultado = { leitura: l.leitura, etapa_atual: l.etapaAtual, identificacao: l.identificacao }; parceiro = l.parceiroId; }
    } catch (e) {
      // Sem leitura da IA a conversa ainda entra para conferir; a pessoa pode pedir a leitura de novo na tela
      resultado = { erro: e instanceof Error ? e.message : String(e) };
    }
  }
  await sb.from("leituras_ia").insert({
    origem: "readai", estado: "pendente", externo_id: r.id, titulo: r.titulo, texto: r.texto, parceiro_id: parceiro,
    ocorrida_em: r.inicio && !Number.isNaN(Date.parse(r.inicio)) ? new Date(r.inicio).toISOString() : new Date().toISOString(),
    resultado, modelo: uso.modelo || null, tokens_entrada: uso.entrada, tokens_saida: uso.saida,
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return erro("Use POST.", 405);
  const esperada = Deno.env.get("READAI_WEBHOOK_CHAVE");
  if (!esperada || new URL(req.url).searchParams.get("chave") !== esperada) return erro("Chave inválida.", 401);
  try {
    const corpo = await req.json().catch(() => null);
    if (!corpo || typeof corpo !== "object") return erro("Corpo inválido.");
    const r = normalizar(corpo);
    const sb = admin();
    const { data: alvo, error } = await sb.rpc("empresa_da_conversa", { p_emails: r.emails, p_titulo: r.titulo });
    if (error) throw error;
    // Não é do programa: nada é guardado
    if (!alvo) return json({ ok: true, guardada: false });
    const { data: ja } = await sb.from("leituras_ia").select("id").eq("origem", "readai").eq("externo_id", r.id).limit(1).maybeSingle();
    if (ja) return json({ ok: true, guardada: true, repetida: true });
    // Responde logo e lê em segundo plano (a leitura leva alguns segundos)
    const tarefa = processar(r, (alvo as { parceiro_id: string | null }).parceiro_id);
    const rt = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
    if (rt) rt.waitUntil(tarefa); else await tarefa;
    return json({ ok: true, guardada: true });
  } catch (e) {
    return erro(e instanceof Error ? e.message : String(e), 500);
  }
});
