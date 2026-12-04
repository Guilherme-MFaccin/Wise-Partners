// Migração 48 (04/12/2026): conversas da Read AI e do WhatsApp para conferir.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao } from "./ajuda";

beforeAll(prepararDados);

describe("Qual conversa é do programa", () => {
  it("reconhece pelo contato, pelo domínio do site ou pelo título; o resto fica de fora", () =>
    transacao(async (q) => {
      await q.sistema();
      const c = await q.um("insert into public.contatos (nome, email) values ('Ana', 'Ana@AlfaSistemas.com.br') returning id");
      await q.sql("insert into public.parceiro_contatos (parceiro_id, contato_id) values ($1, $2)", [P.A, c.id]);
      await q.sql("update public.parceiros set site = 'https://www.betaerp.com.br/contato' where id = $1", [P.B]);
      const r = async (emails: string[], titulo: string) => (await q.um("select public.empresa_da_conversa($1::text[], $2) r", [emails, titulo])).r;
      expect(await r(["ana@alfasistemas.com.br", "eu@wisemakers.com.br"], "Alinhamento")).toEqual({ parceiro_id: P.A, motivo: "contato" });
      expect(await r(["joao@betaerp.com.br"], "Reunião")).toEqual({ parceiro_id: P.B, motivo: "dominio" });
      expect(await r(["fulano@gmail.com"], "Conversa [WP] com indicação")).toEqual({ parceiro_id: null, motivo: "titulo" });
      expect(await r(["fulano@gmail.com", "eu@wisemakers.com.br"], "Mentoria com cliente da consultoria")).toBeNull();
      expect(await r([], "Wise Partners: kickoff")).toEqual({ parceiro_id: null, motivo: "titulo" });
      await q.como(U.parcerias);
      expect(await q.falha("select public.empresa_da_conversa(array['a@b.com'], 'x')")).toBeTruthy();
    }));
});

describe("Leitura pendente", () => {
  it("vira tarefa de conferir; gravar fecha a tarefa e descartar cancela", () =>
    transacao(async (q) => {
      await q.sistema();
      const l = await q.um(`insert into public.leituras_ia (origem, estado, titulo, texto, parceiro_id, externo_id)
        values ('readai', 'pendente', 'Kickoff com a Alfa', 'texto', $1, 's1') returning id`, [P.A]);
      const tarefa = () => q.um("select titulo, status from public.tarefas where tipo = 'conferir_conversa' and link = $1", [`/app/conversas?id=${l.id}`]);
      expect(await tarefa()).toMatchObject({ titulo: "Conferir conversa: Kickoff com a Alfa", status: "a_fazer" });
      expect(await q.falha("insert into public.leituras_ia (origem, estado, externo_id) values ('readai', 'pendente', 's1')")).toBeTruthy();
      await q.como(U.parcerias);
      expect((await q.sql("select id from public.conversas_pendentes()")).map((r: any) => r.id)).toContain(l.id);
      await q.sql("update public.leituras_ia set aplicada_em = now() where id = $1", [l.id]);
      expect(await q.um("select estado from public.leituras_ia where id = $1", [l.id])).toMatchObject({ estado: "aplicada" });
      expect((await tarefa()).status).toBe("feito");
      // Depois de gravada, a próxima conversa do mesmo grupo (mesmo id externo) pode entrar como pendente de novo
      await q.sistema();
      await q.sql("insert into public.leituras_ia (origem, estado, externo_id) values ('readai', 'pendente', 's1')");
      await q.como(U.parcerias);

      await q.sistema();
      const d = await q.um("insert into public.leituras_ia (origem, estado, titulo) values ('whatsapp', 'pendente', 'Grupo') returning id");
      await q.como(U.parcerias);
      await q.sql("update public.leituras_ia set estado = 'descartada' where id = $1", [d.id]);
      expect((await q.um("select status from public.tarefas where link = $1", [`/app/conversas?id=${d.id}`])).status).toBe("cancelada");
      await q.como(U.consultor);
      expect((await q.sql("select id from public.conversas_pendentes()")).length).toBe(0);
    }));
});

describe("Reunião não reconhecida (migração 50)", () => {
  it("entra como solicitação sem tarefa; recusar apaga a transcrição; 30 dias sem decisão também", () =>
    transacao(async (q) => {
      await q.sistema();
      const s = await q.um(`insert into public.leituras_ia (origem, estado, titulo, texto, externo_id)
        values ('readai', 'solicitacao', 'Mentoria', 'Participantes: Ana\n\nTranscrição: tudo', 'm1') returning id`);
      expect((await q.sql("select 1 from public.tarefas where link = $1", [`/app/conversas?id=${s.id}`])).length).toBe(0);
      await q.como(U.parcerias);
      const lista = await q.sql("select id, estado, texto from public.conversas_pendentes()");
      expect(lista.find((r: any) => r.id === s.id)).toMatchObject({ estado: "solicitacao", texto: "Participantes: Ana\n\nTranscrição: tudo" });
      await q.sql("update public.leituras_ia set estado = 'descartada' where id = $1", [s.id]);
      expect(await q.um("select texto, resultado, descartada_em is not null d, titulo from public.leituras_ia where id = $1", [s.id]))
        .toMatchObject({ texto: null, resultado: null, d: true, titulo: "Mentoria" });
      expect((await q.sql("select id from public.conversas_pendentes()")).map((r: any) => r.id)).not.toContain(s.id);

      // Aceita: gravar na ficha marca como aplicada
      await q.sistema();
      const a = await q.um("insert into public.leituras_ia (origem, estado, titulo, texto) values ('readai', 'solicitacao', 'Reunião', 'x') returning id");
      await q.como(U.parcerias);
      await q.sql("update public.leituras_ia set aplicada_em = now(), parceiro_id = $2 where id = $1", [a.id, P.A]);
      expect(await q.um("select estado from public.leituras_ia where id = $1", [a.id])).toMatchObject({ estado: "aplicada" });

      // Esquecida há mais de 30 dias: sai com a transcrição
      await q.sistema();
      const v = await q.um(`insert into public.leituras_ia (origem, estado, titulo, texto, created_at)
        values ('readai', 'solicitacao', 'Antiga', 'y', now() - interval '31 days') returning id`);
      expect((await q.um("select public.limpar_solicitacoes_antigas() n")).n).toBeGreaterThanOrEqual(1);
      expect(await q.um("select estado, texto from public.leituras_ia where id = $1", [v.id])).toMatchObject({ estado: "descartada", texto: null });
      await q.como(U.parcerias);
      expect(await q.falha("select public.limpar_solicitacoes_antigas()")).toBeTruthy();
    }));
});

describe("Grupos de WhatsApp", () => {
  it("só a Gestão vê e liga; ao ligar, a leitura começa a partir de agora", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("insert into public.whatsapp_grupos (jid, nome) values ('123@g.us', 'Parceria Alfa')");
      expect(await q.falha("insert into public.whatsapp_grupos (jid, nome) values ('5544999@s.whatsapp.net', 'Particular')")).toBeTruthy();
      await q.como(U.consultor);
      expect((await q.sql("select jid from public.whatsapp_grupos")).length).toBe(0);
      await q.como(U.parcerias);
      await q.sql("update public.whatsapp_grupos set ativo = true, parceiro_id = $1 where jid = '123@g.us'", [P.A]);
      const g = await q.um("select ativo, lido_ate is not null lido, ativado_em is not null ativado from public.whatsapp_grupos where jid = '123@g.us'");
      expect(g).toMatchObject({ ativo: true, lido: true, ativado: true });
      expect(await q.falha("update public.whatsapp_grupos set nome = 'Outro' where jid = '123@g.us'")).toBeTruthy();
    }));

  it("grupo com | Wise Partners no nome liga sozinho e acha a empresa pelo nome (migração 52)", () =>
    transacao(async (q) => {
      await q.sistema();
      const nome = (await q.um("select nome_fantasia n from public.parceiros where id = $1", [P.A])).n;
      await q.sql("insert into public.whatsapp_grupos (jid, nome) values ('901@g.us', $1), ('902@g.us', 'Família'), ('903@g.us', 'Empresa Que Não Existe | wise partners')", [`${nome} | Wise Partners`]);
      const g = async (jid: string) => q.um("select ativo, parceiro_id, lido_ate is not null lido from public.whatsapp_grupos where jid = $1", [jid]);
      expect(await g("901@g.us")).toMatchObject({ ativo: true, parceiro_id: P.A, lido: true });
      expect(await g("902@g.us")).toMatchObject({ ativo: false, parceiro_id: null });
      expect(await g("903@g.us")).toMatchObject({ ativo: true, parceiro_id: null });
      // Desligado pela Gestão, continua desligado quando o robô manda o mesmo nome de novo
      await q.como(U.parcerias);
      await q.sql("update public.whatsapp_grupos set ativo = false where jid = '901@g.us'");
      await q.sistema();
      await q.sql("update public.whatsapp_grupos set nome = nome, visto_em = now() where jid = '901@g.us'");
      expect((await g("901@g.us")).ativo).toBe(false);
      // Renomeado para o padrão: liga
      await q.sql("update public.whatsapp_grupos set nome = 'Família | Wise Partners' where jid = '902@g.us'");
      expect((await g("902@g.us")).ativo).toBe(true);
    }));

  it("o código QR do robô só aparece para a Gestão, e ninguém do portal muda o estado da conexão (migração 51)", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("update public.whatsapp_robo set conexao = 'aguardando_qr', qr = 'codigo-de-teste', qr_em = now(), ultimo_sinal = now() where id = 1");
      await q.como(U.parcerias);
      expect(await q.um("select conexao, qr from public.whatsapp_robo where id = 1")).toMatchObject({ conexao: "aguardando_qr", qr: "codigo-de-teste" });
      expect(await q.falha("update public.whatsapp_robo set qr = 'outro' where id = 1")).toBeTruthy();
      await q.como(U.consultor);
      expect((await q.sql("select qr from public.whatsapp_robo")).length).toBe(0);
      await q.sistema();
      expect(await q.falha("update public.whatsapp_robo set conexao = 'qualquer' where id = 1")).toBeTruthy();
    }));
});
