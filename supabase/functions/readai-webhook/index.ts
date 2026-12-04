// Webhook da Read AI (04/12/2026): ao fim de cada reunião (Meet ou gravação presencial pelo app de celular) a Read AI manda
// título, participantes, resumo e transcrição. Toda reunião aparece em Tarefas, Conversas:
//   reconhecida como do programa (empresa_da_conversa): a IA lê na hora e ela vai para "Para conferir";
//   não reconhecida: entra como solicitação, sem leitura da IA, para a Gestão aceitar ou recusar (recusar apaga a transcrição).
// Acesso: a URL leva a chave READAI_WEBHOOK_CHAVE (?chave=...). Função pública (verify_jwt = false).
// Assinatura (04/12/2026): a Read AI assina cada envio com a chave READAI_ASSINATURA. O formato exato não está publicado, então a
// função confere os formatos comuns de HMAC SHA-256 e, por enquanto, só registra no log qual bateu (READAI_ASSINATURA_MODO=exigir
// passa a recusar o envio sem assinatura válida). O valor da assinatura nunca vai para o log.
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

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const b64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)));
async function hmac(chave: Uint8Array, texto: string) {
  const k = await crypto.subtle.importKey("raw", new Uint8Array(chave), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", k, new TextEncoder().encode(texto));
}

// Confere a assinatura nos formatos mais comuns: chave como texto ou em base64; corpo puro, "timestamp.corpo" ou "id.timestamp.corpo";
// resultado em hex ou base64, com ou sem prefixo (sha256=, v1=)
async function conferirAssinatura(req: Request, bruto: string) {
  const segredo = Deno.env.get("READAI_ASSINATURA");
  const cabecalhos = [...req.headers.keys()].filter((n) => /signature|signing|hmac|webhook-id|timestamp/i.test(n));
  const comAssinatura = cabecalhos.filter((n) => /signature|signing|hmac/i.test(n));
  if (!segredo || !comAssinatura.length) return { valida: false, cabecalhos, formato: null as string | null };
  const chaves: [string, Uint8Array][] = [["texto", new TextEncoder().encode(segredo)]];
  try { chaves.push(["base64", Uint8Array.from(atob(segredo.replace(/^whsec_/, "")), (c) => c.charCodeAt(0))]); } catch { /* não é base64 */ }
  const ts = req.headers.get("webhook-timestamp") ?? req.headers.get("x-timestamp") ?? req.headers.get("x-read-timestamp");
  const id = req.headers.get("webhook-id");
  const textos: [string, string][] = [["corpo", bruto]];
  if (ts) textos.push(["timestamp.corpo", `${ts}.${bruto}`]);
  if (ts && id) textos.push(["id.timestamp.corpo", `${id}.${ts}.${bruto}`]);
  for (const nome of comAssinatura) {
    const valor = req.headers.get(nome) ?? "";
    const tStripe = /(?:^|,)t=(\d+)/.exec(valor)?.[1];
    if (tStripe) textos.push(["stripe", `${tStripe}.${bruto}`]);
    const candidatos = valor.split(/[\s,]+/).map((v) => v.replace(/^(sha256=|v1=|v1,|t=\d+)/, "")).filter(Boolean);
    for (const [nk, k] of chaves) for (const [nt, t] of textos) {
      const d = await hmac(k, t);
      if (candidatos.includes(hex(d)) || candidatos.includes(b64(d))) return { valida: true, cabecalhos, formato: `${nome} | chave ${nk} | ${nt}` };
    }
  }
  return { valida: false, cabecalhos, formato: null };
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
    const bruto = await req.text();
    const assinatura = await conferirAssinatura(req, bruto);
    console.log(JSON.stringify({ readai_assinatura: { valida: assinatura.valida, formato: assinatura.formato, cabecalhos: assinatura.cabecalhos } }));
    if (Deno.env.get("READAI_ASSINATURA_MODO") === "exigir" && !assinatura.valida) return erro("Assinatura inválida.", 401);
    let corpo: unknown = null;
    try { corpo = JSON.parse(bruto); } catch { /* corpo inválido */ }
    if (!corpo || typeof corpo !== "object") return erro("Corpo inválido.");
    const r = normalizar(corpo);
    const sb = admin();
    const { data: alvo, error } = await sb.rpc("empresa_da_conversa", { p_emails: r.emails, p_titulo: r.titulo });
    if (error) throw error;
    const { data: ja } = await sb.from("leituras_ia").select("id").eq("origem", "readai").eq("externo_id", r.id).limit(1).maybeSingle();
    if (ja) return json({ ok: true, guardada: true, repetida: true });
    // Não reconhecida: vira solicitação, sem a IA ler, para a Gestão decidir
    if (!alvo) {
      const { error: e2 } = await sb.from("leituras_ia").insert({
        origem: "readai", estado: "solicitacao", externo_id: r.id, titulo: r.titulo, texto: r.texto,
        ocorrida_em: r.inicio && !Number.isNaN(Date.parse(r.inicio)) ? new Date(r.inicio).toISOString() : new Date().toISOString(),
      });
      if (e2) throw e2;
      return json({ ok: true, guardada: true, solicitacao: true });
    }
    // Responde logo e lê em segundo plano (a leitura leva alguns segundos)
    const tarefa = processar(r, (alvo as { parceiro_id: string | null }).parceiro_id);
    const rt = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
    if (rt) rt.waitUntil(tarefa); else await tarefa;
    return json({ ok: true, guardada: true });
  } catch (e) {
    return erro(e instanceof Error ? e.message : String(e), 500);
  }
});
