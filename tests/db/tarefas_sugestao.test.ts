// Migração 64 (07/12/2026): sugestão de como fazer cada tarefa, escrita pela IA interna quando a tarefa nasce.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

async function novaTarefa(q: Q, titulo: string, parceiro: string | null = P.A) {
  await q.como(U.parcerias);
  return (await q.um("insert into public.tarefas (titulo, parceiro_id, prioridade) values ($1, $2, 'alta') returning id", [titulo, parceiro])).id as string;
}

describe("Sugestão da IA nas tarefas", () => {
  it("a tarefa nasce mesmo sem pg_net e entra na fila com o contexto da empresa", () =>
    transacao(async (q) => {
      const id = await novaTarefa(q, "Ligar para combinar a apresentação");
      await q.sistema();
      const lista = (await q.um("select public.tarefas_para_sugerir(30) l")).l as any[];
      const t = lista.find((x) => x.id === id);
      expect(t).toMatchObject({ titulo: "Ligar para combinar a apresentação", prioridade: "alta", empresa: { nome: expect.any(String) } });
      const marcada = await q.um("select sugestao_tentativas, sugestao_pedida_em is not null pedida from public.tarefas where id = $1", [id]);
      expect(marcada).toMatchObject({ sugestao_tentativas: 1, pedida: true });
      // Já separada: a próxima chamada não pega de novo (evita duas leituras ao mesmo tempo)
      const outra = (await q.um("select public.tarefas_para_sugerir(30) l")).l as any[];
      expect(outra.some((x) => x.id === id)).toBe(false);
    }));

  it("gravar a sugestão não muda a data de atualização da tarefa", () =>
    transacao(async (q) => {
      const id = await novaTarefa(q, "Enviar os termos de serviço");
      await q.sistema();
      // o gatilho da migração 32 refaz updated_at em toda edição; acerta a data antiga direto na linha
      await q.sql("alter table public.tarefas disable trigger t_tarefa");
      await q.sql("update public.tarefas set updated_at = now() - interval '3 days' where id = $1", [id]);
      await q.sql("alter table public.tarefas enable trigger t_tarefa");
      await q.sql(`update public.tarefas set sugestao = '{"passos":["Abrir a ficha da empresa"],"mensagem":null}', sugestao_em = now() where id = $1`, [id]);
      const r = await q.um("select updated_at < now() - interval '2 days' antiga from public.tarefas where id = $1", [id]);
      expect(r.antiga).toBe(true);
      // edição de verdade continua mudando a data
      await q.sql("update public.tarefas set prioridade = 'baixa' where id = $1", [id]);
      expect((await q.um("select updated_at > now() - interval '1 minute' nova from public.tarefas where id = $1", [id])).nova).toBe(true);
    }));

  it("recusa travessão na sugestão e só a service_role separa tarefas", () =>
    transacao(async (q) => {
      const id = await novaTarefa(q, "Conferir a conversa");
      await q.sistema();
      const erro = await q.falha(`update public.tarefas set sugestao = jsonb_build_object('passos', jsonb_build_array('Abrir ' || chr(8212) || ' conferir'), 'mensagem', null) where id = $1`, [id]);
      expect(erro).toMatch(/check/i);
      await q.como(U.admin);
      expect(await q.falha("select public.tarefas_para_sugerir(5)")).toMatch(/permission denied/i);
    }));

  it("empresa de demonstração e tarefa concluída ficam fora; pedido de uma tarefa pega mesmo com sugestão", () =>
    transacao(async (q) => {
      const demo = await novaTarefa(q, "Tarefa da empresa fictícia", P.B);
      const feita = await novaTarefa(q, "Tarefa já feita");
      await q.sistema();
      await q.sql("update public.parceiros set demonstracao = true where id = $1", [P.B]);
      await q.sql("update public.tarefas set status = 'feito' where id = $1", [feita]);
      const lista = (await q.um("select public.tarefas_para_sugerir(30) l")).l as any[];
      expect(lista.some((x) => x.id === demo || x.id === feita)).toBe(false);
      await q.sql(`update public.tarefas set sugestao = '{"passos":["a"],"mensagem":null}' where id = $1`, [feita]);
      const uma = (await q.um("select public.tarefas_para_sugerir(1, $1) l", [feita])).l as any[];
      expect(uma.map((x) => x.id)).toEqual([feita]);
    }));
});
