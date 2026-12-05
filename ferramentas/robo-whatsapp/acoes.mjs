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
//   procurar:    (1.5) procura no celular, pelo nome salvo ou pelo número, conversas particulares que o portal ainda não tem;
//                devolve só nome, número, data da última mensagem e quantas mensagens o robô guarda (nada do conteúdo)
// 1.4: conversas particulares (só as que o portal quer: contato de empresa, ou com atividade desde a data da triagem, e
//      nunca as tiradas do portal), dados do arquivo de cada mídia e envio de imagem, vídeo, áudio e documento.

export const linkConvite = (codigo) => (codigo ? `https://chat.whatsapp.com/${codigo}` : null);
export const jidDoNumero = (n) => `${String(n).replace(/\D/g, "")}@s.whatsapp.net`;
export const ehGrupo = (jid) => typeof jid === "string" && jid.endsWith("@g.us");
export const ehParticular = (jid) => typeof jid === "string" && /@(s\.whatsapp\.net|lid)$/.test(jid);
const numeroDoJid = (jid) => (typeof jid === "string" && jid.endsWith("@s.whatsapp.net") ? jid.split("@")[0].split(":")[0] : null);

// O mesmo número comparável do portal: só dígitos, 55 quando falta o país, sem o nono dígito do celular brasileiro
export function numeroChave(n) {
  let d = String(n ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  if (d.length < 10) return null;
  if (d.startsWith("55") && d.length === 13 && d[4] === "9") d = d.slice(0, 4) + d.slice(5);
  return d;
}

// Conversa particular: passa se já está no portal, se é de um contato de empresa ou se teve conversa desde a data da
// triagem; nunca se foi tirada do portal. Sem o filtro do portal ainda, espera (null).
export function passaPessoa(p, { ativos, pessoas, ultimas }) {
  if (!pessoas) return null;
  if (pessoas.ignorados.has(p.grupo)) return false;
  if (ativos.has(p.grupo)) return true;
  if (p.numero && pessoas.numeros.has(numeroChave(p.numero))) return true;
  return (ultimas.get(p.grupo) ?? 0) >= pessoas.desde;
}

// Sem acento e em minúsculas, para comparar nomes
const normal = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

// Procura conversas particulares pelo nome salvo no celular, pelo nome com que a pessoa aparece ou pelo número. `retidas`:
// conversas que o robô guarda no computador sem mandar ao portal (jid: { nome, numero, itens }). Só sai o que bate com o termo.
export function procurarConversas(termo, { nomes = new Map(), retidas = new Map(), ultimas = new Map(), lids = new Map(), limite = 30 } = {}) {
  const t = normal(termo);
  const digitos = String(termo ?? "").replace(/\D/g, "");
  if (t.length < 3 && digitos.length < 4) return [];
  const chave = digitos.length >= 8 ? numeroChave(digitos) : null;
  const resolver = (jid) => (jid.endsWith("@lid") && lids.get(jid)?.endsWith("@s.whatsapp.net") ? lids.get(jid).replace(/:\d+@/, "@") : jid);
  const achadas = new Map();
  const candidatos = new Set([...nomes.keys(), ...retidas.keys(), ...ultimas.keys()]);
  for (const bruto of candidatos) {
    if (!ehParticular(bruto)) continue;
    const jid = resolver(bruto);
    const r = retidas.get(jid) || retidas.get(bruto);
    const nome = nomes.get(jid) || nomes.get(bruto) || r?.nome || null;
    const numero = numeroDoJid(jid) || r?.numero || null;
    const bateNome = t.length >= 3 && nome && normal(nome).includes(t);
    const bateNumero = digitos.length >= 4 && numero && (numero.includes(digitos) || (chave && numeroChave(numero) === chave));
    if (!bateNome && !bateNumero) continue;
    const atual = achadas.get(jid);
    const ultima = Math.max(ultimas.get(jid) ?? 0, ultimas.get(bruto) ?? 0) || null;
    const mensagens = (retidas.get(jid)?.itens.length ?? 0) + (bruto !== jid ? retidas.get(bruto)?.itens.length ?? 0 : 0);
    if (!atual) achadas.set(jid, { jid, nome, numero, ultima, mensagens });
    else { atual.nome ??= nome; atual.numero ??= numero; atual.ultima = Math.max(atual.ultima ?? 0, ultima ?? 0) || null; atual.mensagens = Math.max(atual.mensagens, mensagens); }
  }
  return [...achadas.values()]
    .sort((a, b) => (b.ultima ?? 0) - (a.ultima ?? 0) || b.mensagens - a.mensagens)
    .slice(0, limite)
    .map((a) => ({ ...a, ultima: a.ultima ? new Date(a.ultima).toISOString() : null }));
}

const numeroLong = (v) => (v == null ? null : typeof v === "number" ? v : typeof v?.toNumber === "function" ? v.toNumber() : Number(v) || null);
const dadosArquivo = (x, nome = null) => ({ mime: x.mimetype || "application/octet-stream", nome, tamanho: numeroLong(x.fileLength), duracao: x.seconds ?? null });

// Tipo e texto de uma mensagem do WhatsApp; null para o que não é conversa (reação, aviso do sistema, enquete apagada...)
export function lerConteudo(m) {
  const c = m?.message || {};
  const msg = c.ephemeralMessage?.message || c.viewOnceMessage?.message || c.viewOnceMessageV2?.message || c.documentWithCaptionMessage?.message || c;
  const texto = msg.conversation || msg.extendedTextMessage?.text;
  if (texto) return { tipo: "texto", texto };
  if (msg.imageMessage) return { tipo: "imagem", texto: msg.imageMessage.caption ? `[imagem] ${msg.imageMessage.caption}` : "[imagem]", midia: dadosArquivo(msg.imageMessage) };
  if (msg.videoMessage) return { tipo: "video", texto: msg.videoMessage.caption ? `[vídeo] ${msg.videoMessage.caption}` : "[vídeo]", midia: dadosArquivo(msg.videoMessage) };
  if (msg.audioMessage) return { tipo: "audio", texto: "[áudio]", midia: dadosArquivo(msg.audioMessage) };
  if (msg.documentMessage) {
    const nome = msg.documentMessage.fileName || msg.documentMessage.title || "arquivo";
    return { tipo: "documento", texto: msg.documentMessage.caption ? `[documento] ${nome}: ${msg.documentMessage.caption}` : `[documento] ${nome}`,
      midia: dadosArquivo(msg.documentMessage, nome) };
  }
  if (msg.stickerMessage) return { tipo: "figurinha", texto: "[figurinha]", midia: dadosArquivo(msg.stickerMessage) };
  if (msg.contactMessage) return { tipo: "outro", texto: `[contato] ${msg.contactMessage.displayName || ""}`.trim() };
  if (msg.locationMessage) return { tipo: "outro", texto: "[localização]" };
  if (msg.pollCreationMessage || msg.pollCreationMessageV3) return { tipo: "outro", texto: `[enquete] ${(msg.pollCreationMessage || msg.pollCreationMessageV3).name || ""}`.trim() };
  return null;
}

const segundos = (t) => (typeof t === "number" ? t : typeof t?.toNumber === "function" ? t.toNumber() : Number(t));

// Conversa da mensagem: o grupo, ou o número da pessoa (o WhatsApp às vezes usa um código @lid no lugar do número; o
// robô troca pelo número quando sabe qual é)
export function jidDaConversa(m, lids = new Map()) {
  const jid = m?.key?.remoteJid || "";
  if (!jid.endsWith("@lid")) return jid;
  const pn = m.key.senderPn || lids.get(jid);
  return pn && pn.endsWith("@s.whatsapp.net") ? pn.replace(/:\d+@/, "@") : jid;
}

// Mensagem do WhatsApp no formato que o portal guarda. `historico`: veio do histórico que o celular mandou (pode ser anterior
// a quando a conversa foi ligada no portal). `nomes`: nome salvo no celular de cada contato.
export function paraPortal(m, { historico = false, lids = new Map(), nomes = new Map() } = {}) {
  const jid = jidDaConversa(m, lids);
  if (!(ehGrupo(jid) || ehParticular(jid)) || !m.message) return null;
  const conteudo = lerConteudo(m);
  if (!conteudo || !conteudo.texto.trim()) return null;
  const grupo = ehGrupo(jid);
  const participante = grupo ? m.key.participantPn || m.key.participant || m.participant || "" : jid; // no histórico, o autor às vezes vem fora da chave
  const numero = numeroDoJid(participante.endsWith("@lid") ? lids.get(participante) : participante);
  const ts = segundos(m.messageTimestamp);
  return {
    id: `${jid}:${m.key.id}`,
    grupo: jid,
    autor: m.key.fromMe ? "Eu" : m.pushName || nomes.get(participante) || numero || null,
    autor_numero: m.key.fromMe ? null : numero,
    de_mim: !!m.key.fromMe,
    tipo: conteudo.tipo,
    texto: conteudo.texto.trim(),
    enviada_em: new Date((Number.isFinite(ts) && ts > 0 ? ts : Date.now() / 1000) * 1000).toISOString(),
    ...(grupo ? {} : { numero: numeroDoJid(jid), conversa_nome: nomes.get(jid) || (m.key.fromMe ? null : m.pushName) || null }),
    ...(conteudo.midia ? { midia: conteudo.midia } : {}),
    ...(historico ? { historico: true } : {}),
  };
}

async function baixar(url, fetchFn) {
  const r = await fetchFn(url);
  if (!r.ok) throw new Error(`não consegui baixar o arquivo do portal (${r.status})`);
  return Buffer.from(await r.arrayBuffer());
}

// Executa um pedido e devolve { ok, erro?, resultado?, mensagem_id? }. Nunca lança erro.
// Arquivo enviado pelo portal no formato do WhatsApp. Áudio vira mensagem de voz (ogg com opus); se a conversão não estiver
// disponível no computador, vai como arquivo de áudio comum.
async function conteudoDaMidia(envio, fetchFn, converterAudio) {
  const m = envio.midia;
  if (!m.url) throw new Error("o arquivo não está mais no portal");
  const arquivo = await baixar(m.url, fetchFn);
  const legenda = envio.texto || undefined;
  if (m.tipo === "imagem") return { image: arquivo, caption: legenda, mimetype: m.mime };
  if (m.tipo === "video") return { video: arquivo, caption: legenda, mimetype: m.mime };
  if (m.tipo === "audio") {
    if (/ogg/.test(m.mime || "")) return { audio: arquivo, mimetype: "audio/ogg; codecs=opus", ptt: true };
    const ogg = converterAudio ? await converterAudio(arquivo).catch(() => null) : null;
    return ogg ? { audio: ogg, mimetype: "audio/ogg; codecs=opus", ptt: true } : { audio: arquivo, mimetype: m.mime || "audio/mp4", ptt: false };
  }
  return { document: arquivo, mimetype: m.mime || "application/octet-stream", fileName: m.nome || "arquivo", caption: legenda };
}

export async function executar(sock, envio, { fetchFn = fetch, converterAudio = null, procurar = null } = {}) {
  try {
    if (envio.tipo === "procurar") {
      if (!procurar) throw new Error("esta versão do robô não procura conversas");
      return { ok: true, resultado: { termo: envio.texto, encontradas: procurar(envio.texto || "") } };
    }
    if (envio.tipo === "mensagem") {
      if (!envio.grupo || (!envio.texto && !envio.midia)) throw new Error("pedido sem conversa ou sem conteúdo");
      const conteudo = envio.midia ? await conteudoDaMidia(envio, fetchFn, converterAudio) : { text: envio.texto };
      const r = await sock.sendMessage(envio.grupo, conteudo);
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
