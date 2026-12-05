// Leitura das mensagens dos grupos de WhatsApp ligados, quase ao vivo (04/12/2026).
// A rotina (pg_cron, a cada 10 minutos, cabeçalho x-cron-secret) lê o grupo cuja conversa parou há 15 minutos ou que juntou
// 40 mensagens novas. A Gestão pode mandar ler na hora pelo portal (com o login), sem esperar a conversa parar.
// Cada grupo tem no máximo uma leitura pendente: enquanto ninguém confere, as mensagens novas entram nela e ela é relida inteira.
// Função pública (verify_jwt = false): confere a rotina ou o perfil aqui dentro.
import { cors, erro, json } from "../_shared/cors.ts";
import { admin, ehRotina, perfilDaRequisicao } from "../_shared/supabase.ts";
import { lerConversa } from "../_shared/leitura.ts";

const SILENCIO_MIN = 15;
const LOTE_MAXIMO = 40;
const fmt = (iso: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const rotina = ehRotina(req);
    if (!rotina) {
      const perfil = await perfilDaRequisicao(req);
      if (!perfil) return erro("Não autenticado.", 401);
      if (!["admin", "parcerias"].includes(perfil.papel)) return erro("Só a Gestão lê os grupos.", 403);
    }
    const chave = Deno.env.get("ANTHROPIC_API_KEY");
    if (!chave) return erro("A leitura por IA ainda não foi ligada: falta a chave ANTHROPIC_API_KEY.", 503);
    const corpo = await req.json().catch(() => ({})) as { jid?: string };
    const sb = admin();
    // Grupos ligados e conversas particulares ligadas a uma empresa (triagem e possível parceiro ficam de fora)
    let q = sb.rpc("whatsapp_para_ler").select("jid, nome, tipo, parceiro_id, lido_ate");
    if (corpo.jid) q = q.eq("jid", corpo.jid);
    const { data: grupos, error } = await q;
    if (error) throw error;

    const feitas: { grupo: string; mensagens: number }[] = [];
    for (const g of (grupos ?? []) as { jid: string; nome: string; tipo: string; parceiro_id: string | null; lido_ate: string | null }[]) {
      // Mensagens ainda não lidas
      const { data: novas } = await sb.from("whatsapp_mensagens").select("enviada_em")
        .eq("grupo_jid", g.jid).gt("enviada_em", g.lido_ate ?? "1970-01-01").order("enviada_em");
      if (!novas?.length) continue;
      const ultimaNova = novas[novas.length - 1].enviada_em as string;
      const parada = Date.now() - new Date(ultimaNova).getTime() >= SILENCIO_MIN * 60_000;
      if (rotina && !parada && novas.length < LOTE_MAXIMO) continue; // conversa ainda acontecendo

      // A leitura pendente do grupo, se houver, cobre a conversa desde a primeira mensagem dela
      const { data: pendente } = await sb.from("leituras_ia").select("id, desde, parceiro_id")
        .eq("origem", "whatsapp").eq("externo_id", g.jid).eq("estado", "pendente").maybeSingle();
      const desde = (pendente?.desde as string | null) ?? (novas[0].enviada_em as string);
      const { data: msgs } = await sb.from("whatsapp_mensagens").select("autor, texto, enviada_em")
        .eq("grupo_jid", g.jid).gte("enviada_em", desde).order("enviada_em").limit(3000);
      if (!msgs?.length) continue;
      const ultima = msgs[msgs.length - 1].enviada_em as string;
      const texto = `${g.tipo === "pessoa" ? "Conversa particular de WhatsApp com" : "Conversa do grupo de WhatsApp"} "${g.nome}", mensagens de ${fmt(msgs[0].enviada_em)} a ${fmt(ultima)}:\n\n`
        + msgs.map((m) => `[${fmt(m.enviada_em)}] ${m.autor ?? "Alguém"}: ${m.texto}`).join("\n");

      let resultado: Record<string, unknown> | null = null;
      let parceiro = (g.parceiro_id as string | null) ?? (pendente?.parceiro_id as string | null) ?? null;
      let uso = { entrada: 0, saida: 0, modelo: "" };
      try {
        const l = await lerConversa(sb, chave, [{ type: "text", text: texto, cache_control: { type: "ephemeral" } }], parceiro);
        uso = l.uso;
        if (!l.precisaEscolher) { resultado = { leitura: l.leitura, etapa_atual: l.etapaAtual, identificacao: l.identificacao }; parceiro = l.parceiroId; }
      } catch (e) {
        resultado = { erro: e instanceof Error ? e.message : String(e) };
      }
      const dados = {
        titulo: `WhatsApp: ${g.nome} (${msgs.length} mensagens)`, texto, parceiro_id: parceiro, ocorrida_em: ultima, resultado,
        modelo: uso.modelo || null, tokens_entrada: uso.entrada, tokens_saida: uso.saida,
      };
      const r = pendente
        ? await sb.from("leituras_ia").update(dados).eq("id", pendente.id)
        : await sb.from("leituras_ia").insert({ ...dados, origem: "whatsapp", estado: "pendente", externo_id: g.jid, desde });
      if (r.error) throw r.error;
      await sb.from("whatsapp_grupos").update({ lido_ate: ultima }).eq("jid", g.jid);
      feitas.push({ grupo: g.nome as string, mensagens: msgs.length });
    }
    return json({ ok: true, lidos: feitas });
  } catch (e) {
    return erro(e instanceof Error ? e.message : String(e), 500);
  }
});
