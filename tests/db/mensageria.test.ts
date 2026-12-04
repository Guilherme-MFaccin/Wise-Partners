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
