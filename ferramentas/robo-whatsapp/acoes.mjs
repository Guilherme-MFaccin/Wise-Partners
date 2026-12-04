// O que o robô faz no WhatsApp a pedido do portal (Mensagens, 04/12/2026). Cada pedido vem da fila do portal, que já
// conferiu quem pediu e os limites. Separado do index.mjs para poder ser testado sem um WhatsApp conectado.
//   mensagem:    envia o texto no grupo
//   criar_grupo: cria o grupo só com o número da Wise (e, se pedido, pessoas do time da Wise), põe a descrição e a foto
//                e devolve o link de convite; as empresas entram pelo link, ninguém é adicionado sem querer
//   convite:     busca o link de convite de um grupo (o número da Wise precisa ser administrador)
//   foto_grupo:  troca a foto do grupo pela que o portal gerou
//   historico:   (1.3) pede ao celular as mensagens anteriores à mais antiga que o portal tem do grupo; elas chegam depois,
//                pelo evento de histórico do WhatsApp
//   reconectar:  (1.3) só confirma; o index.mjs desconecta o aparelho depois de contar o resultado ao portal

export const linkConvite = (codigo) => (codigo ? `https://chat.whatsapp.com/${codigo}` : null);
export const jidDoNumero = (n) => `${String(n).replace(/\D/g, "")}@s.whatsapp.net`;

// Tipo e texto de uma mensagem do WhatsApp; null para o que não é conversa (reação, aviso do sistema, enquete apagada...)
export function lerConteudo(m) {
  const c = m?.message || {};
  const msg = c.ephemeralMessage?.message || c.viewOnceMessage?.message || c.viewOnceMessageV2?.message || c.documentWithCaptionMessage?.message || c;
  const texto = msg.conversation || msg.extendedTextMessage?.text;
  if (texto) return { tipo: "texto", texto };
  if (msg.imageMessage) return { tipo: "imagem", texto: msg.imageMessage.caption ? `[imagem] ${msg.imageMessage.caption}` : "[imagem]" };
  if (msg.videoMessage) return { tipo: "video", texto: msg.videoMessage.caption ? `[vídeo] ${msg.videoMessage.caption}` : "[vídeo]" };
  if (msg.audioMessage) return { tipo: "audio", texto: "[áudio]" };
  if (msg.documentMessage) {
    const nome = msg.documentMessage.fileName || msg.documentMessage.title || "arquivo";
    return { tipo: "documento", texto: msg.documentMessage.caption ? `[documento] ${nome}: ${msg.documentMessage.caption}` : `[documento] ${nome}` };
  }
  if (msg.stickerMessage) return { tipo: "figurinha", texto: "[figurinha]" };
  if (msg.contactMessage) return { tipo: "outro", texto: `[contato] ${msg.contactMessage.displayName || ""}`.trim() };
  if (msg.locationMessage) return { tipo: "outro", texto: "[localização]" };
  if (msg.pollCreationMessage || msg.pollCreationMessageV3) return { tipo: "outro", texto: `[enquete] ${(msg.pollCreationMessage || msg.pollCreationMessageV3).name || ""}`.trim() };
  return null;
}

const segundos = (t) => (typeof t === "number" ? t : typeof t?.toNumber === "function" ? t.toNumber() : Number(t));

// Mensagem do WhatsApp no formato que o portal guarda. `historico`: veio do histórico que o celular mandou (pode ser anterior
// a quando o grupo foi ligado no portal)
export function paraPortal(m, { historico = false } = {}) {
  const jid = m?.key?.remoteJid || "";
  if (!jid.endsWith("@g.us") || !m.message) return null;
  const conteudo = lerConteudo(m);
  if (!conteudo || !conteudo.texto.trim()) return null;
  const participante = m.key.participant || m.participant || ""; // no histórico, o autor às vezes vem fora da chave
  const numero = participante.endsWith("@s.whatsapp.net") ? participante.split("@")[0].split(":")[0] : null;
  const ts = segundos(m.messageTimestamp);
  return {
    id: `${jid}:${m.key.id}`,
    grupo: jid,
    autor: m.key.fromMe ? "Eu" : m.pushName || numero || null,
    autor_numero: m.key.fromMe ? null : numero,
    de_mim: !!m.key.fromMe,
    tipo: conteudo.tipo,
    texto: conteudo.texto.trim(),
    enviada_em: new Date((Number.isFinite(ts) && ts > 0 ? ts : Date.now() / 1000) * 1000).toISOString(),
    ...(historico ? { historico: true } : {}),
  };
}

async function baixar(url, fetchFn) {
  const r = await fetchFn(url);
  if (!r.ok) throw new Error(`não consegui baixar a foto (${r.status})`);
  return Buffer.from(await r.arrayBuffer());
}

// Executa um pedido e devolve { ok, erro?, resultado?, mensagem_id? }. Nunca lança erro.
export async function executar(sock, envio, { fetchFn = fetch } = {}) {
  try {
    if (envio.tipo === "mensagem") {
      if (!envio.grupo || !envio.texto) throw new Error("pedido sem grupo ou sem texto");
      const r = await sock.sendMessage(envio.grupo, { text: envio.texto });
      return { ok: true, mensagem_id: r?.key?.id ? `${envio.grupo}:${r.key.id}` : null, resultado: {} };
    }
    if (envio.tipo === "criar_grupo") {
      const participantes = (envio.participantes || []).map(jidDoNumero);
      let g;
      try {
        g = await sock.groupCreate(envio.nome, participantes);
      } catch (e) {
        if (!participantes.length) throw new Error(`o WhatsApp não criou o grupo só com o número da Wise (${e.message}). Tente de novo com alguém do time da Wise para entrar direto.`);
        throw e;
      }
      const avisos = [];
      if (envio.descricao) await sock.groupUpdateDescription(g.id, envio.descricao).catch((e) => avisos.push(`descrição: ${e.message}`));
      if (envio.foto_url) {
        await baixar(envio.foto_url, fetchFn).then((b) => sock.updateProfilePicture(g.id, b)).catch((e) => avisos.push(`foto: ${e.message}`));
      }
      const codigo = await sock.groupInviteCode(g.id).catch((e) => { avisos.push(`convite: ${e.message}`); return null; });
      return { ok: true, resultado: { jid: g.id, nome: g.subject || envio.nome, convite: linkConvite(codigo), avisos } };
    }
    if (envio.tipo === "convite") {
      const codigo = await sock.groupInviteCode(envio.grupo).catch((e) => {
        throw new Error(`não consegui o link (${e.message}). O número da Wise precisa ser administrador do grupo.`);
      });
      if (!codigo) throw new Error("o WhatsApp não devolveu o link. O número da Wise precisa ser administrador do grupo.");
      return { ok: true, resultado: { convite: linkConvite(codigo) } };
    }
    if (envio.tipo === "foto_grupo") {
      if (!envio.foto_url) throw new Error("pedido sem a foto");
      await sock.updateProfilePicture(envio.grupo, await baixar(envio.foto_url, fetchFn));
      return { ok: true, resultado: {} };
    }
    if (envio.tipo === "historico") {
      const a = envio.ancora;
      if (!envio.grupo || !a?.id || !a?.ts) throw new Error("pedido sem a mensagem de partida");
      if (typeof sock.fetchMessageHistory !== "function") throw new Error("esta versão do robô não busca histórico");
      await sock.fetchMessageHistory(Math.min(Math.max(a.quantas || 50, 1), 50), { remoteJid: envio.grupo, id: a.id, fromMe: !!a.de_mim }, a.ts);
      return { ok: true, resultado: { pedido: true } };
    }
    if (envio.tipo === "reconectar") return { ok: true, resultado: {} };
    throw new Error(`pedido desconhecido: ${envio.tipo}`);
  } catch (e) {
    return { ok: false, erro: e?.message || String(e) };
  }
}
