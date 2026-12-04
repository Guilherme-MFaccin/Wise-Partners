// Ponte do robô do WhatsApp (04/12/2026). O robô roda no computador da Wise e fala só com esta função, com o cabeçalho
// x-robo-segredo (segredo WHATSAPP_ROBO_SEGREDO). Ele nunca recebe a chave do banco.
//   sinal:     manda a lista de grupos que enxerga (nome e quantidade de pessoas, sem mensagens) e recebe os grupos ligados
//   mensagens: manda mensagens novas; só as dos grupos ligados no portal são gravadas, as outras são descartadas aqui também
// Função pública (verify_jwt = false).
import { cors, erro, json } from "../_shared/cors.ts";
import { admin } from "../_shared/supabase.ts";

type Grupo = { jid: string; nome: string; participantes?: number };
type Mensagem = { id: string; grupo: string; autor?: string | null; texto: string; enviada_em: string };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return erro("Use POST.", 405);
  const segredo = Deno.env.get("WHATSAPP_ROBO_SEGREDO");
  if (!segredo || req.headers.get("x-robo-segredo") !== segredo) return erro("Segredo inválido.", 401);
  try {
    const corpo = await req.json() as { acao?: string; grupos?: Grupo[]; mensagens?: Mensagem[]; versao?: string };
    const sb = admin();
    const ativos = async () => new Set(((await sb.from("whatsapp_grupos").select("jid").eq("ativo", true)).data ?? []).map((g) => g.jid as string));

    if (corpo.acao === "sinal") {
      const grupos = (corpo.grupos ?? []).filter((g) => /@g\.us$/.test(g?.jid ?? "") && g.nome).slice(0, 2000)
        .map((g) => ({ jid: g.jid, nome: String(g.nome).slice(0, 200), participantes: Number.isFinite(g.participantes) ? g.participantes : null, visto_em: new Date().toISOString() }));
      if (grupos.length) {
        const { error } = await sb.from("whatsapp_grupos").upsert(grupos, { onConflict: "jid" });
        if (error) throw error;
      }
      await sb.from("whatsapp_robo").update({ ultimo_sinal: new Date().toISOString(), grupos_vistos: grupos.length, versao: corpo.versao ?? null }).eq("id", 1);
      return json({ ok: true, ativos: [...(await ativos())] });
    }

    if (corpo.acao === "mensagens") {
      const ligados = await ativos();
      const linhas = (corpo.mensagens ?? []).filter((m) => ligados.has(m?.grupo) && m.id && m.texto?.trim() && !Number.isNaN(Date.parse(m.enviada_em)))
        .slice(0, 1000)
        .map((m) => ({ id: String(m.id).slice(0, 200), grupo_jid: m.grupo, autor: m.autor ? String(m.autor).slice(0, 120) : null, texto: String(m.texto).slice(0, 20000), enviada_em: new Date(m.enviada_em).toISOString() }));
      if (linhas.length) {
        const { error } = await sb.from("whatsapp_mensagens").upsert(linhas, { onConflict: "id", ignoreDuplicates: true });
        if (error) throw error;
      }
      await sb.from("whatsapp_robo").update({ ultimo_sinal: new Date().toISOString() }).eq("id", 1);
      return json({ ok: true, gravadas: linhas.length, ativos: [...ligados] });
    }
    return erro("Ação desconhecida.");
  } catch (e) {
    return erro(e instanceof Error ? e.message : String(e), 500);
  }
});
