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
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pino from "pino";
import qrcode from "qrcode-terminal";
import makeWASocket, { Browsers, DisconnectReason, fetchLatestBaileysVersion, useMultiFileAuthState } from "baileys";
import { executar, paraPortal } from "./acoes.mjs";

const VERSAO = "1.3.0";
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
let antigas = []; // mensagens do histórico, filtradas pelos grupos ligados na hora de mandar
let ativosCarregados = false;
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
  return dados;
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

// Avisa o portal quais grupos existem (nome e quantidade de pessoas, sem mensagens) e recebe a lista dos ligados
async function sinal() {
  if (!sock || !aberto) return;
  try {
    const todos = await sock.groupFetchAllParticipating();
    const grupos = Object.values(todos).map((g) => ({ jid: g.id, nome: g.subject || "Grupo sem nome", participantes: g.participants?.length ?? null }));
    const r = await chamar({ acao: "sinal", grupos, versao: VERSAO });
    log(`Portal avisado: ${grupos.length} grupos vistos, ${ativos.size} ligados para leitura.`);
    await conferirFotos(r.fotos);
  } catch (e) {
    log("Não consegui falar com o portal agora:", e.message);
  }
}

// Um ciclo: manda as mensagens guardadas e faz o que a Gestão pediu no portal
async function ciclo() {
  const lote = fila.slice(0, 500);
  // Histórico: só o dos grupos ligados sai do computador; o dos outros grupos é descartado aqui
  if (ativosCarregados && antigas.length) antigas = antigas.filter((m) => ativos.has(m.grupo));
  const doHistorico = lote.length < 500 && ativosCarregados ? antigas.slice(0, 500 - lote.length) : [];
  const r = await chamar({ acao: "ciclo", mensagens: [...lote, ...doHistorico], versao: VERSAO });
  fila = fila.slice(lote.length);
  antigas = antigas.slice(doHistorico.length);
  if (r.gravadas) log(`${r.gravadas} mensagens novas guardadas no portal.`);
  if (Number.isFinite(r.intervalo)) intervalo = Math.min(Math.max(r.intervalo, 2_000), 60_000);
  for (const envio of r.envios || []) {
    if (!aberto) break;
    const res = await executar(sock, envio);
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
      console.log("\nO código para conectar está no portal: Tarefas, Conversas. Ou leia este aqui.");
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

  // Histórico: ao conectar, o celular manda as conversas recentes; a pedido, as anteriores de um grupo. Conversa particular
  // não passa (paraPortal só aceita grupo) e grupo não ligado é descartado antes de mandar.
  sock.ev.on("messaging-history.set", ({ messages }) => {
    let n = 0;
    for (const m of messages || []) {
      const p = paraPortal(m, { historico: true });
      if (p && (!ativosCarregados || ativos.has(p.grupo))) { antigas.push(p); n++; }
    }
    if (antigas.length > 30000) antigas = antigas.slice(-30000);
    if (n) log(`Histórico recebido do celular: ${n} mensagens de grupos.`);
  });

  // "notify" é mensagem nova; "append" é a que chegou com o computador desligado ou a que o próprio robô enviou
  sock.ev.on("messages.upsert", ({ messages }) => {
    for (const m of messages) {
      if (!ativos.has(m.key?.remoteJid || "")) continue; // conversa particular ou grupo não ligado: ignorada
      const p = paraPortal(m);
      if (p) fila.push(p);
    }
  });
}

setInterval(sinal, 10 * 60_000);
process.on("SIGINT", async () => {
  log("Desligando; mandando o que falta.");
  try { if (aberto && fila.length) await chamar({ acao: "mensagens", mensagens: fila.slice(0, 500) }); } catch { /* sem rede */ }
  process.exit(0);
});
log(`Robô do WhatsApp do Wise Partners, versão ${VERSAO}.`);
iniciar();
laco();
