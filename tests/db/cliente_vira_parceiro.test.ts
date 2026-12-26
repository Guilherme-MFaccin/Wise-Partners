// Migração 101 (26/12/2026): todo cliente da Wise é parceiro Aspirante. E migração 100: cada conta ligada a uma pessoa.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

const CLIENTE = "20000000-0000-4000-a000-0000000000d1";
const PESSOA = "00000000-0000-4000-a000-0000000000d1";

async function cliente(q: Q) {
  await q.sistema();
  await q.sql(`insert into public.parceiros (id, nome_fantasia, tipo_parceria, origem, etapa, cliente_grupo, empresa_grupo_cliente_id, consultor_cliente_id)
    values ($1, 'Papelaria Cliente', 'cliente', 'cliente_grupo', 'qualificacao', true, (select id from public.empresas_grupo where codigo = 'wise'), $2)`, [CLIENTE, U.consultor]);
  await q.sql("insert into auth.users (id, email) values ($1, 'compras@papelaria.wise')", [PESSOA]);
  await q.sql(`insert into public.perfis (id, nome, email, papel, parceiro_id, is_responsavel_parceiro, ativo)
    values ($1, 'Papelaria Cliente', 'compras@papelaria.wise', 'parceiro', $2, true, true)`, [PESSOA, CLIENTE]);
}

describe("Cliente da Wise no programa de parceiros", () => {
  it("entra como parceiro comercial, sem o Select, e continua marcado como cliente", () =>
    transacao(async (q) => {
      await cliente(q);
      expect(await q.um("select tipo_parceria, cliente_grupo, select_desde, data_assinatura from public.parceiros where id = $1", [CLIENTE]))
        .toEqual({ tipo_parceria: "comercial", cliente_grupo: true, select_desde: null, data_assinatura: null });
      await q.como(PESSOA);
      expect((await q.um("select public.acesso_comunidade() a")).a).toMatchObject({ parceiro_programa: true, cliente_grupo: true, ver_condicoes: true, nivel: null });
    }));

  it("a empresa que vira cliente depois também entra no programa; a que veio pelo link de um parceiro, não", () =>
    transacao(async (q) => {
      await q.sistema();
      const nova = (id: string, origem: string | null) => q.sql(`insert into public.parceiros (id, nome_fantasia, tipo_parceria, origem, parceiro_origem_id) values ($1, 'Empresa', 'cliente', 'comunidade', $2)`, [id, origem]);
      await nova(CLIENTE, null);
      expect((await q.um("select tipo_parceria t from public.parceiros where id = $1", [CLIENTE])).t).toBe("cliente");
      await q.sql("update public.parceiros set cliente_grupo = true where id = $1", [CLIENTE]);
      expect((await q.um("select tipo_parceria t from public.parceiros where id = $1", [CLIENTE])).t).toBe("comercial");
      const doLink = CLIENTE.replace(/d1$/, "d2");
      await nova(doLink, P.A);
      await q.sql("update public.parceiros set cliente_grupo = true where id = $1", [doLink]);
      expect((await q.um("select tipo_parceria t from public.parceiros where id = $1", [doLink])).t).toBe("cliente");
    }));

  it("o link de afiliado só sai depois dos termos e da prova", () =>
    transacao(async (q) => {
      await cliente(q);
      await q.como(PESSOA);
      expect(await q.falha(`select public.garantir_link_cliente('${CLIENTE}')`)).toMatch(/aceitaram os termos/);
      await q.sistema();
      await q.sql("update public.parceiros set data_assinatura = public.hoje() where id = $1", [CLIENTE]);
      await q.como(PESSOA);
      expect(await q.falha(`select public.garantir_link_cliente('${CLIENTE}')`)).toMatch(/passe na prova/);
    }));

  it("não conta como prospecção no funil antes de aceitar os termos", () =>
    transacao(async (q) => {
      const conta = async () => {
        await q.como(U.admin);
        return JSON.stringify((await q.um("select public.resultados_painel(public.hoje() - 90, public.hoje()) r")).r.funil_parceiros);
      };
      const antes = await conta();
      await cliente(q);
      expect(await conta()).toBe(antes);
    }));

  it("o aviso de mudança de etapa leva à contratação, e a empresa que concorre traz a página dela", () =>
    transacao(async (q) => {
      await cliente(q);
      await q.como(U.consultor);
      const id = (await q.um(`insert into public.pedidos_rfp (titulo, cliente_nome, cliente_parceiro_id, empresa_grupo_id, necessidade)
        values ('CRM para a Papelaria', 'Papelaria Cliente', $1, (select id from public.empresas_grupo where codigo = 'wise'), 'Um CRM') returning id`, [CLIENTE])).id;
      await q.sql("insert into public.rfp_participantes (pedido_id, parceiro_id, nome, ordem) values ($1, $2, 'Parceiro Alfa', 1)", [id, P.A]);
      await q.sql("update public.pedidos_rfp set etapa = 'convites' where id = $1", [id]);
      await q.sistema();
      const aviso = await q.um("select mensagem, link from public.notificacoes where usuario_id = $1 and tipo = 'rfp_etapa'", [PESSOA]);
      expect(aviso.link).toBe(`/parceiro/contratacoes/${id}`);
      expect(aviso.mensagem).not.toContain("RFP");
      const visivel = (await q.um("select public.na_comunidade(p) v from public.parceiros p where id = $1", [P.A])).v;
      await q.como(PESSOA);
      expect((await q.um("select public.rfp_do_portal() r")).r.como_cliente[0].participantes[0].pagina).toBe(visivel ? P.A : null);
    }));
});

describe("Pessoa de cada conta", () => {
  it("conta com o nome da empresa pede a pessoa; conta com nome de gente já tem", () =>
    transacao(async (q) => {
      await cliente(q);
      await q.como(PESSOA);
      const ler = async () => (await q.um("select public.contas_da_empresa() c")).c[0];
      expect((await ler()).pessoa).toBeNull();
      await q.sql("select public.definir_pessoa_da_conta($1, '  Ana   Prado ', 'Compras')", [PESSOA]);
      expect(await ler()).toMatchObject({ pessoa: "Ana Prado", cargo: "Compras" });
      expect(await q.falha(`select public.definir_pessoa_da_conta('${PESSOA}', 'A')`)).toMatch(/Escreva o nome/);
      await q.sistema();
      expect((await q.um("select public.pessoa_da_conta('Marina Lopes', null, 'Papelaria Cliente') p")).p).toBe("Marina Lopes");
    }));
  it("ninguém muda a pessoa da conta de outra empresa", () =>
    transacao(async (q) => {
      await cliente(q);
      await q.como(U.parceiroA);
      expect(await q.falha(`select public.definir_pessoa_da_conta('${PESSOA}', 'Outra Pessoa')`)).toMatch(/Sem permissão/);
    }));
});
