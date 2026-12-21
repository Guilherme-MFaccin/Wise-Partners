// Migração 89 (21/12/2026): um acesso por pessoa da empresa, com validade, e a liderança vendo o que cada um estudou e concluiu.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

const LIDER = "00000000-0000-4000-a000-0000000000e1";
const CLINICA = "00000000-0000-4000-a000-0000000000e2";

async function pessoa(q: Q, id: string, nome: string, lider: boolean, ate: string | null) {
  await q.sistema();
  await q.sql("insert into auth.users (id, email) values ($1, $2)", [id, `${id.slice(-2)}@clinica.com.br`]);
  await q.sql(
    "insert into public.perfis (id, nome, email, papel, parceiro_id, is_responsavel_parceiro, acesso_ate) values ($1, $2, $3, 'parceiro', $4, $5, $6)",
    [id, nome, `${id.slice(-2)}@clinica.com.br`, P.D, lider, ate],
  );
}

async function preparar(q: Q, ateClinica: string | null = null) {
  await pessoa(q, LIDER, "Liderança Marialva", true, null);
  await pessoa(q, CLINICA, "Gerência Sarandi", false, ateClinica);
  await q.sistema();
  const c = await q.um("insert into public.formacao_conteudos (slug, tipo, titulo) values ('aula-equipe', 'aula', 'Matriz de decisão') returning id");
  const t = await q.um("insert into public.tarefas_empresa (parceiro_id, titulo) values ($1, 'Montar a matriz de decisão') returning id", [P.D]);
  return { aula: c.id as string, tarefa: t.id as string };
}

describe("Equipe da empresa", () => {
  it("quem concluiu a tarefa fica registrado e a liderança vê o estudo e a execução de cada pessoa", () =>
    transacao(async (q) => {
      const { aula, tarefa } = await preparar(q);
      await q.como(CLINICA);
      await q.sql("select public.formacao_marcar($1, true)", [aula]);
      await q.sql("update public.tarefas_empresa set status = 'feito', concluida_por = $2 where id = $1", [tarefa, LIDER]);
      await q.sistema();
      expect((await q.um("select concluida_por from public.tarefas_empresa where id = $1", [tarefa])).concluida_por).toBe(CLINICA);

      await q.como(LIDER);
      const e = (await q.um("select public.equipe_empresa() e")).e;
      expect(e.pessoas.map((p: any) => p.nome)).toEqual(["Liderança Marialva", "Gerência Sarandi"]);
      const sarandi = e.pessoas[1];
      expect(sarandi).toMatchObject({ aulas_concluidas: 1, tarefas_feitas: 1, lideranca: false, voce: false });
      expect(sarandi.aulas_recentes[0]).toMatchObject({ titulo: "Matriz de decisão", concluida: true });
      expect(sarandi.tarefas_recentes[0].titulo).toBe("Montar a matriz de decisão");
      expect(e.pessoas[0].voce).toBe(true);

      // Reabrir apaga quem concluiu
      await q.sql("update public.tarefas_empresa set status = 'a_fazer' where id = $1", [tarefa]);
      await q.sistema();
      expect((await q.um("select concluida_por from public.tarefas_empresa where id = $1", [tarefa])).concluida_por).toBeNull();
    }));

  it("quem não é a liderança não vê a equipe, e o time interno vê a de qualquer empresa", () =>
    transacao(async (q) => {
      await preparar(q);
      await q.como(CLINICA);
      expect(await q.falha("select public.equipe_empresa()")).toMatch(/liderança/);
      expect(await q.falha("select public.equipe_empresa($1)", [P.A])).toMatch(/liderança/);
      await q.como(U.parcerias);
      const e = (await q.um("select public.equipe_empresa($1) e", [P.D])).e;
      expect(e.pessoas).toHaveLength(2);
    }));

  it("depois da validade a conta perde o acesso, e só administrador muda a data", () =>
    transacao(async (q) => {
      await preparar(q, "2020-01-31");
      await q.como(CLINICA);
      expect((await q.um("select public.parceiro_atual() p, public.tem_acesso_portal() t")).p).toBeNull();
      expect((await q.um("select public.tem_acesso_portal() t")).t).toBe(false);
      expect(await q.sql("select id from public.tarefas_empresa where parceiro_id = $1", [P.D])).toHaveLength(0);

      await q.como(LIDER);
      expect((await q.um("select public.parceiro_atual() p")).p).toBe(P.D);
      expect(await q.falha("update public.perfis set acesso_ate = '2099-12-31' where id = $1", [LIDER])).toMatch(/administradores/);
      await q.como(U.admin);
      await q.sql("update public.perfis set acesso_ate = '2099-12-31' where id = $1", [CLINICA]);
      await q.como(CLINICA);
      expect((await q.um("select public.parceiro_atual() p")).p).toBe(P.D);
    }));
});
