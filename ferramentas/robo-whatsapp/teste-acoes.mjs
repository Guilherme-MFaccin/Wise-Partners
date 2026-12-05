// Teste das ações do robô com um WhatsApp falso (node --test teste-acoes.mjs). Não vai no zip do robô.
import { test } from "node:test";
import assert from "node:assert/strict";
import { executar, lerConteudo, paraPortal, jidDoNumero, linkConvite, numeroChave, passaPessoa, procurarConversas } from "./acoes.mjs";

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
  assert.equal(paraPortal({ key: { remoteJid: "status@broadcast", id: "S" }, message: { conversation: "status" } }), null);
  assert.equal(paraPortal({ key: { remoteJid: "1203@newsletter", id: "N" }, message: { conversation: "canal" } }), null);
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

test("conversa particular: número, nome salvo no celular e código @lid trocado pelo número", () => {
  const nomes = new Map([["5544988887777@s.whatsapp.net", "Carlos Expo"]]);
  const p = paraPortal({ key: { remoteJid: "5544988887777@s.whatsapp.net", id: "P1" }, pushName: "Carlos", messageTimestamp: 1764800000, message: { conversation: "Hola" } }, { nomes });
  assert.deepEqual({ grupo: p.grupo, numero: p.numero, conversa_nome: p.conversa_nome, autor: p.autor }, { grupo: "5544988887777@s.whatsapp.net", numero: "5544988887777", conversa_nome: "Carlos Expo", autor: "Carlos" });
  const lid = paraPortal({ key: { remoteJid: "99887766@lid", id: "P2", senderPn: "595981000111:3@s.whatsapp.net" }, pushName: "Ana", message: { conversation: "oi" } });
  assert.equal(lid.grupo, "595981000111@s.whatsapp.net");
  assert.equal(lid.id, "595981000111@s.whatsapp.net:P2");
  const minha = paraPortal({ key: { remoteJid: "99887766@lid", id: "P3", fromMe: true }, message: { conversation: "oi" } }, { lids: new Map([["99887766@lid", "595981000111@s.whatsapp.net"]]) });
  assert.equal(minha.grupo, "595981000111@s.whatsapp.net");
  assert.equal(minha.conversa_nome, null);
  assert.equal(paraPortal({ key: { remoteJid: "99887766@lid", id: "P4" }, message: { conversation: "sem número" } }).grupo, "99887766@lid");
});

test("filtro das conversas particulares e número comparável", () => {
  assert.equal(numeroChave("+55 44 9 9999-8888"), "554499998888");
  assert.equal(numeroChave("554499998888"), "554499998888");
  assert.equal(numeroChave("595981123456"), "595981123456");
  assert.equal(numeroChave("12"), null);
  const pessoas = { desde: Date.parse("2026-11-10T03:00:00Z"), numeros: new Set(["554499998888"]), ignorados: new Set(["5541977776666@s.whatsapp.net"]) };
  const ctx = { ativos: new Set(["5511900001111@s.whatsapp.net"]), pessoas, ultimas: new Map([["595981000111@s.whatsapp.net", Date.parse("2026-11-12T12:00:00Z")]]) };
  assert.equal(passaPessoa({ grupo: "5544999998888@s.whatsapp.net", numero: "5544999998888" }, ctx), true); // contato de empresa
  assert.equal(passaPessoa({ grupo: "595981000111@s.whatsapp.net", numero: "595981000111" }, ctx), true); // conversou na Expo
  assert.equal(passaPessoa({ grupo: "5511900001111@s.whatsapp.net", numero: "5511900001111" }, ctx), true); // já no portal
  assert.equal(passaPessoa({ grupo: "5511922223333@s.whatsapp.net", numero: "5511922223333" }, ctx), false); // antiga e desconhecida
  assert.equal(passaPessoa({ grupo: "5541977776666@s.whatsapp.net", numero: "5541977776666" }, ctx), false); // tirada do portal
  assert.equal(passaPessoa({ grupo: "x@s.whatsapp.net" }, { ...ctx, pessoas: null }), null);
});

test("mídia: dados do arquivo para o portal", () => {
  const img = paraPortal({ key: { remoteJid: GRUPO, id: "I1", participant: "5544988887777@s.whatsapp.net" }, message: { imageMessage: { mimetype: "image/jpeg", fileLength: { toNumber: () => 52000 }, caption: "obra" } } });
  assert.deepEqual(img.midia, { mime: "image/jpeg", nome: null, tamanho: 52000, duracao: null });
  const doc = lerConteudo({ message: { documentWithCaptionMessage: { message: { documentMessage: { mimetype: "application/pdf", fileName: "proposta.pdf", fileLength: 900, caption: "segue" } } } } });
  assert.deepEqual(doc, { tipo: "documento", texto: "[documento] proposta.pdf: segue", midia: { mime: "application/pdf", nome: "proposta.pdf", tamanho: 900, duracao: null } });
  assert.equal(lerConteudo({ message: { audioMessage: { mimetype: "audio/ogg; codecs=opus", seconds: 12, ptt: true } } }).midia.duracao, 12);
  assert.equal(lerConteudo({ message: { conversation: "texto" } }).midia, undefined);
});

test("envia imagem, documento e áudio pelo portal", async () => {
  const s = sockFalso();
  const base = { tipo: "mensagem", grupo: "595981000111@s.whatsapp.net" };
  await executar(s, { ...base, texto: "Veja", midia: { url: "https://x/a", tipo: "imagem", mime: "image/png", nome: "a.png" } }, { fetchFn: fetchFalso });
  assert.deepEqual(Object.keys(s.chamadas[0][2]).sort(), ["caption", "image", "mimetype"]);
  assert.equal(s.chamadas[0][2].caption, "Veja");
  await executar(s, { ...base, texto: null, midia: { url: "https://x/b", tipo: "documento", mime: "application/pdf", nome: "Proposta.pdf" } }, { fetchFn: fetchFalso });
  assert.equal(s.chamadas[1][2].fileName, "Proposta.pdf");
  await executar(s, { ...base, midia: { url: "https://x/c", tipo: "audio", mime: "audio/webm;codecs=opus" } }, { fetchFn: fetchFalso, converterAudio: async () => Buffer.from([9]) });
  assert.deepEqual({ ptt: s.chamadas[2][2].ptt, mimetype: s.chamadas[2][2].mimetype, n: s.chamadas[2][2].audio.length }, { ptt: true, mimetype: "audio/ogg; codecs=opus", n: 1 });
  await executar(s, { ...base, midia: { url: "https://x/d", tipo: "audio", mime: "audio/mp4" } }, { fetchFn: fetchFalso, converterAudio: async () => { throw new Error("sem ffmpeg"); } });
  assert.deepEqual({ ptt: s.chamadas[3][2].ptt, mimetype: s.chamadas[3][2].mimetype }, { ptt: false, mimetype: "audio/mp4" });
  const falha = await executar(s, { ...base, midia: { url: null, tipo: "imagem" } }, { fetchFn: fetchFalso });
  assert.equal(falha.ok, false);
});

test("procurar no celular: pelo nome sem acento, pelo número e pelo código @lid, sem o conteúdo", async () => {
  const nomes = new Map([
    ["5519993416908@s.whatsapp.net", "João Uliam GRV"],
    ["123456789012345@lid", "David de Souza"],
    ["5511937160880@s.whatsapp.net", "Wellinton Felipe"],
    ["120363000000000001@g.us", "Grupo David"],
  ]);
  const lids = new Map([["123456789012345@lid", "554499887766@s.whatsapp.net"]]);
  const retidas = new Map([["554499887766@s.whatsapp.net", { nome: "David", numero: "554499887766", itens: [{ p: { id: "a", texto: "segredo" } }, { p: { id: "b", texto: "x" } }] }]]);
  const ultimas = new Map([["554499887766@s.whatsapp.net", Date.parse("2026-09-01T12:00:00Z")]]);
  const r = procurarConversas("david", { nomes, retidas, ultimas, lids });
  assert.equal(r.length, 1); // o grupo fica de fora: o portal já tem todos os grupos
  assert.deepEqual(r[0], { jid: "554499887766@s.whatsapp.net", nome: "David de Souza", numero: "554499887766", ultima: "2026-09-01T12:00:00.000Z", mensagens: 2 });
  assert.ok(!JSON.stringify(r).includes("segredo"));
  assert.equal(procurarConversas("joao uliam", { nomes })[0].jid, "5519993416908@s.whatsapp.net");
  assert.equal(procurarConversas("+55 11 93716-0880", { nomes })[0].nome, "Wellinton Felipe"); // com o nono dígito
  assert.equal(procurarConversas("da", { nomes }).length, 0); // termo curto demais
  const res = await executar({}, { tipo: "procurar", texto: "wellinton" }, { procurar: (t) => procurarConversas(t, { nomes }) });
  assert.equal(res.ok, true);
  assert.equal(res.resultado.encontradas[0].numero, "5511937160880");
  const velho = await executar({}, { tipo: "procurar", texto: "x" });
  assert.equal(velho.ok, false);
});
