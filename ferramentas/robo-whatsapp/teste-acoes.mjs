// Teste das ações do robô com um WhatsApp falso (node --test teste-acoes.mjs). Não vai no zip do robô.
import { test } from "node:test";
import assert from "node:assert/strict";
import { executar, lerConteudo, paraPortal, jidDoNumero, linkConvite } from "./acoes.mjs";

const GRUPO = "120363000000000001@g.us";

function sockFalso(opcoes = {}) {
  const chamadas = [];
  return {
    chamadas,
    async sendMessage(jid, conteudo) { chamadas.push(["sendMessage", jid, conteudo]); return { key: { id: "ABC" } }; },
    async groupCreate(nome, participantes) {
      chamadas.push(["groupCreate", nome, participantes]);
      if (opcoes.recusaVazio && !participantes.length) throw new Error("bad-request");
      return { id: "120363999@g.us", subject: nome };
    },
    async groupUpdateDescription(jid, d) { chamadas.push(["groupUpdateDescription", jid, d]); },
    async updateProfilePicture(jid, b) { chamadas.push(["updateProfilePicture", jid, b.length]); if (opcoes.fotoFalha) throw new Error("foto recusada"); },
    async groupInviteCode(jid) { chamadas.push(["groupInviteCode", jid]); if (opcoes.semAdmin) throw new Error("not-authorized"); return "CoDiGo123"; },
  };
}
const fetchFalso = async () => ({ ok: true, status: 200, arrayBuffer: async () => new Uint8Array([1, 2, 3, 4]).buffer });

test("links e números", () => {
  assert.equal(linkConvite("X1"), "https://chat.whatsapp.com/X1");
  assert.equal(linkConvite(null), null);
  assert.equal(jidDoNumero("+55 (44) 99999-0000"), "5544999990000@s.whatsapp.net");
});

test("lê os tipos de mensagem", () => {
  assert.deepEqual(lerConteudo({ message: { conversation: "oi" } }), { tipo: "texto", texto: "oi" });
  assert.deepEqual(lerConteudo({ message: { ephemeralMessage: { message: { extendedTextMessage: { text: "some" } } } } }), { tipo: "texto", texto: "some" });
  assert.equal(lerConteudo({ message: { imageMessage: { caption: "foto da obra" } } }).texto, "[imagem] foto da obra");
  assert.equal(lerConteudo({ message: { documentMessage: { fileName: "proposta.pdf" } } }).texto, "[documento] proposta.pdf");
  assert.equal(lerConteudo({ message: { reactionMessage: { text: "👍" } } }), null);
});

test("converte para o formato do portal", () => {
  const p = paraPortal({ key: { remoteJid: GRUPO, id: "M1", participant: "5544988887777@s.whatsapp.net" }, pushName: "Ana", messageTimestamp: 1764800000, message: { conversation: " olá " } });
  assert.deepEqual(p, { id: `${GRUPO}:M1`, grupo: GRUPO, autor: "Ana", autor_numero: "5544988887777", de_mim: false, tipo: "texto", texto: "olá", enviada_em: new Date(1764800000 * 1000).toISOString() });
  const minha = paraPortal({ key: { remoteJid: GRUPO, id: "M2", fromMe: true }, messageTimestamp: { toNumber: () => 1764800001 }, message: { conversation: "bom dia" } });
  assert.equal(minha.autor, "Eu");
  assert.equal(minha.de_mim, true);
  assert.equal(minha.autor_numero, null);
  assert.equal(paraPortal({ key: { remoteJid: "5544@s.whatsapp.net", id: "P" }, message: { conversation: "particular" } }), null);
});

test("envia mensagem no grupo", async () => {
  const s = sockFalso();
  const r = await executar(s, { tipo: "mensagem", grupo: GRUPO, texto: "Bom dia" });
  assert.deepEqual(r, { ok: true, mensagem_id: `${GRUPO}:ABC`, resultado: {} });
  assert.deepEqual(s.chamadas[0], ["sendMessage", GRUPO, { text: "Bom dia" }]);
});

test("cria grupo sem adicionar empresas e devolve o convite", async () => {
  const s = sockFalso();
  const r = await executar(s, { tipo: "criar_grupo", nome: "Acme | Wise Partners", descricao: "Grupo do programa", foto_url: "https://x/f.png", participantes: [] }, { fetchFn: fetchFalso });
  assert.equal(r.ok, true);
  assert.deepEqual(r.resultado, { jid: "120363999@g.us", nome: "Acme | Wise Partners", convite: "https://chat.whatsapp.com/CoDiGo123", avisos: [] });
  assert.deepEqual(s.chamadas.map((c) => c[0]), ["groupCreate", "groupUpdateDescription", "updateProfilePicture", "groupInviteCode"]);
  assert.deepEqual(s.chamadas[0][2], []);
});

test("cria grupo com o time da Wise e segue mesmo se a foto falhar", async () => {
  const s = sockFalso({ fotoFalha: true });
  const r = await executar(s, { tipo: "criar_grupo", nome: "Beta | Wise Partners", foto_url: "https://x/f.png", participantes: ["5544911112222"] }, { fetchFn: fetchFalso });
  assert.equal(r.ok, true);
  assert.deepEqual(s.chamadas[0][2], ["5544911112222@s.whatsapp.net"]);
  assert.deepEqual(r.resultado.avisos, ["foto: foto recusada"]);
});

test("explica quando o WhatsApp não cria grupo vazio", async () => {
  const r = await executar(sockFalso({ recusaVazio: true }), { tipo: "criar_grupo", nome: "Gama | Wise Partners", participantes: [] });
  assert.equal(r.ok, false);
  assert.match(r.erro, /time da Wise/);
});

test("convite pede administrador", async () => {
  assert.deepEqual(await executar(sockFalso(), { tipo: "convite", grupo: GRUPO }), { ok: true, resultado: { convite: "https://chat.whatsapp.com/CoDiGo123" } });
  const r = await executar(sockFalso({ semAdmin: true }), { tipo: "convite", grupo: GRUPO });
  assert.equal(r.ok, false);
  assert.match(r.erro, /administrador/);
});

test("troca a foto e recusa pedido desconhecido", async () => {
  const s = sockFalso();
  assert.equal((await executar(s, { tipo: "foto_grupo", grupo: GRUPO, foto_url: "https://x/f.png" }, { fetchFn: fetchFalso })).ok, true);
  assert.deepEqual(s.chamadas[0], ["updateProfilePicture", GRUPO, 4]);
  assert.equal((await executar(s, { tipo: "foto_grupo", grupo: GRUPO })).ok, false);
  assert.equal((await executar(s, { tipo: "apagar_tudo" })).ok, false);
});

test("histórico: marca a mensagem e pede as anteriores ao celular", async () => {
  const p = paraPortal({ key: { remoteJid: GRUPO, id: "H1" }, participant: "5544977776666@s.whatsapp.net", messageTimestamp: 1764000000, message: { conversation: "antiga" } }, { historico: true });
  assert.equal(p.historico, true);
  assert.equal(p.autor_numero, "5544977776666");
  assert.equal(paraPortal({ key: { remoteJid: GRUPO, id: "H2" }, message: { conversation: "nova" } }).historico, undefined);
  const chamadas = [];
  const s = { async fetchMessageHistory(n, chave, ts) { chamadas.push([n, chave, ts]); return "pedido"; } };
  const r = await executar(s, { tipo: "historico", grupo: GRUPO, ancora: { id: "ABC", de_mim: false, ts: 1764000000000, quantas: 50 } });
  assert.deepEqual(r, { ok: true, resultado: { pedido: true } });
  assert.deepEqual(chamadas[0], [50, { remoteJid: GRUPO, id: "ABC", fromMe: false }, 1764000000000]);
  assert.equal((await executar(s, { tipo: "historico", grupo: GRUPO, ancora: null })).ok, false);
  assert.deepEqual(await executar(s, { tipo: "reconectar" }), { ok: true, resultado: {} });
});
