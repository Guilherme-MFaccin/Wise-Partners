// Leitura das mensagens novas dos grupos de WhatsApp ligados (04/12/2026). Roda todo dia às 18h30 (pg_cron, cabeçalho
// x-cron-secret) e também quando a Gestão aperta "Ler agora" no portal (com o login). Cada grupo com mensagens novas vira uma
// leitura pendente em Tarefas, Conversas. Função pública (verify_jwt = false): confere a rotina ou o perfil aqui dentro.
import { cors, erro, json } from "../_shared/cors.ts";
import { admin, ehRotina, perfilDaRequisicao } from "../_shared/supabase.ts";
import { lerConversa } from "../_shared/leitura.ts";

const fmt = (iso: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    if (!ehRotina(req)) {
      const perfil = await perfilDaRequisicao(req);
      if (!perfil) return erro("Não autenticado.", 401);
      if (!["admin", "parcerias"].includes(perfil.papel)) return erro("Só a Gestão lê os grupos.", 403);
    }
    const chave = Deno.env.get("ANTHROPIC_API_KEY");
    if (!chave) return erro("A leitura por IA ainda não foi ligada: falta a chave ANTHROPIC_API_KEY.", 503);
    const corpo = await req.json().catch(() => ({})) as { jid?: string };
    const sb = admin();
    let q = sb.from("whatsapp_grupos").select("jid, nome, parceiro_id, lido_ate").eq("ativo", true);
    if (corpo.jid) q = q.eq("jid", corpo.jid);
    const { data: grupos, error } = await q;
    if (error) throw error;

    const feitas: { grupo: string; mensagens: number }[] = [];
    for (const g of grupos ?? []) {
      const { data: msgs } = await sb.from("whatsapp_mensagens").select("autor, texto, enviada_em")
        .eq("grupo_jid", g.jid).gt("enviada_em", g.lido_ate ?? "1970-01-01").order("enviada_em").limit(3000);
      if (!msgs?.length) continue;
      const ultima = msgs[msgs.length - 1].enviada_em as string;
      const texto = `Conversa do grupo de WhatsApp "${g.nome}", mensagens de ${fmt(msgs[0].enviada_em)} a ${fmt(ultima)}:\n\n`
        + msgs.map((m) => `[${fmt(m.enviada_em)}] ${m.autor ?? "Alguém"}: ${m.texto}`).join("\n");
      let resultado: Record<string, unknown> | null = null;
      let parceiro = g.parceiro_id as string | null;
      let uso = { entrada: 0, saida: 0, modelo: "" };
      try {
        const l = await lerConversa(sb, chave, [{ type: "text", text: texto, cache_control: { type: "ephemeral" } }], parceiro);
        uso = l.uso;
        if (!l.precisaEscolher) { resultado = { leitura: l.leitura, etapa_atual: l.etapaAtual, identificacao: l.identificacao }; parceiro = l.parceiroId; }
      } catch (e) {
        resultado = { erro: e instanceof Error ? e.message : String(e) };
      }
      const { error: e2 } = await sb.from("leituras_ia").insert({
        origem: "whatsapp", estado: "pendente", externo_id: `${g.jid}:${ultima}`, titulo: `WhatsApp: ${g.nome} (${msgs.length} mensagens)`,
        texto, parceiro_id: parceiro, ocorrida_em: ultima, resultado, modelo: uso.modelo || null, tokens_entrada: uso.entrada, tokens_saida: uso.saida,
      });
      if (e2 && !/duplicate|leituras_ia_externo/.test(e2.message)) throw e2;
      await sb.from("whatsapp_grupos").update({ lido_ate: ultima }).eq("jid", g.jid);
      feitas.push({ grupo: g.nome as string, mensagens: msgs.length });
    }
    return json({ ok: true, lidos: feitas });
  } catch (e) {
    return erro(e instanceof Error ? e.message : String(e), 500);
  }
});
