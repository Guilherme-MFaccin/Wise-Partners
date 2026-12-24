// Migração 97 (28/12/2026): a etapa de cada cliente no programa, o acompanhamento que o parceiro vê e o que nunca chega até ele.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

const cliente = async (q: Q, id: string, u = U.parceiroA) => { await q.como(u); return (await q.um("select public.parceiro_cliente($1) r", [id])).r; };
const passo = async (q: Q, id: string) => {
  const c = await cliente(q, id);
  const naLista = (await q.um("select public.parceiro_clientes() r")).r.clientes.find((x: any) => x.id === id);
  expect(naLista.passo).toBe(c.passo);
  return c.passo;
};
async function indicar(q: Q) {
  await q.sistema();
  const wise = (await q.um("select id from public.empresas_grupo where codigo = 'wise'")).id;
  await q.como(U.parceiroA);
  return (await q.um("select public.registrar_indicacao($1::jsonb) id", [JSON.stringify({ empresa_grupo_id: wise, cliente_razao_social: "Etapas Ltda", consentimento: false })])).id as string;
}
const muda = async (q: Q, sql: string, p: any[]) => { await q.sistema(); await q.sql(sql, p); };

// A empresa do cliente é a E, com plano publicado, duas aulas e três tarefas
async function programa(q: Q, id: string) {
  await q.sistema();
  await q.sql("update public.indicacoes set empresa_id = $2, devolutiva_em = public.hoje() - 1, diagnostico_enviado_em = public.hoje() - 2 where id = $1", [id, P.E]);
  await q.sql("insert into public.planos_empresa (parceiro_id, indicacao_id, origem, situacao, conteudo, publicado_em) values ($1, $2, 'solo', 'publicado', '{}'::jsonb, now())", [P.E, id]);
  const aulas = (await q.sql("insert into public.formacao_conteudos (slug, tipo, titulo) values ('teste-funil', 'aula', 'Funil por dentro'), ('teste-ritmo', 'aula', 'Ritmo da semana') returning id, titulo")) as { id: string; titulo: string }[];
  const t: string[] = [];
  for (const [titulo, conteudo, prazo] of [["Criar a planilha de vendas", null, -3], ["Assistir a aula secreta do funil", aulas[0].id, 5], ["Fazer a reunião semanal", aulas[1].id, 9]] as const)
    t.push((await q.um(`insert into public.tarefas_empresa (parceiro_id, titulo, o_que_produzir, criterio_pronto, conteudo_id, prazo) values ($1, $2, 'PRODUZIR SIGILOSO', 'CRITERIO SIGILOSO', $3, public.hoje() + $4::int) returning id`,
      [P.E, titulo, conteudo, prazo])).id);
  return { aulas, t };
}

describe("Etapa do cliente", () => {
  it("anda da indicação ao fim do programa pelos registros da Wise e pelo uso do portal", () =>
    transacao(async (q) => {
      const id = await indicar(q);
      expect(await passo(q, id)).toBe("indicado");
      await muda(q, "update public.indicacoes set primeiro_contato_em = now() where id = $1", [id]);
      expect(await passo(q, id)).toBe("sem_resposta");
      await muda(q, "update public.indicacoes set cliente_respondeu_em = public.hoje() where id = $1", [id]);
      expect(await passo(q, id)).toBe("reuniao");
      await muda(q, "update public.indicacoes set data_reuniao = public.hoje() - 1 where id = $1", [id]);
      expect(await passo(q, id)).toBe("dados");
      await muda(q, "update public.indicacoes set dados_recebidos_em = public.hoje() where id = $1", [id]);
      expect(await passo(q, id)).toBe("diagnostico");
      await muda(q, "update public.indicacoes set diagnostico_enviado_em = public.hoje() where id = $1", [id]);
      expect(await passo(q, id)).toBe("apresentar");
      const { aulas, t } = await programa(q, id);
      expect(await passo(q, id)).toBe("primeiro_uso");
      await muda(q, "update public.tarefas_empresa set status = 'fazendo' where id = $1", [t[0]]);
      expect(await passo(q, id)).toBe("em_uso");
      await muda(q, "update public.tarefas_empresa set status = 'feito' where parceiro_id = $1", [P.E]);
      expect(await passo(q, id)).toBe("em_uso");
      await muda(q, "insert into auth.users (id, email) values ('00000000-0000-4000-a000-0000000000e1', 'e1@teste.wise')", []);
      await q.sql("insert into public.perfis (id, nome, email, papel, parceiro_id) values ('00000000-0000-4000-a000-0000000000e1', 'Eva', 'e1@teste.wise', 'parceiro', $1)", [P.E]);
      for (const a of aulas) await q.sql("insert into public.formacao_progresso (perfil_id, conteudo_id, concluido_em) values ('00000000-0000-4000-a000-0000000000e1', $1, now())", [a.id]);
      expect(await passo(q, id)).toBe("concluiu");
      expect((await cliente(q, id)).acompanhamento.aulas).toMatchObject({ total: 2, vistas: 2, pct: 100 });
    }));
});

describe("O que o parceiro vê do trabalho do cliente", () => {
  it("recebe contagens e títulos; descrição, critério e nome de aula não saem do banco", () =>
    transacao(async (q) => {
      const id = await indicar(q);
      const { aulas } = await programa(q, id);
      const c = await cliente(q, id);
      expect(c.acompanhamento.tarefas).toMatchObject({ total: 3, feitas: 0, atrasadas: 1 });
      expect(Object.keys(c.acompanhamento.quadro[0]).sort()).toEqual(["atrasada", "prazo", "quantas", "status", "titulo"]);
      expect(c.acompanhamento.quadro.map((x: any) => x.titulo)).toContain("Assistir a uma aula do programa");
      const tudo = JSON.stringify(c);
      for (const s of ["SIGILOS", "secreta", ...aulas.map((a) => a.titulo)]) expect(tudo).not.toContain(s);
      // Nem pela tela nem direto nas tabelas
      expect(await q.sql("select id from public.tarefas_empresa where parceiro_id = $1", [P.E])).toEqual([]);
      expect(await q.sql("select id from public.planos_empresa where parceiro_id = $1", [P.E])).toEqual([]);
      for (const f of ["_acompanhamento_do_cliente", "_passo_do_cliente", "_empresa_do_cliente", "_aulas_do_programa"])
        expect(await q.falha(`select public.${f}($1)`, [id])).toMatch(/permission denied/);
    }));

  it("outra empresa não vê nada", () =>
    transacao(async (q) => {
      const id = await indicar(q);
      await programa(q, id);
      expect(await cliente(q, id, U.parceiroB)).toBeNull();
    }));
});
