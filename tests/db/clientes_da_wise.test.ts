// Migração 109 (01/2027): o quadro de clientes do gerente usa a mesma regra do parceiro, com tudo o que a Wise pode ver.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, concluirDiagnostico, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

async function indicar(q: Q, nome: string) {
  await q.sistema();
  const wise = (await q.um("select id from public.empresas_grupo where codigo = 'wise'")).id;
  await q.como(U.parceiroA);
  return (await q.um("select public.registrar_indicacao($1::jsonb) id", [JSON.stringify({ empresa_grupo_id: wise, cliente_razao_social: nome, consentimento: false })])).id as string;
}
async function cadastro(q: Q, nome: string, autoriza: boolean) {
  await q.sistema();
  return (await q.um(`insert into public.cadastros_cliente (parceiro_id, nome, email, whatsapp, empresa, cnpj, cargo, faturamento_faixa, vendedores,
    segmento, desafio, privacidade_versao, icp, caminho, chave, autoriza_parceiro) values ($1, 'Rui', $3, '44999990000', $2, '11222333000181',
    'Diretor', '250k_500k', 5, 'Indústria', 'Vender mais', 'v1', true, 'agenda', $2, $4) returning id`, [P.A, nome, `${nome.replace(/\W/g, "")}@x.com`, autoriza])).id as string;
}
const quadro = async (q: Q, u = U.consultor) => { await q.como(u); return (await q.um("select public.clientes_da_wise() r")).r as any[]; };
const um = async (q: Q, id: string, u = U.consultor) => { await q.como(u); return (await q.um("select public.cliente_da_wise($1) r", [id])).r; };

describe("Quem vê", () => {
  it("só a Gestão e o time do grupo; parceiro, financeiro e visitante não", () =>
    transacao(async (q) => {
      const id = await indicar(q, "Acesso Ltda");
      for (const u of [U.parceiroA, U.financeiro, U.inativo, null]) {
        await q.como(u);
        for (const f of ["clientes_da_wise()", `cliente_da_wise('${id}')`, "empresas_da_consultoria()"]) expect(await q.falha(`select public.${f}`)).toMatch(/permiss|permission/i);
      }
      await q.como(U.admin);
      for (const f of ["_clientes_da_wise()", "_carteira(null, true)", `_passo_do_programa('${id}')`]) expect(await q.falha(`select public.${f}`)).toMatch(/permission/i);
      for (const u of [U.admin, U.parcerias, U.consultor, U.comercial]) expect((await quadro(q, u)).some((c) => c.id === id)).toBe(true);
    }));

  it("o cartão não leva nenhum valor de comissão", () =>
    transacao(async (q) => {
      const id = await indicar(q, "Sem Valor Ltda");
      await q.sistema();
      await q.sql("update public.indicacoes set etapa = 'fechada', valor_base = 10000 where id = $1", [id]);
      const c = await um(q, id);
      expect(Object.keys(c).filter((k) => /comissao|estimativa|ganho/.test(k))).toEqual([]);
      expect(c.parceiro.id).toBe(P.A);
    }));
});

describe("A mesma etapa, com o que o parceiro não vê", () => {
  it("anda junto com o quadro do parceiro", () =>
    transacao(async (q) => {
      const id = await indicar(q, "Junto Ltda");
      for (const [sql, passo] of [["primeiro_contato_em = now()", "sem_resposta"], ["cliente_respondeu_em = public.hoje()", "reuniao"], ["data_reuniao = public.hoje() - 1", "dados"],
        ["dados_recebidos_em = public.hoje()", "diagnostico"], ["diagnostico_enviado_em = public.hoje()", "apresentar"]]) {
        await q.sistema();
        await q.sql(`update public.indicacoes set ${sql} where id = $1`, [id]);
        await q.como(U.parceiroA);
        const doParceiro = (await q.um("select public.parceiro_cliente($1) r", [id])).r;
        expect([doParceiro.passo, (await um(q, id)).passo]).toEqual([passo, passo]);
      }
    }));

  it("a marca antiga de reserva não esconde mais: quem indicou vê a mesma etapa que a Wise", () =>
    transacao(async (q) => {
      const id = await indicar(q, "Reserva Ltda");
      const cad = await cadastro(q, "Reserva", false);
      await q.sql("update public.indicacoes set cadastro_id = $2, primeiro_contato_em = now(), cliente_respondeu_em = public.hoje() where id = $1", [id, cad]);
      await q.como(U.parceiroA);
      const doParceiro = (await q.um("select public.parceiro_cliente($1) r", [id])).r;
      expect([doParceiro.visivel, doParceiro.passo]).toEqual([true, "reuniao"]);
      expect(await um(q, id)).toMatchObject({ visivel: true, passo: "reuniao", parceiro_ve: true });
    }));
});

describe("O que entra no quadro e em que ordem", () => {
  it("o cadastro do link entra em Indicado e sai quando vira cliente indicado", () =>
    transacao(async (q) => {
      const cad = await cadastro(q, "Pelo Link", true);
      const c = (await quadro(q)).find((x) => x.id === cad);
      expect(c).toMatchObject({ tipo: "cadastro", passo: "indicado", contato_nome: "Rui" });
      await q.como(U.parcerias);
      const id = (await q.um("select public.oportunidade_do_cadastro($1) id", [cad])).id;
      const depois = await quadro(q);
      expect(depois.some((x) => x.id === cad)).toBe(false);
      expect(depois.some((x) => x.id === id)).toBe(true);
    }));

  it("quem espera resposta vem primeiro, depois a tarefa vencida", () =>
    transacao(async (q) => {
      const [calma, vencida, espera] = [await indicar(q, "Calma Ltda"), await indicar(q, "Vencida Ltda"), await indicar(q, "Espera Ltda")];
      await q.sistema();
      await q.sql("delete from public.tarefas where indicacao_id = any($1::uuid[])", [[calma, vencida, espera]]);
      await q.sql("insert into public.tarefas (titulo, prazo, responsavel_id, indicacao_id) values ('Ligar', public.hoje() - 2, $1, $2)", [U.consultor, vencida]);
      await q.sql("insert into public.tarefas (titulo, prazo, responsavel_id, indicacao_id, link) values ('Responder', public.hoje() + 1, $1, $2, '/app/mensagens?chat=1')", [U.consultor, espera]);
      const l = await quadro(q);
      expect(l.map((x) => x.id).filter((id) => [calma, vencida, espera].includes(id))).toEqual([espera, vencida, calma]);
      expect(l.find((x) => x.id === vencida).tarefa).toMatchObject({ titulo: "Ligar", vencida: true });
      expect(l.find((x) => x.id === espera).esperando).toBe(true);
      expect(l.find((x) => x.id === calma).tarefa).toBeNull();
    }));

  it("conta de demonstração não aparece para o time real", () =>
    transacao(async (q) => {
      const id = await indicar(q, "Demonstração Ltda");
      await q.sistema();
      await q.sql("update public.parceiros set demonstracao = true where id = $1", [P.A]);
      expect((await quadro(q)).some((x) => x.id === id)).toBe(false);
      expect(await um(q, id)).toBeNull();
    }));
});

describe("Consultoria", () => {
  it("a lista traz a meta principal e o andamento de quem tem plano publicado", () =>
    transacao(async (q) => {
      await q.sistema();
      const id = await indicar(q, "Plano Ltda");
      await q.sistema();
      const conteudo = JSON.stringify({ roteiro: [{ mes: 1, tema: "Registro", objetivo_de_negocio: "Saber de onde vem cada venda", indicadores_saida: ["Metas publicadas"], frentes: [] }],
        indicadores: { tabela: [{ indicador: "Faturamento do mês", unidade: "R$", linha_base: 100000, meta_mes3: 150000, frequencia: "mensal" }] } });
      const plano = (await q.um("insert into public.planos_empresa (indicacao_id, origem, situacao, conteudo, inicio, fim) values ($1, 'consultoria', 'rascunho', $2, public.hoje(), public.hoje() + 90) returning id", [id, conteudo])).id;
      await concluirDiagnostico(q, id);
      const emp = (await q.um("select public._publicar_plano($1, $2) e", [plano, U.consultor])).e;
      await q.como(U.consultor);
      const e = (await q.um("select public.empresas_da_consultoria() r")).r.find((x: any) => x.parceiro_id === emp);
      expect(e.projeto).toMatchObject({ fase: "execucao", tempo: 0 });
      expect(e.projeto.objetivos).toBeGreaterThan(0);
      expect(e.projeto.meta.titulo).toBeTruthy();
    }));
});
