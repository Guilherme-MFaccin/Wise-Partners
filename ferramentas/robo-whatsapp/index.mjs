// Robô do WhatsApp do Portal Wise Partners (04/12/2026).
// Roda no computador da Wise, conectado ao WhatsApp como "aparelho conectado". Fala apenas com a função whatsapp-robo do
// portal, usando o segredo do config.json. Conversas particulares são ignoradas aqui mesmo; de grupo, só passam os que a
// Gestão ligou no portal.
// 1.1.0: o código QR para conectar aparece no portal (Tarefas, Conversas).
// 1.1.1: pergunta a versão atual do WhatsApp Web antes de conectar (sem isso, o WhatsApp recusava com erro 405).
// 1.2.0: Mensagens no portal. O robô passa a ENVIAR, mas só o que a Gestão pede no portal: mensagem num grupo ligado, criar
//        grupo (com link de convite, sem adicionar empresas), buscar convite e trocar a foto do grupo. Manda a foto dos grupos
//        ligados, guarda também as mensagens que chegaram com o computador desligado e as enviadas por ele, e fala com o
//        portal a cada 3 segundos enquanto alguém está com Mensagens aberta (30 segundos fora disso).
// 1.3.0: mensagens anteriores. Aceita o histórico que o celular manda (ao conectar, as conversas recentes; a pedido da Gestão,
//        as 50 anteriores de um grupo) e manda ao portal só o dos grupos ligados. Reconecta a pedido, para trazer o histórico.
// 1.4.0: conversas particulares com os contatos das empresas e com quem conversou com a Wise desde a data da triagem (as
//        outras nem saem do computador, e as que a Gestão tirou do portal nunca mais saem); imagens, vídeos, áudios,
//        documentos e figurinhas guardados no portal; envio de arquivos e de áudio; quem está em cada grupo ligado.
// 1.5.0: conversas que ainda não estão no portal ficam guardadas só neste computador (arquivo estado.json, até 120 dias). Quando a
//        Gestão liga uma delas a uma empresa, o robô manda as mensagens guardadas e ela vira contexto da empresa. A Gestão também
//        procura no celular, pelo nome ou pelo número, uma conversa que o portal ainda não tem (sai só o resultado da busca).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pino from "pino";
import qrcode from "qrcode-terminal";
import makeWASocket, { Browsers, DisconnectReason, downloadMediaMessage, fetchLatestBaileysVersion, useMultiFileAuthState } from "baileys";
import { ehGrupo, ehParticular, executar, jidDoNumero, paraPortal, passaPessoa, procurarConversas } from "./acoes.mjs";

const VERSAO = "1.6.0";
const pasta = path.dirname(fileURLToPath(import.meta.url));
const arquivoConfig = path.join(pasta, "config.json");
if (!fs.existsSync(arquivoConfig)) {
  console.error("Falta o arquivo config.json. Copie config.exemplo.json para config.json e cole o segredo do robô.");
  process.exit(1);
}
const config = JSON.parse(fs.readFileSync(arquivoConfig, "utf8"));
if (!config.portal || !config.segredo || /COLE AQUI/.test(config.segredo)) {
  console.error("O config.json está sem o endereço do portal ou sem o segredo do robô.");
  process.exit(1);
}

const hora = () => new Date().toLocaleTimeString("pt-BR");
const log = (...a) => console.log(`[${hora()}]`, ...a);
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
let ativos = new Set();
let fila = [];
let antigas = []; // mensagens do histórico, filtradas pelas conversas ligadas na hora de mandar
let ativosCarregados = false;
let pessoas = null; // filtro das conversas particulares, vindo do portal: { desde, numeros, ignorados }
const ultimas = new Map(); // conversa particular: quando foi a última mensagem (decide a triagem)
const lids = new Map(); // código @lid do WhatsApp: número da pessoa
const nomes = new Map(); // nome salvo no celular de cada contato
const brutas = new Map(); // mensagem original de quem tem arquivo, até o portal guardar a mensagem
let midias = []; // arquivos para mandar ao portal, um por vez
// 1.5: mensagens das conversas que não vão ao portal (ainda). Ficam só neste computador; vão quando a conversa é ligada.
const retidas = new Map(); // jid: { nome, numero, itens: [{ p, m }] } (m, a mensagem original, só em memória e só de quem tem arquivo)
let totalRetidas = 0;
const LIMITE_RETIDAS = 50_000;
const GUARDA_MS = 120 * 86_400_000;
const arquivoEstado = path.join(pasta, "estado.json");
let sock = null;
let aberto = false;
let intervalo = 30_000;

async function chamar(corpo) {
  const r = await fetch(`${config.portal}/whatsapp-robo`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-robo-segredo": config.segredo },
    body: JSON.stringify(corpo),
  });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(dados.erro || `o portal respondeu ${r.status}`);
  if (Array.isArray(dados.ativos)) { ativos = new Set(dados.ativos); ativosCarregados = true; }
  if (dados.pessoas) {
    pessoas = { desde: Date.parse(dados.pessoas.desde), numeros: new Set(dados.pessoas.numeros || []), ignorados: new Set(dados.pessoas.ignorados || []) };
  }
  if (Array.isArray(dados.ativos) || dados.pessoas) liberar();
  return dados;
}

// Guarda neste computador a mensagem de uma conversa que (ainda) não vai ao portal
function reter(p, m) {
  if (Date.parse(p.enviada_em) < Date.now() - GUARDA_MS) return;
  if (pessoas?.ignorados.has(p.grupo)) return; // conversa que a Gestão tirou do portal: nem guarda
  let r = retidas.get(p.grupo);
  if (!r) { r = { nome: null, numero: null, itens: [] }; retidas.set(p.grupo, r); }
  if (r.itens.some((i) => i.p.id === p.id)) return;
  r.nome = p.conversa_nome || r.nome;
  r.numero = p.numero || r.numero;
  r.itens.push({ p, m: p.midia ? m : undefined });
  totalRetidas++;
  // Passou do limite: sai a mais antiga da conversa guardada há mais tempo
  while (totalRetidas > LIMITE_RETIDAS) {
    const [jid, velha] = retidas.entries().next().value;
    velha.itens.shift();
    totalRetidas--;
    if (!velha.itens.length) retidas.delete(jid);
  }
}

// Conversa ligada no portal (ou número que virou contato de empresa): manda o que estava guardado, como histórico
function liberar() {
  let n = 0;
  for (const [jid, r] of retidas) {
    if (pessoas?.ignorados.has(jid)) { totalRetidas -= r.itens.length; retidas.delete(jid); continue; }
    if (vaiAoPortal({ grupo: jid, numero: r.numero }) !== true) continue;
    for (const { p, m } of r.itens) {
      // Sem a mensagem original (o robô foi reiniciado), o arquivo não tem como subir: vai só o texto
      const item = m || !p.midia ? { ...p, historico: true } : (({ midia, ...resto }) => ({ ...resto, historico: true }))(p);
      anotar(item, m);
      antigas.push(item);
      n++;
    }
    totalRetidas -= r.itens.length;
    retidas.delete(jid);
  }
  if (n) log(`Conversa ligada no portal: ${n} mensagens guardadas neste computador vão agora.`);
}

// O que o robô sabe fica guardado neste computador, para não perder ao reiniciar: nomes do celular, números por trás dos
// códigos @lid, data da última mensagem de cada conversa e as mensagens das conversas que não estão no portal
function salvarEstado() {
  try {
    const dados = {
      versao: VERSAO, salvo_em: new Date().toISOString(),
      nomes: [...nomes], lids: [...lids], ultimas: [...ultimas],
      retidas: [...retidas].map(([jid, r]) => [jid, { nome: r.nome, numero: r.numero, itens: r.itens.map((i) => i.p) }]),
    };
    fs.writeFileSync(`${arquivoEstado}.novo`, JSON.stringify(dados));
    fs.renameSync(`${arquivoEstado}.novo`, arquivoEstado);
  } catch (e) {
    log("Não consegui guardar o estado do robô neste computador:", e.message);
  }
}
function carregarEstado() {
  if (!fs.existsSync(arquivoEstado)) return;
  try {
    const d = JSON.parse(fs.readFileSync(arquivoEstado, "utf8"));
    for (const [k, v] of d.nomes || []) nomes.set(k, v);
    for (const [k, v] of d.lids || []) lids.set(k, v);
    for (const [k, v] of d.ultimas || []) ultimas.set(k, v);
    for (const [jid, r] of d.retidas || []) for (const p of r.itens || []) reter({ ...p, conversa_nome: p.conversa_nome || r.nome, numero: p.numero || r.numero }, undefined);
    log(`Estado guardado carregado: ${totalRetidas} mensagens de ${retidas.size} conversas que não estão no portal.`);
  } catch (e) {
    log("O arquivo estado.json não pôde ser lido; o robô segue sem ele:", e.message);
  }
}

// Conversa particular vista: quando foi a última mensagem (decide a triagem)
function marcarUltima(p) {
  if (!ehParticular(p.grupo)) return;
  const t = Date.parse(p.enviada_em);
  if (t > (ultimas.get(p.grupo) ?? 0)) ultimas.set(p.grupo, t);
}
// Mensagem que vai ao portal: guarda a original de quem tem arquivo, para baixar depois
function anotar(p, m) {
  if (p.midia && m) {
    brutas.set(p.id, m);
    if (brutas.size > 40000) brutas.delete(brutas.keys().next().value);
  }
}

// Decide se a mensagem vai ao portal agora (true), nunca (false) ou espera o filtro do portal (null)
function vaiAoPortal(p) {
  if (ehGrupo(p.grupo)) return ativosCarregados ? ativos.has(p.grupo) : null;
  return ativosCarregados ? passaPessoa(p, { ativos, pessoas, ultimas }) : null;
}
const separar = (lista) => {
  const vai = [], espera = [];
  for (const p of lista) { const v = vaiAoPortal(p); if (v) vai.push(p); else if (v === null) espera.push(p); }
  return { vai, espera };
};

// Manda ao portal os arquivos das mensagens que ele guardou, um por vez, direto para o balde
async function enviarMidia({ id, midia, m }) {
  const r = await chamar({ acao: "midia", id, midia });
  if (r.ignorar || !r.url) return;
  let ok = false;
  try {
    const arquivo = await downloadMediaMessage(m, "buffer", {}, { logger: pino({ level: "silent" }), reuploadRequest: sock.updateMediaMessage });
    const put = await fetch(r.url, { method: "PUT", headers: { "Content-Type": midia.mime || "application/octet-stream", "x-upsert": "true" }, body: arquivo });
    ok = put.ok;
    if (!ok) log("O portal recusou um arquivo:", put.status);
  } catch (e) {
    log("Não consegui baixar um arquivo do WhatsApp:", e.message);
  }
  await chamar({ acao: "midia_ok", id, ok });
}
async function lacoMidias() {
  for (;;) {
    const item = aberto ? midias.shift() : null;
    if (!item) { await esperar(2_000); continue; }
    try { await enviarMidia(item); } catch (e) { log("Arquivo não foi ao portal agora:", e.message); }
    await esperar(300);
  }
}

// Conta ao portal como está a conexão; enquanto espera, manda o código QR para a Gestão ler com o celular no portal
async function avisarConexao(estado, extra = {}) {
  try {
    await chamar({ acao: "conexao", estado, versao: VERSAO, ...extra });
  } catch (e) {
    log("Não consegui avisar o portal da conexão:", e.message);
  }
}

// Foto atual de cada grupo ligado: só manda quando mudou (o portal diz qual ele já tem)
async function conferirFotos(conhecidas) {
  for (const jid of ativos) {
    if (!aberto) return;
    if (!ehGrupo(jid)) continue;
    try {
      const url = await sock.profilePictureUrl(jid, "image").catch(() => undefined);
      const ref = url ? new URL(url).pathname : null;
      if (ref === (conhecidas?.[jid] ?? null)) continue;
      let imagem = null;
      if (url) {
        const r = await fetch(url);
        if (!r.ok) continue;
        imagem = Buffer.from(await r.arrayBuffer()).toString("base64");
      }
      await chamar({ acao: "foto", jid, ref, imagem });
      await esperar(500);
    } catch (e) {
      log("Não consegui mandar a foto de um grupo:", e.message);
    }
  }
}

// 1.6: foto do perfil do WhatsApp de quem tem conta no portal. O portal diz os números e qual foto já tem; quem escondeu a foto fica sem.
async function conferirFotosDasContas(contas) {
  for (const { numero, ref: atual } of contas ?? []) {
    if (!aberto) return;
    try {
      const [achado] = (await sock.onWhatsApp(numero).catch(() => [])) || [];
      const jid = achado?.exists ? achado.jid : jidDoNumero(numero);
      const url = await sock.profilePictureUrl(jid, "image").catch(() => undefined);
      if (!url) continue;
      const ref = new URL(url).pathname;
      if (ref === atual) continue;
      const r = await fetch(url);
      if (!r.ok) continue;
      await chamar({ acao: "foto_conta", numero, ref, imagem: Buffer.from(await r.arrayBuffer()).toString("base64") });
      await esperar(1500);
    } catch (e) {
      log("Não consegui mandar a foto de uma conta:", e.message);
    }
  }
}

// Avisa o portal quais grupos existem (nome e quantidade de pessoas, sem mensagens) e recebe a lista dos ligados
async function sinal() {
  if (!sock || !aberto) return;
  try {
    const todos = await sock.groupFetchAllParticipating();
    const grupos = Object.values(todos).map((g) => {
      for (const p of g.participants || []) if (p.lid && p.jid) lids.set(p.lid, p.jid);
      // Quem está no grupo: só dos grupos ligados (o portal não quer saber dos outros)
      const membros = ativos.has(g.id) ? (g.participants || []).map((p) => ({
        id: p.id, numero: (p.jid || "").endsWith("@s.whatsapp.net") ? p.jid.split("@")[0].split(":")[0] : null, admin: !!p.admin,
      })) : undefined;
      return { jid: g.id, nome: g.subject || "Grupo sem nome", participantes: g.participants?.length ?? null, membros };
    });
    const r = await chamar({ acao: "sinal", grupos, versao: VERSAO });
    log(`Portal avisado: ${grupos.length} grupos vistos, ${ativos.size} conversas ligadas.`);
    await conferirFotos(r.fotos);
    await conferirFotosDasContas(r.contas);
  } catch (e) {
    log("Não consegui falar com o portal agora:", e.message);
  }
}

// Um ciclo: manda as mensagens guardadas e faz o que a Gestão pediu no portal
async function ciclo() {
  // Só sai do computador o que o portal quer; o resto é descartado aqui. O que depende do filtro do portal espera.
  // 1.5: o que chega enquanto o portal responde (mensagem nova, conversa liberada) entra nas listas novas e não se perde
  const novas = separar(fila);
  const velhas = separar(antigas);
  fila = [];
  antigas = [];
  const lote = novas.vai.slice(0, 500);
  const doHistorico = velhas.vai.slice(0, 500 - lote.length);
  let r;
  try {
    r = await chamar({ acao: "ciclo", mensagens: [...lote, ...doHistorico], versao: VERSAO });
  } catch (e) {
    fila = [...novas.vai, ...novas.espera, ...fila];
    antigas = [...velhas.vai, ...velhas.espera, ...antigas];
    throw e;
  }
  fila = [...novas.vai.slice(lote.length), ...novas.espera, ...fila];
  antigas = [...velhas.vai.slice(doHistorico.length), ...velhas.espera, ...antigas];
  if (r.gravadas) log(`${r.gravadas} mensagens novas guardadas no portal.`);
  // Arquivos: depois que o portal guardou a mensagem
  for (const p of [...lote, ...doHistorico]) {
    if (!p.midia) continue;
    const m = brutas.get(p.id);
    brutas.delete(p.id);
    if (m && midias.length < 5000) midias.push({ id: p.id, midia: p.midia, m });
  }
  if (Number.isFinite(r.intervalo)) intervalo = Math.min(Math.max(r.intervalo, 2_000), 60_000);
  for (const envio of r.envios || []) {
    if (!aberto) break;
    const res = await executar(sock, envio, { procurar: (termo) => procurarConversas(termo, { nomes, retidas, ultimas, lids }) });
    if (res.ok && envio.tipo === "criar_grupo" && res.resultado?.jid) ativos.add(res.resultado.jid);
    log(res.ok ? `Feito: ${envio.tipo}.` : `Não deu certo (${envio.tipo}): ${res.erro}`);
    await chamar({ acao: "resultado", id: envio.id, ...res }).catch((e) => log("Não consegui contar o resultado ao portal:", e.message));
    if (res.ok && envio.tipo === "reconectar") {
      // Desconecta o aparelho: a sessão é apagada e um código QR novo aparece no portal. Ao ler, o celular manda o histórico recente.
      log("Reconectando a pedido do portal, para trazer o histórico. Leia o código QR novo no portal.");
      await sock.logout().catch((e) => log("Não consegui desconectar:", e.message));
      return;
    }
    // Ritmo de pessoa: um pedido por vez, com uma pausa curta entre eles
    await esperar(envio.tipo === "mensagem" ? 1_200 : 3_000);
  }
}

async function laco() {
  for (;;) {
    if (aberto) {
      try {
        await ciclo();
      } catch (e) {
        log("O portal não respondeu agora; tento de novo em seguida:", e.message);
        if (fila.length > 5000) fila = fila.slice(-5000);
        intervalo = 30_000;
      }
    }
    await esperar(aberto ? intervalo : 5_000);
  }
}

// 1.1.1: o WhatsApp recusa (erro 405) quem se apresenta com uma versão antiga do WhatsApp Web; por isso o robô pergunta
// a versão atual antes de conectar. Se a consulta falhar, segue com a versão que a biblioteca conhece.
async function versaoWhatsApp() {
  try {
    const { version } = await fetchLatestBaileysVersion();
    return version;
  } catch {
    return undefined;
  }
}

async function iniciar() {
  const { state, saveCreds } = await useMultiFileAuthState(path.join(pasta, "sessao"));
  const version = await versaoWhatsApp();
  sock = makeWASocket({
    ...(version ? { version } : {}),
    auth: state,
    logger: pino({ level: "silent" }),
    browser: Browsers.ubuntu("Wise Partners"),
    markOnlineOnConnect: false,
    syncFullHistory: false,
    // 1.3.0: aceita o histórico que o celular manda (ao conectar e a pedido); sem isso, a biblioteca descarta
    shouldSyncHistoryMessage: () => true,
  });
  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      avisarConexao("aguardando_qr", { qr });
      console.log("\nO código para conectar está no portal: Mensagens, Conexão. Ou leia este aqui.");
      console.log("No celular: WhatsApp, Aparelhos conectados, Conectar um aparelho. Aponte a câmera para o código.\n");
      qrcode.generate(qr, { small: true });
    }
    if (connection === "open") {
      aberto = true;
      log("Conectado ao WhatsApp. O robô só envia o que a Gestão pede no portal.");
      avisarConexao("conectado", { numero: (sock.user?.id || "").split(/[:@]/)[0] });
      sinal();
    }
    if (connection === "close") {
      aberto = false;
      const codigo = lastDisconnect?.error?.output?.statusCode;
      if (codigo === DisconnectReason.loggedOut) {
        log("O aparelho foi desconectado no celular. Apagando a sessão; um novo código vai aparecer no portal.");
        avisarConexao("desconectado");
        fs.rmSync(path.join(pasta, "sessao"), { recursive: true, force: true });
      } else {
        log(`Conexão caiu (código ${codigo ?? "sem código"}); tentando de novo em 10 segundos.`);
      }
      setTimeout(iniciar, 10_000);
    }
  });

  // Contatos: nome salvo no celular e o número por trás do código @lid
  const contatos = (lista) => {
    for (const c of lista || []) {
      const nome = c.name || c.notify || c.verifiedName;
      if (c.lid && c.jid) lids.set(c.lid, c.jid);
      if (c.id?.endsWith("@lid") && c.jid) lids.set(c.id, c.jid);
      if (nome) for (const j of [c.id, c.jid].filter(Boolean)) nomes.set(j, nome);
    }
  };
  sock.ev.on("contacts.upsert", contatos);
  sock.ev.on("contacts.update", contatos);

  // Histórico: ao conectar, o celular manda as conversas recentes; a pedido, as anteriores de um grupo. O filtro do portal
  // (conversas ligadas, contatos de empresa e triagem) é aplicado antes de mandar.
  sock.ev.on("messaging-history.set", ({ messages, contacts, chats }) => {
    contatos(contacts);
    for (const c of chats || []) {
      const t = Number(c.conversationTimestamp?.toNumber?.() ?? c.conversationTimestamp) * 1000;
      if (ehParticular(c.id) && t > (ultimas.get(c.id) ?? 0)) ultimas.set(c.id, t);
    }
    const lidas = (messages || []).map((m) => [paraPortal(m, { historico: true, lids, nomes }), m]).filter(([p]) => p);
    for (const [p] of lidas) marcarUltima(p);
    let n = 0;
    for (const [p, m] of lidas) {
      if (vaiAoPortal(p) === false) { reter(p, m); continue; }
      anotar(p, m);
      antigas.push(p);
      n++;
    }
    if (antigas.length > 30000) antigas = antigas.slice(-30000);
    if (n) log(`Histórico recebido do celular: ${n} mensagens.`);
  });

  // "notify" é mensagem nova; "append" é a que chegou com o computador desligado ou a que o próprio robô enviou
  sock.ev.on("messages.upsert", ({ messages }) => {
    for (const m of messages) {
      if (m.key?.senderPn && m.key.remoteJid?.endsWith("@lid")) lids.set(m.key.remoteJid, m.key.senderPn.replace(/:\d+@/, "@"));
      const p = paraPortal(m, { lids, nomes });
      if (!p) continue;
      marcarUltima(p);
      if (vaiAoPortal(p) === false) { reter(p, m); continue; } // grupo não ligado ou conversa fora do portal: fica só aqui
      anotar(p, m);
      fila.push(p);
    }
  });
}

setInterval(sinal, 10 * 60_000);
setInterval(salvarEstado, 5 * 60_000);
process.on("SIGINT", async () => {
  log("Desligando; mandando o que falta.");
  salvarEstado();
  try { if (aberto && fila.length) await chamar({ acao: "mensagens", mensagens: fila.slice(0, 500) }); } catch { /* sem rede */ }
  process.exit(0);
});
log(`Robô do WhatsApp do Wise Partners, versão ${VERSAO}.`);
carregarEstado();
iniciar();
laco();
lacoMidias();
