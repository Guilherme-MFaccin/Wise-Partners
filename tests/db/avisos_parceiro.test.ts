// Migração 93 (24/12/2026): o parceiro recebe aviso quando a indicação dele anda e quando a comissão dele muda.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

async function indicar(q: Q) {
  await q.sistema();
  const e = await q.um("select id from public.empresas_grupo where codigo = 'wise'");
  await q.como(U.parceiroA);
  await q.um("select public.registrar_indicacao($1::jsonb) r", [JSON.stringify({ empresa_grupo_id: e.id, cliente_razao_social: "Metalúrgica Aviso Ltda", consentimento: false })]);
  await q.sistema();
  return (await q.um("select i.id from public.indicacoes i join public.clientes c on c.id = i.cliente_id where c.razao_social = 'Metalúrgica Aviso Ltda'")).id as string;
}
// Os dados de teste já trazem um negócio fechado, que também gera avisos: aqui só contam os do registro em teste
const avisos = (q: Q, tipo: string, id: string, usuario = U.parceiroA) =>
  q.sql("select titulo, mensagem, link from public.notificacoes where usuario_id = $1 and tipo = $2 and $3 in (dados->>'indicacao_id', dados->>'comissao_id') order by titulo", [usuario, tipo, id]);
const mover = (q: Q, id: string, etapa: string) =>
  q.sql("update public.indicacoes set etapa = $2 where id = $1", [id, etapa]);

describe("Avisos ao parceiro", () => {
  it("avisa quem indicou, uma vez por etapa, e ninguém de outra empresa", () =>
    transacao(async (q) => {
      const id = await indicar(q);
      expect(await avisos(q, "indicacao_andamento", id)).toHaveLength(0);
      await mover(q, id, "plano");
      await mover(q, id, "em_contato");
      await mover(q, id, "plano");
      const a = await avisos(q, "indicacao_andamento", id);
      expect(a.filter((x: any) => x.titulo === "Plano de ação em preparação")).toHaveLength(1);
      expect(a[0].mensagem).toContain("Metalúrgica Aviso Ltda");
      expect(a[0].link).toBe(`/parceiro/clientes/${id}`);
      expect(await avisos(q, "indicacao_andamento", id, U.parceiroA2)).toHaveLength(a.length);
      expect(await avisos(q, "indicacao_andamento", id, U.parceiroB)).toHaveLength(0);
      expect(JSON.stringify(a)).not.toMatch(/[\u2013\u2014]/);
    }));

  it("marcar só a data da reunião também avisa, com a data", () =>
    transacao(async (q) => {
      const id = await indicar(q);
      await q.sql("update public.indicacoes set data_reuniao = '2027-01-15' where id = $1", [id]);
      const a = await avisos(q, "indicacao_andamento", id);
      expect(a).toHaveLength(1);
      expect(a[0].mensagem).toContain("15/01/2027");
    }));

  it("cliente que não autorizou mostrar o andamento não gera aviso", () =>
    transacao(async (q) => {
      const id = await indicar(q);
      const cad = await q.um(`insert into public.cadastros_cliente (parceiro_id, nome, email, whatsapp, empresa, cnpj, cargo, faturamento_faixa, vendedores,
        segmento, desafio, privacidade_versao, icp, caminho, chave, autoriza_parceiro) values ($1, 'Rui', 'rui@x.com', '44999990000', 'Metalúrgica Aviso', '11222333000181',
        'Diretor', '250k_500k', 5, 'Indústria', 'Vender mais', 'v1', true, 'agenda', 'k', false) returning id`, [P.A]);
      await q.sql("update public.indicacoes set cadastro_id = $2 where id = $1", [id, cad.id]);
      await mover(q, id, "plano");
      expect(await avisos(q, "indicacao_andamento", id)).toHaveLength(0);
      await q.sql("update public.cadastros_cliente set autoriza_parceiro = true where id = $1", [cad.id]);
      await mover(q, id, "proposta");
      expect(await avisos(q, "indicacao_andamento", id)).toHaveLength(1);
    }));

  it("comissão liberada e paga avisam o parceiro com o valor", () =>
    transacao(async (q) => {
      const id = await indicar(q);
      const c = await q.um("select id from public.comissoes where indicacao_id = $1 and beneficiario = 'parceiro'", [id]);
      await q.sql("update public.comissoes set valor = 1234.5, estado = 'a_pagar' where id = $1", [c.id]);
      await q.sql("update public.comissoes set estado = 'paga' where id = $1", [c.id]);
      const a = await avisos(q, "comissao_parceiro", c.id);
      expect(a.map((x: any) => x.titulo)).toEqual(["Comissão liberada", "Comissão paga"]);
      expect(a[0].mensagem).toContain("R$ 1.234,50");
      const r = await q.um("select id from public.comissoes where indicacao_id = $1 and beneficiario = 'responsavel'", [id]);
      await q.sql("update public.comissoes set estado = 'a_pagar' where id = $1", [r.id]);
      expect(await avisos(q, "comissao_parceiro", r.id)).toHaveLength(0);
    }));
});
