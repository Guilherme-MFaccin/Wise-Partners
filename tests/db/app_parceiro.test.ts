// Migração 94 (25/12/2026): a área do parceiro como aplicativo. Saldo, lista única de clientes, detalhe, próximo passo e privacidade.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

async function empresa(q: Q, codigo = "wise") { await q.sistema(); return (await q.um("select id from public.empresas_grupo where codigo = $1", [codigo])).id as string; }
async function indicar(q: Q, nome: string) {
  const e = await empresa(q);
  await q.como(U.parceiroA);
  return (await q.um("select public.registrar_indicacao($1::jsonb) id", [JSON.stringify({ empresa_grupo_id: e, cliente_razao_social: nome, consentimento: false })])).id as string;
}
// A Wise apresenta um cliente ao parceiro A
async function receber(q: Q, nome: string) {
  const e = await empresa(q);
  await q.como(U.parcerias);
  return (await q.um("select public.registrar_indicacao($1::jsonb) id", [JSON.stringify({ sentido: "grupo_para_parceiro", parceiro_id: P.A, empresa_grupo_id: e, cliente_razao_social: nome, origem: "reuniao" })])).id as string;
}
async function cadastro(q: Q, empresaNome: string, autoriza: boolean, cnpj = "11222333000181") {
  await q.sistema();
  return (await q.um(`insert into public.cadastros_cliente (parceiro_id, nome, email, whatsapp, empresa, cnpj, cargo, faturamento_faixa, vendedores,
    segmento, desafio, privacidade_versao, icp, caminho, chave, autoriza_parceiro) values ($1, 'Rui', $4, '44999990000', $2, $5,
    'Diretor', '250k_500k', 5, 'Indústria', 'Vender mais', 'v1', true, 'agenda', $2, $3) returning id`, [P.A, empresaNome, autoriza, `${empresaNome.replace(/\W/g, "")}@x.com`, cnpj])).id as string;
}
const inicio = async (q: Q, u = U.parceiroA) => { await q.como(u); return (await q.um("select public.parceiro_inicio() r")).r; };
const clientes = async (q: Q, u = U.parceiroA) => { await q.como(u); return (await q.um("select public.parceiro_clientes() r")).r.clientes as any[]; };
const cliente = async (q: Q, id: string, u = U.parceiroA) => { await q.como(u); return (await q.um("select public.parceiro_cliente($1) r", [id])).r; };
const ganhos = async (q: Q, u = U.parceiroA) => { await q.como(u); return (await q.um("select public.parceiro_ganhos() r")).r; };

describe("Saldo e extrato", () => {
  it("a receber, liberado e recebido acompanham o estado da comissão", () =>
    transacao(async (q) => {
      const a = await ganhos(q);
      const total = a.itens.reduce((s: number, i: any) => s + Number(i.valor), 0);
      expect(total).toBeGreaterThan(0);
      expect(Number(a.resumo.a_receber) + Number(a.resumo.recebido)).toBeCloseTo(total);
      expect(Number(a.resumo.falta_nota)).toBeGreaterThan(0);
      await q.sistema();
      await q.sql("update public.comissoes set estado = 'nf_recebida' where parceiro_id = $1 and beneficiario = 'parceiro'", [P.A]);
      const b = (await ganhos(q)).resumo;
      expect(Number(b.falta_nota)).toBe(0);
      expect(Number(b.liberado)).toBeCloseTo(total);
      await q.sistema();
      await q.sql("update public.comissoes set estado = 'paga' where parceiro_id = $1 and beneficiario = 'parceiro'", [P.A]);
      const c = (await ganhos(q)).resumo;
      expect(Number(c.a_receber)).toBe(0);
      expect(Number(c.recebido)).toBeCloseTo(total);
    }));

  it("a comissão do consultor nunca aparece para o parceiro", () =>
    transacao(async (q) => {
      const g = await ganhos(q);
      await q.sistema();
      const outras = await q.sql("select id from public.comissoes where parceiro_id = $1 and beneficiario <> 'parceiro'", [P.A]);
      for (const o of outras) expect(g.itens.map((i: any) => i.id)).not.toContain(o.id);
    }));

  it("a estimativa usa a tabela de preços e só conta clientes abertos da Wise", () =>
    transacao(async (q) => {
      const antes = (await inicio(q)).ganhos.abertos;
      await indicar(q, "Estimada Ltda");
      const d = await inicio(q);
      expect(d.ganhos.abertos).toBe(antes + 1);
      expect(Number(d.ganhos.estimativa_min)).toBeCloseTo(d.ganhos.abertos * Number(d.tabela.projeto_1_mes));
    }));
});

describe("Lista e detalhe", () => {
  it("junta quem a empresa indicou e quem a Wise apresentou, sem os clientes de outra empresa", () =>
    transacao(async (q) => {
      const a = await indicar(q, "Indicada Um Ltda");
      const b = await receber(q, "Recebida Dois Ltda");
      const ids = (await clientes(q)).map((c) => c.id);
      expect(ids).toEqual(expect.arrayContaining([a, b]));
      expect((await clientes(q, U.parceiroB)).map((c) => c.id)).not.toContain(a);
      expect(await cliente(q, a, U.parceiroB)).toBeNull();
      const d = await cliente(q, a);
      expect(d.cliente).toBe("Indicada Um Ltda");
      expect(d.contato.nome).toBeTruthy();
    }));

  it("sem sessão ou com conta da Wise, as funções recusam", () =>
    transacao(async (q) => {
      for (const u of [null, U.consultor]) for (const f of ["parceiro_inicio()", "parceiro_clientes()", "parceiro_ganhos()"]) {
        await q.como(u);
        expect(await q.falha(`select public.${f}`)).toMatch(/permiss|permission denied/i);
      }
      await q.como(U.parceiroA);
      for (const f of ["_carteira_parceiro", "_ganhos_parceiro", "_contato_wise"]) expect(await q.falha(`select public.${f}($1)`, [P.B])).toMatch(/permission denied/);
    }));
});

describe("Cliente que não autorizou mostrar o andamento", () => {
  it("aparece só com o nome e a data, e a tabela também não entrega o resto", () =>
    transacao(async (q) => {
      const id = await indicar(q, "Reservada Ltda");
      const cad = await cadastro(q, "Reservada", false);
      await q.sql("update public.indicacoes set cadastro_id = $2 where id = $1", [id, cad]);
      await q.sql("update public.indicacoes set etapa = 'proposta', necessidade = 'Segredo' where id = $1", [id]);
      const c = (await clientes(q)).find((x) => x.id === id);
      expect(c.visivel).toBe(false);
      expect([c.etapa, c.reuniao_em, c.proposta_em, c.comissao_valor]).toEqual([null, null, null, null]);
      expect((await cliente(q, id)).necessidade).toBeNull();
      expect(await q.sql("select id from public.indicacoes where id = $1", [id])).toHaveLength(0);
      expect((await inicio(q)).movimentos.filter((m: any) => m.id === id && m.chave === "proposta")).toHaveLength(0);
      await q.sistema();
      await q.sql("update public.cadastros_cliente set autoriza_parceiro = true where id = $1", [cad]);
      expect((await clientes(q)).find((x) => x.id === id).etapa).toBe("proposta");
    }));

  it("a comissão dele aparece quando é liberada, não antes", () =>
    transacao(async (q) => {
      const id = await indicar(q, "Comissão Reservada Ltda");
      const cad = await cadastro(q, "Comissão Reservada", false);
      await q.sql("update public.indicacoes set cadastro_id = $2 where id = $1", [id, cad]);
      await q.sql("update public.indicacoes set etapa = 'fechada', valor_base = 10000 where id = $1", [id]);
      expect((await ganhos(q)).itens.filter((i: any) => i.cliente_id === id)).toHaveLength(0);
      expect(await q.sql("select id from public.comissoes where indicacao_id = $1", [id])).toHaveLength(0);
      await q.sistema();
      await q.sql("update public.indicacoes set data_compensacao = current_date where id = $1", [id]);
      expect((await ganhos(q)).itens.filter((i: any) => i.cliente_id === id).length).toBeGreaterThan(0);
    }));
});

describe("Próximo passo", () => {
  it("responder um cliente vem antes da nota, que vem antes de divulgar", () =>
    transacao(async (q) => {
      expect((await inicio(q)).proximo.chave).toBe("nota");
      const id = await receber(q, "Espera Resposta Ltda");
      const d = await inicio(q);
      expect(d.proximo).toMatchObject({ chave: "contar", id, cliente: "Espera Resposta Ltda" });
      // Depois de contar, o cliente deixa de esperar o parceiro
      await q.um("select public.parceiro_atualizar_indicacao($1, $2::jsonb)", [id, JSON.stringify({ etapa: "em_contato" })]);
      expect((await inicio(q)).proximo.chave).toBe("nota");
      await q.sistema();
      await q.sql("update public.comissoes set estado = 'paga' where parceiro_id = $1", [P.A]);
      expect((await inicio(q)).proximo.chave).toBe("mandar_link");
      await q.sistema();
      await q.sql("insert into public.marcas_onboarding (parceiro_id, etapa) values ($1, 'link_enviado') on conflict do nothing", [P.A]);
      expect((await inicio(q)).proximo.chave).toBe("anuncio");
      await q.sistema();
      await q.sql("insert into public.marcas_onboarding (parceiro_id, etapa) values ($1, 'anuncio') on conflict do nothing", [P.A]);
      expect((await inicio(q)).proximo.chave).toBe("indicar");
    }));

  it("entidade pública não recebe comissão", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("update public.parceiros set tipo_parceria = 'institucional', natureza_juridica = 'publica' where id = $1", [P.B]);
      expect((await inicio(q, U.parceiroB)).ganhos.recebe_comissao).toBe(false);
    }));
});
