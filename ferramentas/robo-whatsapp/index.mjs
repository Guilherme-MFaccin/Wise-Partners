// Robô do WhatsApp do Portal Wise Partners (04/12/2026).
// Roda no computador da Wise, conectado ao WhatsApp como "aparelho conectado". Só LÊ: nunca envia mensagem, nunca marca como lida.
// Conversas particulares são ignoradas aqui mesmo. De grupo, só passam os que a Gestão ligou no portal (Tarefas, Conversas).
// O robô fala apenas com a função whatsapp-robo do portal, usando o segredo do config.json.
// Versão 1.1.0: o código QR para conectar aparece no portal (Tarefas, Conversas), e o portal mostra se o WhatsApp está conectado.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pino from "pino";
import qrcode from "qrcode-terminal";
import makeWASocket, { Browsers, DisconnectReason, fetchLatestBaileysVersion, useMultiFileAuthState } from "baileys";

const VERSAO = "1.1.1";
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
let ativos = new Set();
let fila = [];
let sock = null;

async function chamar(corpo) {
  const r = await fetch(`${config.portal}/whatsapp-robo`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-robo-segredo": config.segredo },
    body: JSON.stringify(corpo),
  });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(dados.erro || `o portal respondeu ${r.status}`);
  if (Array.isArray(dados.ativos)) ativos = new Set(dados.ativos);
  return dados;
}

// Avisa o portal quais grupos existem (nome e quantidade de pessoas, sem mensagens) e recebe a lista dos ligados
async function sinal() {
  if (!sock) return;
  try {
    const todos = await sock.groupFetchAllParticipating();
    const grupos = Object.values(todos).map((g) => ({ jid: g.id, nome: g.subject || "Grupo sem nome", participantes: g.participants?.length ?? null }));
    await chamar({ acao: "sinal", grupos, versao: VERSAO });
    log(`Portal avisado: ${grupos.length} grupos vistos, ${ativos.size} ligados para leitura.`);
  } catch (e) {
    log("Não consegui falar com o portal agora:", e.message);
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

// Manda as mensagens guardadas; se falhar, tenta de novo no próximo minuto
async function enviarFila() {
  if (!fila.length) return;
  const lote = fila.slice(0, 500);
  try {
    const r = await chamar({ acao: "mensagens", mensagens: lote });
    fila = fila.slice(lote.length);
    if (r.gravadas) log(`${r.gravadas} mensagens novas guardadas no portal.`);
  } catch (e) {
    log("Mensagens guardadas para mandar depois:", e.message);
    if (fila.length > 5000) fila = fila.slice(-5000);
  }
}

function textoDa(m) {
  const c = m.message || {};
  const msg = c.ephemeralMessage?.message || c.viewOnceMessage?.message || c;
  return msg.conversation || msg.extendedTextMessage?.text || msg.imageMessage?.caption || msg.videoMessage?.caption
    || msg.documentMessage?.caption || (msg.audioMessage ? "[áudio]" : "") || "";
}
const segundos = (t) => (typeof t === "number" ? t : typeof t?.toNumber === "function" ? t.toNumber() : Number(t));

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
  });
  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      avisarConexao("aguardando_qr", { qr });
      console.log("\nO código para conectar está no portal: Tarefas, Conversas. Ou leia este aqui.");
      console.log("No celular: WhatsApp, Aparelhos conectados, Conectar um aparelho. Aponte a câmera para o código.\n");
      qrcode.generate(qr, { small: true });
    }
    if (connection === "open") {
      log("Conectado ao WhatsApp. O robô só lê; ele não envia nada.");
      avisarConexao("conectado", { numero: (sock.user?.id || "").split(/[:@]/)[0] });
      sinal();
    }
    if (connection === "close") {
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

  sock.ev.on("messages.upsert", ({ messages, type }) => {
    if (type !== "notify") return; // só mensagens novas, nada do histórico
    for (const m of messages) {
      const jid = m.key?.remoteJid || "";
      if (!jid.endsWith("@g.us")) continue; // conversa particular: ignorada
      if (!ativos.has(jid)) continue; // grupo não ligado no portal: ignorado
      const texto = textoDa(m).trim();
      if (!texto) continue;
      fila.push({
        id: `${jid}:${m.key.id}`,
        grupo: jid,
        autor: m.key.fromMe ? "Eu" : m.pushName || (m.key.participant || "").split("@")[0] || null,
        texto,
        enviada_em: new Date(segundos(m.messageTimestamp) * 1000).toISOString(),
      });
    }
    if (fila.length >= 20) enviarFila();
  });
}

setInterval(enviarFila, 30_000);
setInterval(sinal, 10 * 60_000);
process.on("SIGINT", async () => { log("Desligando; mandando o que falta."); await enviarFila(); process.exit(0); });
log(`Robô do WhatsApp do Wise Partners, versão ${VERSAO}.`);
iniciar();
