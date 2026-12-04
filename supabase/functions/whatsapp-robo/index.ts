// Ponte do robô do WhatsApp (04/12/2026). O robô roda no computador da Wise e fala só com esta função, com o cabeçalho
// x-robo-segredo (segredo WHATSAPP_ROBO_SEGREDO). Ele nunca recebe a chave do banco.
//   sinal:     lista de grupos que ele enxerga (nome e quantidade de pessoas, sem mensagens); recebe os grupos ligados e as
//              fotos que o portal já tem, para só mandar foto nova
//   mensagens: mensagens novas; só as dos grupos ligados (e depois de ligados) são gravadas
//   conexao:   estado da conexão com o WhatsApp e, enquanto espera, o código QR que a Gestão lê no portal
//   ciclo:     (Mensagens, 04/12/2026) manda as mensagens novas e recebe a fila do que fazer: enviar mensagem, criar grupo,
//              buscar convite, trocar foto. Também diz de quanto em quanto tempo voltar (3 s com Mensagens aberta, 30 s fora)
//              (04/12/2026, robô 1.3) também buscar mensagens anteriores de um grupo e reconectar para trazer o histórico
//   resultado: conta como foi cada pedido da fila
//   foto:      foto atual de um grupo ligado, para a Gestão ver no portal
// Função pública (verify_jwt = false).
import { cors, erro, json } from "../_shared/cors.ts";
import { admin } from "../_shared/supabase.ts";

type Grupo = { jid: string; nome: string; participantes?: number };
type Mensagem = {
  id: string; grupo: string; autor?: string | null; autor_numero?: string | null; de_mim?: boolean; tipo?: string; texto: string; enviada_em: string;
  historico?: boolean;
};
type Corpo = {
  acao?: string; grupos?: Grupo[]; mensagens?: Mensagem[]; versao?: string; estado?: string; qr?: string; numero?: string;
  id?: string; ok?: boolean; erro?: string; resultado?: Record<string, unknown>; mensagem_id?: string;
  jid?: string; ref?: string | null; imagem?: string | null;
};
const TIPOS = new Set(["texto", "imagem", "video", "audio", "documento", "figurinha", "outro"]);
const RAPIDO = 3_000;
const GUARDA = 120 * 86_400_000; // o portal guarda até 120 dias (a limpeza diária apaga o resto)
const DEVAGAR = 30_000;
const arquivoDaFoto = (jid: string) => `grupos/${jid.replace(/[^0-9a-z@.-]/gi, "_")}.jpg`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return erro("Use POST.", 405);
  const segredo = Deno.env.get("WHATSAPP_ROBO_SEGREDO");
  if (!segredo || req.headers.get("x-robo-segredo") !== segredo) return erro("Segredo inválido.", 401);
  try {
    const corpo = await req.json() as Corpo;
    const sb = admin();
    const agora = () => new Date().toISOString();
    const ligadosMapa = async () => {
      const { data } = await sb.from("whatsapp_grupos").select("jid, ativado_em, foto_ref").eq("ativo", true);
      return new Map((data ?? []).map((g) => [g.jid as string, g as { jid: string; ativado_em: string | null; foto_ref: string | null }]));
    };

    // Grava as mensagens dos grupos ligados: as de depois que o grupo foi ligado e, quando vêm do histórico que o celular
    // mandou (ao conectar ou a pedido da Gestão), também as anteriores, até 120 dias. A IA só lê o que vem depois de lido_ate.
    const gravarMensagens = async (lista: Mensagem[], ligados: Awaited<ReturnType<typeof ligadosMapa>>) => {
      const linhas = (lista ?? []).filter((m) => {
        const g = ligados.get(m?.grupo);
        if (!g || !m.id || !m.texto?.trim() || Number.isNaN(Date.parse(m.enviada_em))) return false;
        if (m.historico === true) return Date.parse(m.enviada_em) >= Date.now() - GUARDA;
        return !g.ativado_em || Date.parse(m.enviada_em) >= Date.parse(g.ativado_em) - 5 * 60_000;
      }).slice(0, 1000).map((m) => ({
        id: String(m.id).slice(0, 200), grupo_jid: m.grupo, autor: m.autor ? String(m.autor).slice(0, 120) : null,
        autor_numero: m.autor_numero ? String(m.autor_numero).replace(/\D/g, "").slice(0, 20) || null : null,
        de_mim: m.de_mim === true, tipo: TIPOS.has(m.tipo ?? "") ? m.tipo : "texto",
        texto: String(m.texto).slice(0, 20000), enviada_em: new Date(m.enviada_em).toISOString(),
      }));
      if (linhas.length) {
        const { error } = await sb.from("whatsapp_mensagens").upsert(linhas, { onConflict: "id", ignoreDuplicates: true });
        if (error) throw error;
      }
      return linhas.length;
    };

    if (corpo.acao === "sinal") {
      const grupos = (corpo.grupos ?? []).filter((g) => /@g\.us$/.test(g?.jid ?? "") && g.nome).slice(0, 2000)
        .map((g) => ({ jid: g.jid, nome: String(g.nome).slice(0, 200), participantes: Number.isFinite(g.participantes) ? g.participantes : null, visto_em: agora() }));
      if (grupos.length) {
        const { error } = await sb.from("whatsapp_grupos").upsert(grupos, { onConflict: "jid" });
        if (error) throw error;
      }
      // Só manda sinal quem está conectado: o código QR, se havia, já não vale
      await sb.from("whatsapp_robo").update({ ultimo_sinal: agora(), grupos_vistos: grupos.length, versao: corpo.versao ?? null, conexao: "conectado", qr: null, qr_em: null }).eq("id", 1);
      const ligados = await ligadosMapa();
      return json({ ok: true, ativos: [...ligados.keys()], fotos: Object.fromEntries([...ligados.values()].map((g) => [g.jid, g.foto_ref])) });
    }

    if (corpo.acao === "mensagens") {
      const ligados = await ligadosMapa();
      const gravadas = await gravarMensagens(corpo.mensagens ?? [], ligados);
      await sb.from("whatsapp_robo").update({ ultimo_sinal: agora() }).eq("id", 1);
      return json({ ok: true, gravadas, ativos: [...ligados.keys()] });
    }

    if (corpo.acao === "ciclo") {
      const ligados = await ligadosMapa();
      const gravadas = await gravarMensagens(corpo.mensagens ?? [], ligados);
      const { data: robo } = await sb.from("whatsapp_robo").update({ ultimo_sinal: agora() }).eq("id", 1).select("rapido_ate, conexao").maybeSingle();
      let envios: Record<string, unknown>[] = [];
      if (robo?.conexao === "conectado") {
        const { data, error } = await sb.rpc("whatsapp_pegar_envios", { p_limite: 5 });
        if (error) throw error;
        envios = await Promise.all(((data ?? []) as Record<string, any>[]).map(async (e) => {
          const caminho = e.dados?.foto_caminho as string | undefined;
          let foto_url: string | null = null;
          if (caminho) foto_url = (await sb.storage.from("whatsapp").createSignedUrl(caminho, 600)).data?.signedUrl ?? null;
          return { id: e.id, tipo: e.tipo, grupo: e.grupo_jid, texto: e.texto, nome: e.dados?.nome ?? null, descricao: e.dados?.descricao ?? null,
            participantes: Array.isArray(e.dados?.participantes) ? e.dados.participantes : [], foto_url,
            // historico: a mensagem mais antiga que o portal tem do grupo, ponto de partida para buscar as anteriores
            ancora: e.tipo === "historico" ? { id: e.dados?.id ?? null, de_mim: e.dados?.de_mim === true, ts: Number(e.dados?.ts) || null, quantas: Number(e.dados?.quantas) || 50 } : null };
        }));
      }
      const rapido = !!robo?.rapido_ate && Date.parse(robo.rapido_ate) > Date.now();
      return json({ ok: true, gravadas, ativos: [...ligados.keys()], envios, intervalo: rapido ? RAPIDO : DEVAGAR });
    }

    if (corpo.acao === "resultado") {
      if (!corpo.id) return erro("Falta o id do pedido.");
      const { error } = await sb.rpc("whatsapp_concluir_envio", {
        p_id: corpo.id, p_ok: corpo.ok === true, p_erro: corpo.erro ?? null, p_resultado: corpo.resultado ?? {}, p_mensagem_id: corpo.mensagem_id ?? null,
      });
      if (error) throw error;
      return json({ ok: true });
    }

    if (corpo.acao === "foto") {
      const jid = corpo.jid ?? "";
      const ligados = await ligadosMapa();
      if (!ligados.has(jid)) return erro("Grupo não está ligado no portal.");
      const ref = corpo.ref ? String(corpo.ref).slice(0, 300) : null;
      if (!corpo.imagem || !ref) {
        await sb.from("whatsapp_grupos").update({ foto_ref: null, foto_caminho: null, foto_em: agora() }).eq("jid", jid);
        return json({ ok: true, sem_foto: true });
      }
      if (corpo.imagem.length > 2_000_000) return erro("Foto grande demais.");
      const bytes = Uint8Array.from(atob(corpo.imagem), (c) => c.charCodeAt(0));
      const caminho = arquivoDaFoto(jid);
      const { error } = await sb.storage.from("whatsapp").upload(caminho, bytes, { contentType: "image/jpeg", upsert: true });
      if (error) throw error;
      await sb.from("whatsapp_grupos").update({ foto_ref: ref, foto_caminho: caminho, foto_em: agora() }).eq("jid", jid);
      return json({ ok: true });
    }

    if (corpo.acao === "conexao") {
      const estado = corpo.estado;
      if (estado !== "aguardando_qr" && estado !== "conectado" && estado !== "desconectado") return erro("Estado inválido.");
      const quando = agora();
      const qr = estado === "aguardando_qr" ? String(corpo.qr ?? "").slice(0, 2000) || null : null;
      const numero = estado === "conectado" && corpo.numero ? String(corpo.numero).replace(/\D/g, "").slice(0, 20) || null : null;
      const { error } = await sb.from("whatsapp_robo").update({
        conexao: estado, conexao_em: quando, ultimo_sinal: quando, versao: corpo.versao ?? null,
        qr, qr_em: qr ? quando : null, numero,
      }).eq("id", 1);
      if (error) throw error;
      return json({ ok: true, ativos: [...(await ligadosMapa()).keys()] });
    }
    return erro("Ação desconhecida.");
  } catch (e) {
    return erro(e instanceof Error ? e.message : String(e), 500);
  }
});
