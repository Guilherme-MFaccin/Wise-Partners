// Migração 53 (04/12/2026): mensageria do WhatsApp no portal, com fila para o robô e limites contra bloqueio do número.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao } from "./ajuda";

beforeAll(prepararDados);

const GRUPO = "777@g.us";
async function grupoLigado(q: any) {
  await q.sistema();
  await q.sql("insert into public.whatsapp_grupos (jid, nome, ativo, parceiro_id) values ($1, 'Alfa | Wise Partners', true, $2) on conflict (jid) do nothing", [GRUPO, P.A]);
  await q.sql("insert into public.whatsapp_grupos (jid, nome) values ('778@g.us', 'Família') on conflict (jid) do nothing");
}

describe("Enviar mensagem pelo portal", () => {
  it("só a Gestão, só em grupo ligado, entra na fila e liga o modo rápido do robô", () =>
    transacao(async (q) => {
      await grupoLigado(q);
      await q.como(U.consultor);
      expect(await q.falha("select public.whatsapp_enviar($1, 'Oi')", [GRUPO])).toBeTruthy();
      await q.como(U.parcerias);
      expect(await q.falha("select public.whatsapp_enviar('778@g.us', 'Oi')")).toBeTruthy();
      expect(await q.falha("select public.whatsapp_enviar($1, '   ')", [GRUPO])).toBeTruthy();
      const { id } = await q.um("select public.whatsapp_enviar($1, '  Bom dia, pessoal  ') id", [GRUPO]);
      const e = await q.um("select tipo, texto, estado, parceiro_id, criado_por from public.whatsapp_envios where id = $1", [id]);
      expect(e).toMatchObject({ tipo: "mensagem", texto: "Bom dia, pessoal", estado: "pendente", parceiro_id: P.A, criado_por: U.parcerias });
      expect((await q.um("select rapido_ate > now() r from public.whatsapp_robo")).r).toBe(true);
      expect(await q.falha("insert into public.whatsapp_envios (tipo, texto) values ('mensagem', 'direto')")).toBeTruthy();
    }));

  it("para em 20 por minuto", () =>
    transacao(async (q) => {
      await grupoLigado(q);
      await q.sistema();
      await q.sql("insert into public.whatsapp_envios (tipo, grupo_jid, texto) select 'mensagem', $1, 'x' from generate_series(1, 20)", [GRUPO]);
      await q.como(U.parcerias);
      expect(await q.falha("select public.whatsapp_enviar($1, 'mais uma')", [GRUPO])).toBeTruthy();
    }));
});

describe("Robô busca a fila e conta o resultado", () => {
  it("pega os pendentes uma vez só; mensagem enviada ganha o autor do portal; travado vira erro sem reenviar", () =>
    transacao(async (q) => {
      await grupoLigado(q);
      await q.como(U.parcerias);
      const { id } = await q.um("select public.whatsapp_enviar($1, 'Oi') id", [GRUPO]);
      await q.sistema();
      expect((await q.sql("select id from public.whatsapp_pegar_envios(5)")).map((r: any) => r.id)).toEqual([id]);
      expect((await q.sql("select id from public.whatsapp_pegar_envios(5)")).length).toBe(0);
      // A mensagem volta do WhatsApp antes do resultado: o autor entra quando o resultado chega
      await q.sql("insert into public.whatsapp_mensagens (id, grupo_jid, autor, de_mim, texto, enviada_em) values ('777@g.us:ABC', $1, 'Eu', true, 'Oi', now())", [GRUPO]);
      await q.sql("select public.whatsapp_concluir_envio($1, true, null, '{}'::jsonb, '777@g.us:ABC')", [id]);
      expect(await q.um("select enviada_por from public.whatsapp_mensagens where id = '777@g.us:ABC'")).toMatchObject({ enviada_por: U.parcerias });
      expect((await q.um("select estado from public.whatsapp_envios where id = $1", [id])).estado).toBe("feito");
      // O contrário: resultado primeiro, mensagem depois
      await q.como(U.parcerias);
      const { id: id2 } = await q.um("select public.whatsapp_enviar($1, 'De novo') id", [GRUPO]);
      await q.sistema();
      await q.sql("select public.whatsapp_pegar_envios(5)");
      await q.sql("select public.whatsapp_concluir_envio($1, true, null, '{}'::jsonb, '777@g.us:DEF')", [id2]);
      await q.sql("insert into public.whatsapp_mensagens (id, grupo_jid, autor, de_mim, texto, enviada_em) values ('777@g.us:DEF', $1, 'Eu', true, 'De novo', now())", [GRUPO]);
      expect(await q.um("select enviada_por from public.whatsapp_mensagens where id = '777@g.us:DEF'")).toMatchObject({ enviada_por: U.parcerias });
      // Travado em "enviando" há mais de 3 minutos
      await q.como(U.parcerias);
      const { id: id3 } = await q.um("select public.whatsapp_enviar($1, 'Travou') id", [GRUPO]);
      await q.sistema();
      await q.sql("update public.whatsapp_envios set estado = 'enviando', tentativa_em = now() - interval '5 minutes' where id = $1", [id3]);
      await q.sql("select public.whatsapp_pegar_envios(5)");
      expect((await q.um("select estado from public.whatsapp_envios where id = $1", [id3])).estado).toBe("erro");
      await q.como(U.parcerias);
      expect(await q.falha("select public.whatsapp_pegar_envios(5)")).toBeTruthy();
    }));
});

describe("Criar grupo, convite e foto", () => {
  it("grupo criado entra ligado com o convite; limite de 5 por dia; convite e foto atualizam o grupo", () =>
    transacao(async (q) => {
      await grupoLigado(q);
      await q.como(U.parcerias);
      expect(await q.falha("select public.whatsapp_criar_grupo('ab', null, null, null)")).toBeTruthy();
      expect(await q.falha("select public.whatsapp_criar_grupo('Alfa | Wise Partners', null, null, 'outra/pasta.png')")).toBeTruthy();
      expect(await q.falha("select public.whatsapp_criar_grupo('Alfa Nova', null, null, null, array['123'])")).toBeTruthy();
      const { id } = await q.um("select public.whatsapp_criar_grupo('Alfa Nova | Wise Partners', $1, 'Grupo do programa', 'geradas/x.png', array['+55 (44) 99999-0000']) id", [P.A]);
      expect((await q.um("select dados->'participantes' p from public.whatsapp_envios where id = $1", [id])).p).toEqual(["5544999990000"]);
      await q.sistema();
      await q.sql("select public.whatsapp_pegar_envios(5)");
      await q.sql(`select public.whatsapp_concluir_envio($1, true, null, '{"jid":"999@g.us","nome":"Alfa Nova | Wise Partners","convite":"https://chat.whatsapp.com/ABC"}'::jsonb, null)`, [id]);
      const g = await q.um("select ativo, parceiro_id, convite, criado_no_portal, criado_por, foto_caminho, lido_ate is not null lido from public.whatsapp_grupos where jid = '999@g.us'");
      expect(g).toMatchObject({ ativo: true, parceiro_id: P.A, convite: "https://chat.whatsapp.com/ABC", criado_no_portal: true, criado_por: U.parcerias, foto_caminho: "geradas/x.png", lido: true });
      await q.sql("insert into public.whatsapp_envios (tipo, dados) select 'criar_grupo', '{}'::jsonb from generate_series(1, 4)");
      await q.como(U.parcerias);
      expect(await q.falha("select public.whatsapp_criar_grupo('Mais um grupo', null, null, null)")).toBeTruthy();

      const { id: c } = await q.um("select public.whatsapp_pedir_convite($1) id", [GRUPO]);
      expect((await q.um("select public.whatsapp_pedir_convite($1) id", [GRUPO])).id).toBe(c);
      const { id: f } = await q.um("select public.whatsapp_trocar_foto($1, 'geradas/y.png') id", [GRUPO]);
      await q.sistema();
      await q.sql("select public.whatsapp_pegar_envios(5)");
      await q.sql(`select public.whatsapp_concluir_envio($1, true, null, '{"convite":"https://chat.whatsapp.com/XYZ"}'::jsonb, null)`, [c]);
      await q.sql("select public.whatsapp_concluir_envio($1, true, null, '{}'::jsonb, null)", [f]);
      expect(await q.um("select convite, foto_caminho from public.whatsapp_grupos where jid = $1", [GRUPO]))
        .toMatchObject({ convite: "https://chat.whatsapp.com/XYZ", foto_caminho: "geradas/y.png" });
    }));

  it("a lista de grupos da tela traz a última mensagem e só aparece para a Gestão", () =>
    transacao(async (q) => {
      await grupoLigado(q);
      await q.sql("insert into public.whatsapp_mensagens (id, grupo_jid, autor, texto, enviada_em) values ('777@g.us:Z1', $1, 'Ana', 'Olá', now())", [GRUPO]);
      await q.como(U.parcerias);
      const l = await q.sql("select jid, ultima_texto, ultima_autor, empresa from public.mensageria_grupos()");
      expect(l.find((r: any) => r.jid === GRUPO)).toMatchObject({ ultima_texto: "Olá", ultima_autor: "Ana" });
      expect(l.find((r: any) => r.jid === "778@g.us")).toBeUndefined();
      await q.como(U.consultor);
      expect((await q.sql("select jid from public.mensageria_grupos()")).length).toBe(0);
      expect((await q.sql("select id from public.whatsapp_envios")).length).toBe(0);
    }));
});

// Migração 54 (04/12/2026): mensagens anteriores
describe("Mensagens anteriores", () => {
  it("histórico parte da mensagem mais antiga do grupo; sem mensagem, pede para reconectar; não repete pedido aberto", () =>
    transacao(async (q) => {
      await grupoLigado(q);
      await q.como(U.parcerias);
      expect(await q.falha("select public.whatsapp_pedir_historico($1)", [GRUPO])).toBeTruthy();
      await q.sistema();
      await q.sql(`insert into public.whatsapp_mensagens (id, grupo_jid, autor, de_mim, texto, enviada_em) values
        ('777@g.us:VELHA', $1, 'Ana', false, 'antiga', '2026-11-20T10:00:00Z'), ('777@g.us:NOVA', $1, 'Eu', true, 'nova', now())`, [GRUPO]);
      await q.como(U.consultor);
      expect(await q.falha("select public.whatsapp_pedir_historico($1)", [GRUPO])).toBeTruthy();
      await q.como(U.parcerias);
      expect(await q.falha("select public.whatsapp_pedir_historico('778@g.us')")).toBeTruthy();
      const { id } = await q.um("select public.whatsapp_pedir_historico($1) id", [GRUPO]);
      const e = await q.um("select tipo, grupo_jid, dados from public.whatsapp_envios where id = $1", [id]);
      expect(e).toMatchObject({ tipo: "historico", grupo_jid: GRUPO, dados: { id: "VELHA", de_mim: false, quantas: 50 } });
      expect(Number(e.dados.ts)).toBe(Date.parse("2026-11-20T10:00:00Z"));
      expect((await q.um("select public.whatsapp_pedir_historico($1) id", [GRUPO])).id).toBe(id);
    }));

  it("reconectar: só a Gestão, um pedido aberto por vez, no máximo 3 por dia", () =>
    transacao(async (q) => {
      await q.como(U.consultor);
      expect(await q.falha("select public.whatsapp_reconectar()")).toBeTruthy();
      await q.como(U.parcerias);
      const { id } = await q.um("select public.whatsapp_reconectar() id");
      expect((await q.um("select public.whatsapp_reconectar() id")).id).toBe(id);
      await q.sistema();
      await q.sql("update public.whatsapp_envios set estado = 'feito' where tipo = 'reconectar'");
      await q.sql("insert into public.whatsapp_envios (tipo, estado) values ('reconectar', 'feito'), ('reconectar', 'feito')");
      await q.como(U.parcerias);
      expect(await q.falha("select public.whatsapp_reconectar()")).toBeTruthy();
    }));
});

// Migração 55 (05/12/2026): conversas particulares, mídia, participantes e vínculo com os contatos das empresas
describe("Conversas particulares e triagem", () => {
  async function contatoDaA(q: any, whatsapp: string) {
    await q.sistema();
    const { id } = await q.um("insert into public.contatos (nome, whatsapp) values ('Bruna Alfa', $1) returning id", [whatsapp]);
    await q.sql("insert into public.parceiro_contatos (parceiro_id, contato_id) values ($1, $2)", [P.A, id]);
    return id as string;
  }

  it("número igual com ou sem o nono dígito", () =>
    transacao(async (q) => {
      const r = await q.um(`select public._numero_chave('+55 (44) 9 9999-8888') a, public._numero_chave('554499998888') b,
        public._numero_chave('44 99999-8888') c, public._numero_chave('595981123456') d, public._numero_chave('123') e`);
      expect(r).toMatchObject({ a: "554499998888", b: "554499998888", c: "554499998888", d: "595981123456", e: null });
    }));

  it("contato cadastrado entra ligado à empresa; desconhecido recente vai para triagem; antigo nem entra", () =>
    transacao(async (q) => {
      const contato = await contatoDaA(q, "(44) 99999-8888");
      await q.sql(`select public.whatsapp_registrar_conversas($1::jsonb)`, [JSON.stringify([
        { jid: "554499998888@s.whatsapp.net", numero: "554499998888", nome: "Bruna", ultima: "2026-09-01T10:00:00Z" },
        { jid: "595981000111@s.whatsapp.net", numero: "595981000111", nome: "Carlos Expo", ultima: "2026-11-12T15:00:00Z" },
        { jid: "5511988887777@s.whatsapp.net", numero: "5511988887777", nome: "Tia", ultima: "2026-10-01T10:00:00Z" },
      ])]);
      const linhas = await q.sql("select jid, tipo, nome, ativo, situacao, parceiro_id, contato_id from public.whatsapp_grupos where tipo = 'pessoa' order by jid");
      expect(linhas).toEqual([
        expect.objectContaining({ jid: "5511988887777@s.whatsapp.net", ativo: false, situacao: null }),
        expect.objectContaining({ jid: "554499998888@s.whatsapp.net", nome: "Bruna Alfa", ativo: true, situacao: null, parceiro_id: P.A, contato_id: contato }),
        expect.objectContaining({ jid: "595981000111@s.whatsapp.net", nome: "Carlos Expo", ativo: true, situacao: "triagem", parceiro_id: null }),
      ]);
      // A conversa antiga ganha mensagem nova: entra em triagem
      await q.sql(`select public.whatsapp_registrar_conversas($1::jsonb)`, [JSON.stringify([{ jid: "5511988887777@s.whatsapp.net", numero: "5511988887777", ultima: "2026-12-01T10:00:00Z" }])]);
      expect(await q.um("select ativo, situacao from public.whatsapp_grupos where jid = '5511988887777@s.whatsapp.net'")).toMatchObject({ ativo: true, situacao: "triagem" });
      const f = (await q.um("select public.whatsapp_filtro_pessoas() f")).f;
      expect(f.numeros).toContain("554499998888");
    }));

  it("triagem: possível parceiro, ligar a empresa com contato novo, ou tirar do portal apagando as mensagens e a mídia", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql(`select public.whatsapp_registrar_conversas($1::jsonb)`, [JSON.stringify([
        { jid: "595981000111@s.whatsapp.net", numero: "595981000111", nome: "Carlos Expo", ultima: "2026-11-12T15:00:00Z" },
        { jid: "5541977776666@s.whatsapp.net", numero: "5541977776666", nome: "Pessoal", ultima: "2026-11-20T15:00:00Z" },
      ])]);
      await q.sql(`insert into public.whatsapp_mensagens (id, grupo_jid, autor, texto, enviada_em, tipo, midia_caminho, midia_estado) values
        ('5541977776666@s.whatsapp.net:F1', '5541977776666@s.whatsapp.net', 'Pessoal', '[imagem]', now(), 'imagem', 'midia/x/F1.jpg', 'ok')`);
      await q.como(U.consultor);
      expect(await q.falha("select public.whatsapp_marcar('595981000111@s.whatsapp.net', 'prospeccao', 'Indústria de plásticos')")).toBeTruthy();
      await q.como(U.parcerias);
      await q.sql("select public.whatsapp_marcar('595981000111@s.whatsapp.net', 'prospeccao', 'Indústria de plásticos em Ciudad del Este')");
      expect(await q.um("select situacao, nota, ativo from public.whatsapp_grupos where jid = '595981000111@s.whatsapp.net'"))
        .toMatchObject({ situacao: "prospeccao", nota: "Indústria de plásticos em Ciudad del Este", ativo: true });
      await q.sql("select public.whatsapp_vincular('595981000111@s.whatsapp.net', $1, null, 'Carlos Benítez', 'Diretor')", [P.B]);
      const g = await q.um("select situacao, parceiro_id, contato_id, nome from public.whatsapp_grupos where jid = '595981000111@s.whatsapp.net'");
      expect(g).toMatchObject({ situacao: null, parceiro_id: P.B, nome: "Carlos Benítez" });
      expect(await q.um("select c.whatsapp, pc.parceiro_id from public.contatos c join public.parceiro_contatos pc on pc.contato_id = c.id where c.id = $1", [g.contato_id]))
        .toMatchObject({ whatsapp: "595981000111", parceiro_id: P.B });
      await q.sql("select public.whatsapp_marcar('5541977776666@s.whatsapp.net', 'pessoal')");
      expect((await q.um("select count(*)::int n from public.whatsapp_mensagens where grupo_jid = '5541977776666@s.whatsapp.net'")).n).toBe(0);
      await q.sistema();
      expect((await q.um("select count(*)::int n from public.whatsapp_midia_lixo where caminho = 'midia/x/F1.jpg'")).n).toBe(1);
      // Tirada do portal não volta, mesmo com mensagem nova
      await q.sql(`select public.whatsapp_registrar_conversas($1::jsonb)`, [JSON.stringify([{ jid: "5541977776666@s.whatsapp.net", numero: "5541977776666", ultima: "2026-12-04T15:00:00Z" }])]);
      expect(await q.um("select ativo, situacao from public.whatsapp_grupos where jid = '5541977776666@s.whatsapp.net'")).toMatchObject({ ativo: false, situacao: "pessoal" });
      expect((await q.um("select public.whatsapp_filtro_pessoas() f")).f.ignorados).toContain("5541977776666@s.whatsapp.net");
    }));

  it("participantes ligados aos contatos; ficha mostra conversa ligada e sugestões; mensagem da empresa conta como último contato", () =>
    transacao(async (q) => {
      await grupoLigado(q);
      const contato = await contatoDaA(q, "5544999998888");
      await q.sql("update public.whatsapp_grupos set parceiro_id = null where jid = $1", [GRUPO]);
      await q.sql(`select public.whatsapp_sincronizar_participantes($1, $2::jsonb)`, [GRUPO, JSON.stringify([
        { id: "554499998888@s.whatsapp.net", numero: "554499998888", admin: false }, { id: "123@lid", numero: null, admin: true }])]);
      await q.sql(`select public.whatsapp_sincronizar_participantes($1, $2::jsonb)`, [GRUPO, JSON.stringify([{ id: "554499998888@s.whatsapp.net", numero: "554499998888" }])]);
      expect(await q.sql("select participante, contato_id from public.whatsapp_participantes where conversa_jid = $1", [GRUPO]))
        .toEqual([{ participante: "554499998888@s.whatsapp.net", contato_id: contato }]);
      await q.como(U.parcerias);
      const sug = await q.sql("select jid, ligada, motivo from public.whatsapp_do_parceiro($1)", [P.A]);
      expect(sug).toEqual(expect.arrayContaining([{ jid: GRUPO, ligada: false, motivo: "Bruna Alfa está no grupo" }]));
      await q.sql("select public.whatsapp_vincular($1, $2)", [GRUPO, P.A]);
      expect((await q.um("select ligada from public.whatsapp_do_parceiro($1) where jid = $2", [P.A, GRUPO])).ligada).toBe(true);
      await q.sistema();
      await q.sql("update public.parceiros set ultimo_contato = '2026-01-01' where id = $1", [P.A]);
      await q.sql("insert into public.whatsapp_mensagens (id, grupo_jid, autor, texto, enviada_em) values ('777@g.us:UC', $1, 'Bruna', 'oi', '2026-12-03T15:00:00Z')", [GRUPO]);
      expect((await q.um("select ultimo_contato::text d from public.parceiros where id = $1", [P.A])).d).toBe("2026-12-03");
    }));

  it("envio de mídia: arquivo precisa estar no portal; a mensagem enviada já entra com o arquivo", () =>
    transacao(async (q) => {
      await grupoLigado(q);
      await q.como(U.parcerias);
      expect(await q.falha("select public.whatsapp_enviar_midia($1, 'envios/nao.pdf', 'documento', 'application/pdf', 'nao.pdf')", [GRUPO])).toBeTruthy();
      await q.sistema();
      await q.sql("insert into storage.objects (bucket_id, name, metadata) values ('whatsapp', 'envios/p.pdf', '{\"size\": 1200}')");
      await q.como(U.parcerias);
      expect(await q.falha("select public.whatsapp_enviar_midia($1, 'geradas/p.pdf', 'documento', 'application/pdf', 'p.pdf')", [GRUPO])).toBeTruthy();
      const { id } = await q.um("select public.whatsapp_enviar_midia($1, 'envios/p.pdf', 'documento', 'application/pdf', 'Proposta.pdf', 'Segue') id", [GRUPO]);
      await q.sistema();
      await q.sql("select public.whatsapp_pegar_envios(5)");
      await q.sql("select public.whatsapp_concluir_envio($1, true, null, '{}'::jsonb, '777@g.us:DOC')", [id]);
      await q.sql("insert into public.whatsapp_mensagens (id, grupo_jid, autor, de_mim, tipo, texto, enviada_em) values ('777@g.us:DOC', $1, 'Eu', true, 'documento', '[documento] Proposta.pdf', now())", [GRUPO]);
      expect(await q.um("select midia_caminho, midia_nome, midia_estado, enviada_por from public.whatsapp_mensagens where id = '777@g.us:DOC'"))
        .toMatchObject({ midia_caminho: "envios/p.pdf", midia_nome: "Proposta.pdf", midia_estado: "ok", enviada_por: U.parcerias });
    }));

  it("lista de Mensagens traz grupos e conversas particulares com mensagem, sem as tiradas do portal", () =>
    transacao(async (q) => {
      await grupoLigado(q);
      await q.sql(`select public.whatsapp_registrar_conversas($1::jsonb)`, [JSON.stringify([
        { jid: "595981000111@s.whatsapp.net", numero: "595981000111", nome: "Carlos", ultima: "2026-11-12T15:00:00Z" },
        { jid: "595981000222@s.whatsapp.net", numero: "595981000222", nome: "Sem mensagem", ultima: "2026-11-12T15:00:00Z" }])]);
      await q.sql("insert into public.whatsapp_mensagens (id, grupo_jid, autor, texto, enviada_em) values ('595981000111@s.whatsapp.net:1', '595981000111@s.whatsapp.net', 'Carlos', 'Hola', now())");
      await q.como(U.parcerias);
      const l = await q.sql("select jid, tipo, situacao, aguardando from public.mensageria_conversas()");
      expect(l).toEqual(expect.arrayContaining([
        { jid: "595981000111@s.whatsapp.net", tipo: "pessoa", situacao: "triagem", aguardando: true },
        expect.objectContaining({ jid: GRUPO, tipo: "grupo" })]));
      expect(l.map((r: any) => r.jid)).not.toContain("595981000222@s.whatsapp.net");
      await q.como(U.consultor);
      expect((await q.sql("select * from public.mensageria_conversas()")).length).toBe(0);
    }));
});
