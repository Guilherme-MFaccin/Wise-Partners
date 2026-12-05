// Migração 57 (05/12/2026): procurar no celular, ligar conversa encontrada, leitura inteira ao ligar e Mensagens por empresa.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao } from "./ajuda";

beforeAll(prepararDados);

describe("Procurar no celular", () => {
  it("só a Gestão pede, com termo de 3 a 80 letras, e o pedido entra na fila do robô", () =>
    transacao(async (q) => {
      await q.como(U.consultor);
      expect(await q.falha("select public.whatsapp_procurar('David')")).toBeTruthy();
      await q.como(U.parcerias);
      expect(await q.falha("select public.whatsapp_procurar('da')")).toBeTruthy();
      expect(await q.falha(`select public.whatsapp_procurar('${"x".repeat(81)}')`)).toBeTruthy();
      const { id } = await q.um("select public.whatsapp_procurar('  David   Souza ') as id");
      const e = await q.um("select tipo, texto, estado, dados from public.whatsapp_envios where id = $1", [id]);
      expect(e).toEqual({ tipo: "procurar", texto: "David Souza", estado: "pendente", dados: { termo: "David Souza" } });
    }));
});

describe("Ligar conversa", () => {
  it("conversa encontrada no celular é criada, ligada à empresa e ao contato, e a IA lê tudo", () =>
    transacao(async (q) => {
      await q.sistema();
      const k = await q.um("insert into public.contatos (nome) values ('David de Souza') returning id");
      await q.sql("insert into public.parceiro_contatos (parceiro_id, contato_id, principal) values ($1, $2, true)", [P.A, k.id]);
      await q.como(U.consultor);
      expect(await q.falha(`select public.whatsapp_ligar_encontrada('554499887766@s.whatsapp.net', 'David', '554499887766', '${P.A}')`)).toBeTruthy();
      await q.como(U.parcerias);
      expect(await q.falha(`select public.whatsapp_ligar_encontrada('nao-e-jid', 'X', null, '${P.A}')`)).toBeTruthy();
      await q.sql("select public.whatsapp_ligar_encontrada('554499887766@s.whatsapp.net', 'David', '+55 44 9988-7766', $1, $2)", [P.A, k.id]);
      const g = await q.um("select tipo, nome, numero, parceiro_id, contato_id, ativo, situacao, lido_ate from public.whatsapp_grupos where jid = '554499887766@s.whatsapp.net'");
      expect(g).toEqual({ tipo: "pessoa", nome: "David de Souza", numero: "554499887766", parceiro_id: P.A, contato_id: k.id, ativo: true, situacao: null, lido_ate: null });
      // O número da conversa vai para o contato que não tinha
      expect((await q.um("select whatsapp from public.contatos where id = $1", [k.id])).whatsapp).toBe("554499887766");
      // O robô passa a mandar: a conversa está entre as ligadas e é lida pela IA
      await q.sistema();
      expect((await q.sql("select jid from public.whatsapp_para_ler() where jid = '554499887766@s.whatsapp.net'")).length).toBe(1);
    }));

  it("conversa da triagem ligada pela primeira vez é lida inteira; ligar de novo não relê", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql(`insert into public.whatsapp_grupos (jid, tipo, nome, numero, ativo, situacao, lido_ate)
                   values ('554499229000@s.whatsapp.net', 'pessoa', 'Lenon', '554499229000', true, 'triagem', now())`);
      await q.como(U.parcerias);
      await q.sql("select public.whatsapp_vincular('554499229000@s.whatsapp.net', $1, null, 'Lenon Marcato', 'Sócio')", [P.B]);
      let g = await q.um("select situacao, parceiro_id, lido_ate, contato_id is not null as tem_contato from public.whatsapp_grupos where jid = '554499229000@s.whatsapp.net'");
      expect(g).toEqual({ situacao: null, parceiro_id: P.B, lido_ate: null, tem_contato: true });
      await q.sistema();
      await q.sql("update public.whatsapp_grupos set lido_ate = now() where jid = '554499229000@s.whatsapp.net'");
      await q.como(U.parcerias);
      await q.sql("select public.whatsapp_vincular('554499229000@s.whatsapp.net', $1)", [P.B]);
      g = await q.um("select lido_ate is not null as lido from public.whatsapp_grupos where jid = '554499229000@s.whatsapp.net'");
      expect(g.lido).toBe(true);
    }));
});

describe("Mensagens por empresa", () => {
  it("lista as empresas com os contatos, o número e a conversa particular de cada um; só a Gestão", () =>
    transacao(async (q) => {
      await q.sistema();
      const k = await q.um("insert into public.contatos (nome, cargo, whatsapp) values ('Ana Resp', 'Diretora', '(44) 99911-2233') returning id");
      await q.sql("insert into public.parceiro_contatos (parceiro_id, contato_id, principal) values ($1, $2, true)", [P.C, k.id]);
      await q.sql("insert into public.whatsapp_grupos (jid, tipo, nome, numero, ativo, parceiro_id) values ('554499112233@s.whatsapp.net', 'pessoa', 'Ana', '554499112233', true, $1)", [P.C]);
      await q.como(U.consultor);
      expect((await q.sql("select * from public.mensageria_empresas()")).length).toBe(0);
      await q.como(U.parcerias);
      const e = await q.um("select contatos from public.mensageria_empresas() where parceiro_id = $1", [P.C]);
      const ana = e.contatos.find((c: any) => c.id === k.id);
      expect(ana).toMatchObject({ nome: "Ana Resp", cargo: "Diretora", principal: true, numero: "554499112233", jid: "554499112233@s.whatsapp.net" });
      // Empresa de demonstração fica de fora
      const demo = await q.sql("select 1 from public.mensageria_empresas() e join public.parceiros p on p.id = e.parceiro_id where p.demonstracao");
      expect(demo.length).toBe(0);
    }));
});
