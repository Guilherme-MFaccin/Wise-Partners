// Migração 107 (01/2027): Base Ativa como quadro do programa.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

const quadro = async (q: Q) => (await q.um("select public.base_ativa_quadro() r")).r;
const ciclo = async (q: Q, id: string) => (await q.um("select public.base_ativa_ciclo($1) r", [id])).r;
// O programa é só do Elite (migração 113). O Delta começa sem nível, então o teste sobe o nível dele antes de incluir
async function incluir(q: Q, parceiro = P.D, coluna = "fila") {
  const { u } = await q.um("select auth.uid() u");
  await q.sistema();
  await q.sql("update public.parceiros set nivel = 'A', nivel_ajuste_motivo = 'Nível de teste' where id = $1 and nivel <> 'A'", [parceiro]);
  await q.como(u);
  return (await q.um("select public.base_ativa_incluir($1, $2) id", [parceiro, coluna])).id as string;
}
const hoje = async (q: Q, dias = 0) => (await q.um("select (public.hoje() + $1::int)::text d", [dias])).d as string;
const tarefas = (q: Q, id: string) => q.sql("select titulo, prazo::text, status, sugestao is not null pronta from public.tarefas where tipo = 'base_ativa' and link = $1 order by created_at, titulo", [`/app/base-ativa/${id}`]);

describe("Quadro do Base Ativa", () => {
  it("inclui, não repete a empresa, começa com seis encontros a cada 14 dias e cria uma tarefa por passo", () => transacao(async (q) => {
    await q.como(U.admin);
    const id = await incluir(q, P.D, "proposta");
    expect(await q.falha("select public.base_ativa_incluir($1, 'fila')", [P.D])).toMatch(/já está no Base Ativa/);
    expect((await quadro(q)).ciclos.find((c: any) => c.id === id)).toMatchObject({ coluna: "proposta", origem: "proposta" });
    await q.sql("select public.base_ativa_mover($1, 'fila')", [id]);
    expect(await ciclo(q, id)).toMatchObject({ coluna: "fila", posicao: expect.any(Number) });
    expect(await tarefas(q, id)).toEqual([]);

    const dia = await hoje(q, 5);
    await q.sql("select public.base_ativa_mover($1, 'e1', $2, '09:00')", [id, dia]);
    const c = await ciclo(q, id);
    expect(c.coluna).toBe("e1");
    expect(c.encontros.map((e: any) => e.data)).toEqual(await Promise.all([5, 19, 33, 47, 61, 75].map((n) => hoje(q, n))));
    expect(c.encontros[0].hora).toBe("09:00");
    expect(await tarefas(q, id)).toMatchObject([{ titulo: expect.stringContaining("encontro 1 de 6"), prazo: dia, status: "a_fazer", pronta: true }]);
  }));

  it("para a frente conta os encontros como feitos, para trás desfaz, e concluir só com o evento", () => transacao(async (q) => {
    await q.como(U.admin);
    const id = await incluir(q);
    await q.sql("select public.base_ativa_mover($1, 'e3', public.hoje())", [id]);
    let c = await ciclo(q, id);
    expect(c.coluna).toBe("e3");
    expect(c.encontros.map((e: any) => e.realizado)).toEqual([true, true, null, null, null, null]);
    expect(c.encontros[2].data).toBe(await hoje(q));
    await q.sql("select public.base_ativa_mover($1, 'e2')", [id]);
    expect((await ciclo(q, id)).coluna).toBe("e2");
    expect(await q.falha("select public.base_ativa_mover($1, 'fila')", [id])).toMatch(/já teve encontro/);
    expect(await q.falha("select public.base_ativa_mover($1, 'concluido')", [id])).toMatch(/registre o evento/);
    await q.sql("select public.base_ativa_salvar($1, $2)", [id, { responsavel_nome: "Rita Lopes" }]);
    await q.sql("select public.base_ativa_mover($1, 'evento')", [id]);
    expect(await q.falha("select public.base_ativa_evento($1, public.hoje() + 1, 20)", [id])).toMatch(/dia em que o evento aconteceu/);
    await q.sql("select public.base_ativa_evento($1, public.hoje(), 18, 'Café com a carteira')", [id]);
    c = await ciclo(q, id);
    expect(c).toMatchObject({ coluna: "concluido", evento_presentes: 18, certificado_responsavel: "Rita Lopes", manutencao_em: await hoje(q, 30) });
    expect(c.revisao_em).toBe((await q.um("select (public.hoje() + interval '6 months')::date::text d")).d);
    const t = await tarefas(q, id);
    expect(t.filter((x: any) => x.status === "a_fazer")).toMatchObject([{ titulo: expect.stringContaining("encontro do mês") }]);
    await q.sql("select public.base_ativa_manutencao($1, public.hoje(), public.hoje() + 28)", [id]);
    expect((await ciclo(q, id)).manutencoes).toHaveLength(1);
  }));

  it("feito em ordem, remarcar leva os próximos, e duas faltas seguidas do parceiro pausam", () => transacao(async (q) => {
    await q.como(U.admin);
    const id = await incluir(q);
    await q.sql("select public.base_ativa_mover($1, 'e1', public.hoje())", [id]);
    expect(await q.falha("select public.base_ativa_encontro($1, 2, 'feito')", [id])).toMatch(/encontro anterior/);
    await q.sql("select public.base_ativa_encontro($1, 1, 'feito', null, null, null, 'Base de 80 clientes')", [id]);
    expect((await tarefas(q, id)).map((t: any) => t.status).sort()).toEqual(["a_fazer", "feito"]);
    await q.sql("select public.base_ativa_encontro($1, 2, 'remarcar', public.hoje() + 20, '10:00')", [id]);
    let c = await ciclo(q, id);
    expect(c.encontros[2].data).toBe(await hoje(q, 34));
    expect((await tarefas(q, id)).find((t: any) => t.status === "a_fazer").prazo).toBe(await hoje(q, 20));
    expect(await q.falha("select public.base_ativa_encontro($1, 2, 'faltou')", [id])).toMatch(/por que/);
    // Uma falta da Wise no meio zera a conta
    for (const m of ["indisponibilidade_parceiro", "indisponibilidade_wise", "indisponibilidade_parceiro"])
      expect((await q.um("select public.base_ativa_encontro($1, 2, 'faltou', public.hoje() + 7, null, $2) r", [id, m])).r).toBe("em_ciclo");
    expect((await q.um("select public.base_ativa_encontro($1, 2, 'faltou', public.hoje() + 7, null, 'indisponibilidade_parceiro') r", [id])).r).toBe("suspenso");
    c = await ciclo(q, id);
    expect(c).toMatchObject({ coluna: "pausado", pausado_em: await hoje(q) });
    expect((await tarefas(q, id)).filter((t: any) => t.status === "a_fazer")).toEqual([]);
    expect(await q.falha("select public.base_ativa_mover($1, 'e4')", [id])).toMatch(/Retome/);
    await q.sql("select public.base_ativa_retomar($1, public.hoje() + 3)", [id]);
    c = await ciclo(q, id);
    expect(c.coluna).toBe("e2");
    expect(c.encontros[1]).toMatchObject({ data: await hoje(q, 3), faltas: 0 });
    await q.sql("select public.base_ativa_encerrar($1, 'Mudou de prioridade')", [id]);
    expect((await ciclo(q, id)).coluna).toBe("encerrado");
    await incluir(q);
  }));

  it("guarda só números e campos conhecidos, com conferência", () => transacao(async (q) => {
    await q.como(U.parcerias);
    const id = await incluir(q);
    await q.sql("select public.base_ativa_salvar($1, $2)", [id, { base_total: "120", grupo_a: 20, grupo_b: 40, grupo_c: 60, responsavel_whatsapp: "(44) 99999-0000", canal_nome: `Clube ${String.fromCharCode(8212)} Delta` }]);
    expect(await ciclo(q, id)).toMatchObject({ base_total: 120, grupo_c: 60, responsavel_whatsapp: "44999990000", canal_nome: "Clube, Delta" });
    expect(await q.falha("select public.base_ativa_salvar($1, $2)", [id, { grupo_a: 90 }])).toMatch(/somam mais/);
    expect(await q.falha("select public.base_ativa_salvar($1, $2)", [id, { base_total: "muitos" }])).toMatch(/Confira/);
    expect(await q.falha("select public.base_ativa_salvar($1, $2)", [id, { canal_link: "javascript:alert(1)" }])).toMatch(/https/);
    expect(await q.falha("select public.base_ativa_salvar($1, $2)", [id, { estado: "concluido" }])).toMatch(/Campo desconhecido/);
    await q.sql("select public.base_ativa_entrega($1, 'mapa', true)", [id]);
    expect((await ciclo(q, id)).entregas).toEqual({ mapa: await hoje(q) });
    await q.sql("select public.base_ativa_entrega($1, 'mapa', false)", [id]);
    expect((await ciclo(q, id)).entregas).toEqual({});
  }));

  it("só a Gestão muda, só administrador começa, e o parceiro não lê as anotações", () => transacao(async (q) => {
    await q.como(U.parcerias);
    // O parceiro A é Elite e já está na fila
    const { id } = await q.um("select id from public.ciclos_base_ativa where parceiro_id = $1", [P.A]);
    expect(await q.falha("select public.base_ativa_mover($1, 'e1')", [id])).toMatch(/administradores/);
    await q.como(U.consultor);
    expect(await q.falha("select public.base_ativa_quadro()")).toMatch(/Sem permissão/);
    expect(await q.falha("select public.base_ativa_excluir($1)", [id])).toMatch(/Só a Gestão/);
    await q.como(U.parceiroA);
    expect(await q.falha("select public.base_ativa_quadro()")).toMatch(/Sem permissão/);
    expect(await q.falha("select public.base_ativa_perto()")).toMatch(/Sem permissão/);
    expect(await q.falha("select public.base_ativa_tarefa($1)", [id])).toMatch(/permission denied/);
    expect(await q.sql("select * from public.ciclos_base_ativa")).toHaveLength(0);
    await q.como(null);
    expect(await q.falha("select public.base_ativa_ciclo($1)", [id])).toMatch(/permission denied/);
  }));

  it("só o Elite entra; quem tinha proposta antiga e chega ao Elite vai para a fila e não sai dela", () => transacao(async (q) => {
    await q.como(U.admin);
    // C é Select, B é Premium
    for (const p of [P.C, P.B]) expect(await q.falha("select public.base_ativa_incluir($1, 'fila')", [p])).toMatch(/parceiros Elite/);
    // Quem já estava no quadro antes da regra segue nele
    await q.sistema();
    const antiga = async (p: string) => (await q.um("insert into public.ciclos_base_ativa (parceiro_id, estado, origem) values ($1, 'proposta', 'proposta') returning id", [p])).id as string;
    const id = await antiga(P.C);
    const outro = await antiga(P.B);
    await q.sql("update public.parceiros set nivel = 'A', nivel_ajuste_motivo = 'teste' where id = $1", [P.C]);
    await q.sql("insert into public.ciclos_base_ativa (parceiro_id) values ($1)", [P.C]);
    expect(await q.sql("select id, estado, origem from public.ciclos_base_ativa where parceiro_id = $1", [P.C])).toEqual([{ id, estado: "fila", origem: "elite" }]);
    await q.como(U.admin);
    expect(await q.falha("select public.base_ativa_excluir($1)", [id])).toMatch(/direito do nível/);
    await q.sql("select public.base_ativa_excluir($1)", [outro]);
    expect(await ciclo(q, outro)).toBeNull();
  }));

  it("mostra quem está mais perto do Elite, sem quem já está no programa", () => transacao(async (q) => {
    await q.sistema();
    await q.sql("update public.parceiros set carteira_icp = 45, nivel = 'B', nivel_ajuste_motivo = 'teste', select_desde = now() where id in ($1, $2)", [P.B, P.C]);
    await q.sql("insert into public.ciclos_base_ativa (parceiro_id, estado) values ($1, 'proposta')", [P.C]);
    await q.como(U.admin);
    const r = (await q.um("select public.base_ativa_perto() r")).r;
    expect(r).toMatchObject({ meta_contratos: 5, meta_carteira: 50 });
    const ids = r.parceiros.map((p: any) => p.id);
    expect(ids).toContain(P.B);
    expect(ids).not.toContain(P.C);
    expect(r.parceiros.length).toBeLessThanOrEqual(3);
  }));
});
