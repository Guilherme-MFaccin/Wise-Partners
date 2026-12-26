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
//   foto_conta: (1.6) foto do perfil do WhatsApp de quem tem conta no portal e não escolheu outra foto
//   foto:      foto atual de um grupo ligado, para a Gestão ver no portal
//   (05/12/2026, robô 1.4) conversas particulares, mídia e participantes:
//   - mensagens de conversa particular registram a conversa (ligada ao contato da empresa, ou em triagem) antes de gravar
//   - sinal traz os participantes dos grupos ligados e devolve o filtro das conversas particulares (números dos contatos,
//     conversas tiradas do portal e a data da triagem); também apaga do balde os arquivos de mensagens apagadas
//   midia:     o robô avisa que tem o arquivo de uma mensagem; recebe um endereço para subir direto ao balde (ou "ignorar")
//   midia_ok:  o robô conta se subiu
// Função pública (verify_jwt = false).
import { cors, erro, json } from "../_shared/cors.ts";
import { admin } from "../_shared/supabase.ts";

type Membro = { id: string; numero?: string | null; admin?: boolean };
type Grupo = { jid: string; nome: string; participantes?: number; membros?: Membro[] };
type Midia = { mime?: string; nome?: string | null; tamanho?: number | null; duracao?: number | null };
type Mensagem = {
  id: string; grupo: string; autor?: string | null; autor_numero?: string | null; de_mim?: boolean; tipo?: string; texto: string; enviada_em: string;
  historico?: boolean; conversa_nome?: string | null; numero?: string | null; midia?: Midia | null;
};
type Corpo = {
  acao?: string; grupos?: Grupo[]; mensagens?: Mensagem[]; versao?: string; estado?: string; qr?: string; numero?: string;
  id?: string; ok?: boolean; erro?: string; resultado?: Record<string, unknown>; mensagem_id?: string;
  jid?: string; ref?: string | null; imagem?: string | null; midia?: Midia | null;
};
const TIPOS = new Set(["texto", "imagem", "video", "audio", "documento", "figurinha", "outro"]);
const RAPIDO = 3_000;
const GUARDA = 120 * 86_400_000; // o portal guarda até 120 dias (a limpeza diária apaga o resto)
const DEVAGAR = 30_000;
const MIDIA_MAX = 25 * 1024 * 1024; // arquivo maior fica só no celular
const limpo = (t: string) => t.replace(/[^0-9a-z@.-]/gi, "_");
const arquivoDaFoto = (jid: string) => `grupos/${limpo(jid)}.jpg`;
const EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "video/mp4": "mp4", "video/3gpp": "3gp",
  "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/aac": "aac", "audio/webm": "webm", "application/pdf": "pdf",
};
const extensao = (mime: string, nome?: string | null) => EXT[mime.split(";")[0].trim()] ?? (nome?.match(/\.([0-9a-z]{1,8})$/i)?.[1]?.toLowerCase() ?? "bin");
const particular = (jid: string) => /@(s\.whatsapp\.net|lid)$/.test(jid);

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
      const { data } = await sb.from("whatsapp_grupos").select("jid, tipo, ativado_em, foto_ref").eq("ativo", true);
      return new Map((data ?? []).map((g) => [g.jid as string, g as { jid: string; tipo: string; ativado_em: string | null; foto_ref: string | null }]));
    };
    // Contas de parceiros sem foto escolhida pela pessoa, com o número dela (1.6)
    const contasParaFoto = async () => ((await sb.rpc("contas_para_foto")).data ?? []) as { perfil_id: string; numero: string; ref: string | null; foto_caminho: string | null }[];
    const filtroPessoas = async () => (await sb.rpc("whatsapp_filtro_pessoas")).data ?? null;

    // Conversas particulares que aparecem nas mensagens: registra (ligada ao contato da empresa, ou em triagem) antes de gravar
    const registrarConversas = async (lista: Mensagem[]) => {
      const porJid = new Map<string, { jid: string; numero: string | null; nome: string | null; ultima: string }>();
      for (const m of lista ?? []) {
        if (!particular(m?.grupo ?? "") || Number.isNaN(Date.parse(m.enviada_em))) continue;
        const atual = porJid.get(m.grupo);
        const numero = m.numero ? String(m.numero).replace(/\D/g, "").slice(0, 20) || null : null;
        const nome = m.conversa_nome ? String(m.conversa_nome).slice(0, 120) : null;
        if (!atual) porJid.set(m.grupo, { jid: m.grupo, numero, nome, ultima: m.enviada_em });
        else {
          atual.numero ??= numero; atual.nome ??= nome;
          if (Date.parse(m.enviada_em) > Date.parse(atual.ultima)) atual.ultima = m.enviada_em;
        }
      }
      if (!porJid.size) return false;
      const { error } = await sb.rpc("whatsapp_registrar_conversas", { p_lista: [...porJid.values()].slice(0, 2000) });
      if (error) throw error;
      return true;
    };

    // Grava as mensagens dos grupos ligados: as de depois que o grupo foi ligado e, quando vêm do histórico que o celular
    // mandou (ao conectar ou a pedido da Gestão), também as anteriores, até 120 dias. A IA só lê o que vem depois de lido_ate.
    const gravarMensagens = async (lista: Mensagem[], ligados: Awaited<ReturnType<typeof ligadosMapa>>) => {
      const linhas = (lista ?? []).filter((m) => {
        const g = ligados.get(m?.grupo);
        if (!g || !m.id || !m.texto?.trim() || Number.isNaN(Date.parse(m.enviada_em))) return false;
        if (m.historico === true || g.tipo === "pessoa") return Date.parse(m.enviada_em) >= Date.now() - GUARDA;
        return !g.ativado_em || Date.parse(m.enviada_em) >= Date.parse(g.ativado_em) - 5 * 60_000;
      }).slice(0, 1000).map((m) => ({
        id: String(m.id).slice(0, 200), grupo_jid: m.grupo, autor: m.autor ? String(m.autor).slice(0, 120) : null,
        autor_numero: m.autor_numero ? String(m.autor_numero).replace(/\D/g, "").slice(0, 20) || null : null,
        de_mim: m.de_mim === true, tipo: TIPOS.has(m.tipo ?? "") ? m.tipo : "texto",
        texto: String(m.texto).slice(0, 20000), enviada_em: new Date(m.enviada_em).toISOString(),
        ...(m.midia ? {
          midia_mime: String(m.midia.mime ?? "application/octet-stream").slice(0, 120), midia_nome: m.midia.nome ? String(m.midia.nome).slice(0, 200) : null,
          midia_tamanho: Number.isFinite(m.midia.tamanho) ? m.midia.tamanho : null, midia_duracao: Number.isFinite(m.midia.duracao) ? m.midia.duracao : null,
          midia_estado: (m.midia.tamanho ?? 0) > MIDIA_MAX ? "grande" : "baixando",
        } : {}),
      }));
      if (linhas.length) {
        const { error } = await sb.from("whatsapp_mensagens").upsert(linhas, { onConflict: "id", ignoreDuplicates: true });
        if (error) throw error;
      }
      return linhas.length;
    };

    // Grava as mensagens, registrando antes as conversas particulares novas
    const receber = async (lista: Mensagem[]) => {
      await registrarConversas(lista);
      const ligados = await ligadosMapa();
      return { ligados, gravadas: await gravarMensagens(lista, ligados) };
    };

    // Arquivos de mensagens apagadas (limpeza dos 120 dias ou conversa tirada do portal): apaga do balde aos poucos
    const limparMidias = async () => {
      const { data } = await sb.from("whatsapp_midia_lixo").select("caminho").limit(200);
      const caminhos = (data ?? []).map((l) => l.caminho as string);
      if (!caminhos.length) return;
      const { error } = await sb.storage.from("whatsapp").remove(caminhos);
      if (!error) await sb.from("whatsapp_midia_lixo").delete().in("caminho", caminhos);
    };

    if (corpo.acao === "sinal") {
      const lista = (corpo.grupos ?? []).filter((g) => /@g\.us$/.test(g?.jid ?? "") && g.nome).slice(0, 2000);
      const grupos = lista.map((g) => ({ jid: g.jid, nome: String(g.nome).slice(0, 200), participantes: Number.isFinite(g.participantes) ? g.participantes : null, visto_em: agora() }));
      if (grupos.length) {
        const { error } = await sb.from("whatsapp_grupos").upsert(grupos, { onConflict: "jid" });
        if (error) throw error;
      }
      // Só manda sinal quem está conectado: o código QR, se havia, já não vale
      await sb.from("whatsapp_robo").update({ ultimo_sinal: agora(), grupos_vistos: grupos.length, versao: corpo.versao ?? null, conexao: "conectado", qr: null, qr_em: null }).eq("id", 1);
      const ligados = await ligadosMapa();
      // Quem está em cada grupo ligado (os outros grupos não interessam ao portal)
      for (const g of lista) {
        if (!ligados.has(g.jid) || !Array.isArray(g.membros)) continue;
        const { error } = await sb.rpc("whatsapp_sincronizar_participantes", { p_jid: g.jid, p_lista: g.membros.slice(0, 2000) });
        if (error) throw error;
      }
      await limparMidias().catch(() => undefined);
      return json({ ok: true, ativos: [...ligados.keys()], fotos: Object.fromEntries([...ligados.values()].filter((g) => g.tipo === "grupo").map((g) => [g.jid, g.foto_ref])),
        pessoas: await filtroPessoas(), contas: (await contasParaFoto()).map((c) => ({ numero: c.numero, ref: c.ref })) });
    }

    if (corpo.acao === "mensagens") {
      const { ligados, gravadas } = await receber(corpo.mensagens ?? []);
      await sb.from("whatsapp_robo").update({ ultimo_sinal: agora() }).eq("id", 1);
      return json({ ok: true, gravadas, ativos: [...ligados.keys()] });
    }

    if (corpo.acao === "ciclo") {
      const { ligados, gravadas } = await receber(corpo.mensagens ?? []);
      const { data: robo } = await sb.from("whatsapp_robo").update({ ultimo_sinal: agora() }).eq("id", 1).select("rapido_ate, conexao").maybeSingle();
      let envios: Record<string, unknown>[] = [];
      if (robo?.conexao === "conectado") {
        const { data, error } = await sb.rpc("whatsapp_pegar_envios", { p_limite: 5 });
        if (error) throw error;
        const assinar = async (caminho?: string) => caminho ? (await sb.storage.from("whatsapp").createSignedUrl(caminho, 600)).data?.signedUrl ?? null : null;
        envios = await Promise.all(((data ?? []) as Record<string, any>[]).map(async (e) => {
          const m = e.dados?.midia as Record<string, any> | undefined;
          return { id: e.id, tipo: e.tipo, grupo: e.grupo_jid, texto: e.texto, nome: e.dados?.nome ?? null, descricao: e.dados?.descricao ?? null,
            participantes: Array.isArray(e.dados?.participantes) ? e.dados.participantes : [], foto_url: await assinar(e.dados?.foto_caminho),
            // mensagem com arquivo: o robô baixa por este endereço e manda como imagem, vídeo, áudio ou documento
            midia: m ? { url: await assinar(m.caminho), tipo: m.tipo, mime: m.mime, nome: m.nome, duracao: m.duracao ?? null } : null,
            // historico: a mensagem mais antiga que o portal tem do grupo, ponto de partida para buscar as anteriores
            ancora: e.tipo === "historico" ? { id: e.dados?.id ?? null, de_mim: e.dados?.de_mim === true, ts: Number(e.dados?.ts) || null, quantas: Number(e.dados?.quantas) || 50 } : null };
        }));
      }
      const rapido = !!robo?.rapido_ate && Date.parse(robo.rapido_ate) > Date.now();
      return json({ ok: true, gravadas, ativos: [...ligados.keys()], envios, intervalo: rapido ? RAPIDO : DEVAGAR });
    }

    // O robô tem o arquivo de uma mensagem: devolve um endereço para subir direto ao balde, ou "ignorar" (mensagem não
    // guardada, arquivo já guardado, ou grande demais)
    if (corpo.acao === "midia") {
      if (!corpo.id) return erro("Falta o id da mensagem.");
      const { data: m } = await sb.from("whatsapp_mensagens").select("id, grupo_jid, midia_estado, midia_mime, midia_nome").eq("id", corpo.id).maybeSingle();
      if (!m || m.midia_estado === "ok") return json({ ok: true, ignorar: true });
      const tamanho = Number(corpo.midia?.tamanho) || 0;
      const mime = String(corpo.midia?.mime ?? m.midia_mime ?? "application/octet-stream").slice(0, 120);
      const nome = corpo.midia?.nome ? String(corpo.midia.nome).slice(0, 200) : m.midia_nome;
      if (tamanho > MIDIA_MAX) {
        await sb.from("whatsapp_mensagens").update({ midia_estado: "grande", midia_tamanho: tamanho, midia_mime: mime }).eq("id", m.id);
        return json({ ok: true, ignorar: true });
      }
      const chave = String(m.id).split(":").pop() ?? crypto.randomUUID();
      const caminho = `midia/${limpo(m.grupo_jid)}/${limpo(chave)}.${extensao(mime, nome)}`;
      const { data: up, error } = await sb.storage.from("whatsapp").createSignedUploadUrl(caminho, { upsert: true });
      if (error || !up) throw error ?? new Error("sem endereço de envio");
      await sb.from("whatsapp_mensagens").update({
        midia_caminho: caminho, midia_mime: mime, midia_nome: nome, midia_estado: "baixando",
        ...(tamanho ? { midia_tamanho: tamanho } : {}), ...(Number.isFinite(corpo.midia?.duracao) ? { midia_duracao: corpo.midia!.duracao } : {}),
      }).eq("id", m.id);
      return json({ ok: true, url: up.signedUrl, caminho });
    }

    if (corpo.acao === "midia_ok") {
      if (!corpo.id) return erro("Falta o id da mensagem.");
      await sb.from("whatsapp_mensagens").update({ midia_estado: corpo.ok === true ? "ok" : "falhou" }).eq("id", corpo.id).neq("midia_estado", "ok");
      return json({ ok: true });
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
      if (ligados.get(jid)?.tipo !== "grupo") return erro("Grupo não está ligado no portal.");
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

    if (corpo.acao === "foto_conta") {
      const numero = String(corpo.numero ?? "").replace(/\D/g, "");
      const ref = corpo.ref ? String(corpo.ref).slice(0, 300) : null;
      // Só entra foto de quem o portal pediu: o número precisa ser de uma conta ainda sem foto própria
      const contas = (await contasParaFoto()).filter((c) => c.numero === numero);
      if (!contas.length || !ref || !corpo.imagem) return erro("Esta conta não precisa de foto.");
      if (corpo.imagem.length > 2_000_000) return erro("Foto grande demais.");
      const bytes = Uint8Array.from(atob(corpo.imagem), (c) => c.charCodeAt(0));
      if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return erro("A foto precisa ser JPEG.");
      for (const c of contas) {
        const caminho = `perfis/${c.perfil_id}/whatsapp-${Date.now()}.jpg`;
        const { error } = await sb.storage.from("logos").upload(caminho, bytes, { contentType: "image/jpeg" });
        if (error) throw error;
        const { error: e2 } = await sb.from("perfis").update({ foto_caminho: caminho, foto_whatsapp_ref: ref }).eq("id", c.perfil_id);
        if (e2) throw e2;
        if (c.foto_caminho?.startsWith(`perfis/${c.perfil_id}/whatsapp-`)) await sb.storage.from("logos").remove([c.foto_caminho]);
      }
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
      return json({ ok: true, ativos: [...(await ligadosMapa()).keys()], pessoas: await filtroPessoas() });
    }
    return erro("Ação desconhecida.");
  } catch (e) {
    return erro(e instanceof Error ? e.message : String(e), 500);
  }
});
