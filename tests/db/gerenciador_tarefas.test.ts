// Gerenciador de tarefas (21/11/2026): exceções viram tarefas, fecham sozinhas, e as permissões de edição
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

// Exceção de exemplo: empresa que pediu para ser parceira e espera o primeiro contato
async function candidato(q: Q) {
  await q.sistema();
  const cat = (await q.um("select id from public.categorias where tipo = 'comercial' and nome = 'ERP'")).id;
  const id = (await q.um("select public.entrar_fila_landing($1::jsonb) r", [JSON.stringify({ nome: "Bruno Reis", email: "bruno@softfila.com.br", whatsapp: "(44) 98888-7777",
    empresa: "Soft Fila", cnpj: "11.444.777/0001-61", categoria_id: cat, clientes_ativos: "50", aceite_termo: true, aceite_privacidade: true })])).r.cadastro_id as string;
  return { id, chave: `candidato:${id}` };
}
const sincronizar = async (q: Q) => { await q.como(U.parcerias); await q.sql("select public.sincronizar_tarefas(true)"); };

describe("Sincronização das regras", () => {
  it("a exceção vira tarefa e fecha sozinha quando se resolve", () =>
    transacao(async (q) => {
      const c = await candidato(q);
      await sincronizar(q);
      const t = await q.um("select id, origem, status, prioridade, responsavel_id from public.tarefas where chave_regra = $1", [c.chave]);
      expect(t).toMatchObject({ origem: "regra", status: "a_fazer", prioridade: "alta", responsavel_id: U.parcerias });
      await q.sql("select public.aprovar_cadastro_landing($1)", [c.id]);
      await sincronizar(q);
      const f = await q.um("select status, resolvida_pela_regra, concluida_em is not null as concluida from public.tarefas where id = $1", [t.id]);
      expect(f).toMatchObject({ status: "feito", resolvida_pela_regra: true, concluida: true });
    }));

  it("fechada à mão, fica 7 dias sem voltar; se o caso continua, volta depois", () =>
    transacao(async (q) => {
      const c = await candidato(q);
      await sincronizar(q);
      const abertas = async () => (await q.um("select count(*)::int n from public.tarefas where chave_regra = $1 and status = 'a_fazer'", [c.chave])).n;
      expect(await abertas()).toBe(1);
      await q.sql("update public.tarefas set status = 'feito' where chave_regra = $1", [c.chave]);
      await sincronizar(q);
      expect(await abertas()).toBe(0);
      await q.sistema();
      await q.sql("update public.tarefas set concluida_em = now() - interval '8 days' where chave_regra = $1", [c.chave]);
      await sincronizar(q);
      expect(await abertas()).toBe(1);
    }));

  it("as regras repetidas por parceiro saíram: passo vencido e negociação parada ficam na Base de parceiros", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("insert into public.proximos_passos (parceiro_id, descricao, data, responsavel_id, estado) values ($1, 'Ligar para o parceiro', public.hoje() - 3, $2, 'aberto')", [P.A, U.parcerias]);
      await q.sql("update public.parceiros set ultimo_contato = public.hoje() - 60 where id = any($1::uuid[])", [[P.A, P.C, P.D]]);
      await sincronizar(q);
      expect(await q.sql("select tipo from public.tarefas where origem = 'regra' and status = 'a_fazer' and tipo in ('proximo_passo', 'negociacao_parada', 'tarefa_onboarding', 'sem_contato', 'indicar', 'regua')")).toEqual([]);
      await q.sistema();
      const l = (await q.um("select passos from public._base_linhas() where id = $1", [P.A]));
      expect(l.passos).toBe("Ligar para o parceiro");
    }));
});

describe("Permissões", () => {
  it("o time interno cria e vê; o parceiro não vê nada; ninguém cria tarefa de regra à mão", () =>
    transacao(async (q) => {
      await q.como(U.consultor);
      await q.sql(`insert into public.tarefas (titulo, responsavel_id) values ('Preparar diagnóstico', '${U.consultor}')`);
      expect((await q.sql("select id from public.tarefas where titulo = 'Preparar diagnóstico'")).length).toBe(1);
      await q.falha("insert into public.tarefas (titulo, origem) values ('Falsa', 'regra')");
      await q.como(U.parceiroA);
      expect(await q.sql("select id from public.tarefas")).toEqual([]);
      expect(await q.um("select public.sincronizar_tarefas(true) n")).toMatchObject({ n: 0 });
    }));

  it("o consultor edita as suas e não as de outra pessoa; a gestão edita todas", () =>
    transacao(async (q) => {
      await q.como(U.parcerias);
      const t = (await q.um(`insert into public.tarefas (titulo, responsavel_id) values ('Da gestão', '${U.parcerias}') returning id`)).id;
      await q.como(U.consultor);
      await q.sql(`update public.tarefas set status = 'fazendo' where id = '${t}'`);
      await q.como(U.parcerias);
      expect((await q.um(`select status from public.tarefas where id = '${t}'`)).status).toBe("a_fazer");
      await q.sql(`update public.tarefas set status = 'fazendo', responsavel_id = '${U.consultor}' where id = '${t}'`);
      await q.como(U.consultor);
      await q.sql(`update public.tarefas set status = 'feito' where id = '${t}'`);
      expect((await q.um(`select status, concluida_em is not null c from public.tarefas where id = '${t}'`))).toMatchObject({ status: "feito", c: true });
    }));

  it("comentários: o interno comenta como ele mesmo; travessão é recusado", () =>
    transacao(async (q) => {
      await q.como(U.parcerias);
      const t = (await q.um("insert into public.tarefas (titulo) values ('Com comentário') returning id")).id;
      await q.sql(`insert into public.tarefa_comentarios (tarefa_id, texto) values ('${t}', 'Combinado com o parceiro')`);
      await q.falha(`insert into public.tarefa_comentarios (tarefa_id, texto, autor_id) values ('${t}', 'Outro', '${U.consultor}')`);
      await q.falha(`insert into public.tarefa_comentarios (tarefa_id, texto) values ('${t}', 'texto ${String.fromCharCode(8212)} com travessão')`);
    }));
});
