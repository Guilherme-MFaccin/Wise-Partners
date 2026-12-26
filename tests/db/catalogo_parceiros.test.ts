// Catálogo de parceiros (FO-19, 22/11/2026): quem vê, quem oferece, validação pela Wise, pedidos e nível que sobe sozinho
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao } from "./ajuda";

beforeAll(prepararDados);

const OFERTA = (pid: string, estado = "em_validacao") => `insert into public.ofertas_hub (parceiro_id, titulo, descricao, condicao, estado)
  values ('${pid}', 'Implantação de CRM', 'CRM implantado em 30 dias com treinamento.', '20% de desconto', '${estado}') returning id`;
const nivel = (pid: string, n: string) => `update public.parceiros set nivel = '${n}', nivel_ajuste_motivo = 'Teste do catálogo',
  data_assinatura = coalesce(data_assinatura, public.hoje() - 30) where id = '${pid}'`;

describe("Quem vê e quem oferece", () => {
  it("Elite oferece e a oferta entra no ar na hora (29/11/2026); Select vê a vitrine sem a condição; Premium vê", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql(nivel(P.A, "A"));
      await q.sql(nivel(P.B, "C"));
      await q.como(U.parceiroA);
      const oferta = (await q.um(OFERTA(P.A))).id;
      expect((await q.um(`select estado from public.ofertas_hub where id = '${oferta}'`)).estado).toBe("publicada");
      await q.como(U.parceiroB);
      // Select vê a vitrine (empresa e oferta), sem a condição
      expect(await q.sql("select titulo, condicao, liberada from public.catalogo_hub()")).toEqual([{ titulo: "Implantação de CRM", condicao: null, liberada: false }]);
      await q.sistema();
      await q.sql(nivel(P.B, "B"));
      await q.como(U.parceiroB);
      expect((await q.sql("select titulo from public.catalogo_hub()")).map((r: any) => r.titulo)).toContain("Implantação de CRM");
      // Desde 28/11/2026 toda empresa da Comunidade publica ofertas especiais; desde 29/11/2026 sem passar pela Wise
      await q.sql(OFERTA(P.B));
    }));

  it("editar o texto de uma oferta publicada mantém a oferta no ar (29/11/2026)", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql(nivel(P.A, "A"));
      await q.como(U.parcerias);
      const oferta = (await q.um(OFERTA(P.A, "publicada"))).id;
      await q.como(U.parceiroA);
      await q.sql(`update public.ofertas_hub set condicao = '30% de desconto' where id = '${oferta}'`);
      expect((await q.um(`select estado from public.ofertas_hub where id = '${oferta}'`)).estado).toBe("publicada");
    }));
});

describe("Empresa cliente do grupo", () => {
  it("o consultor cadastra; a empresa vê e oferece; o comercial também cadastra; o parceiro não", () =>
    transacao(async (q) => {
      await q.como(U.consultor);
      const grupo = (await q.um("select id from public.empresas_grupo where codigo = 'triade'")).id;
      const id = (await q.um(`select public.cadastrar_cliente_grupo('{"nome": "Metalúrgica Teste", "cnpj": "11.222.333/0001-81", "empresa_grupo_id": "${grupo}"}'::jsonb) id`)).id;
      expect(await q.um(`select tipo_parceria, cliente_grupo from public.parceiros where id = '${id}'`)).toMatchObject({ tipo_parceria: "comercial", cliente_grupo: true });
      expect(await q.um(`select public.pode_ver_catalogo('${id}') v, public.pode_ofertar('${id}') o`)).toMatchObject({ v: true, o: true });
      await q.como(U.parceiroA);
      await q.falha(`select public.cadastrar_cliente_grupo('{"nome": "X", "cnpj": "45723174000110", "empresa_grupo_id": "${grupo}"}'::jsonb)`);
    }));
});

describe("Pedidos", () => {
  it("o pedido sai com protocolo; só a Wise vê o contato e marca se fechou", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql(nivel(P.A, "A"));
      await q.sql(nivel(P.B, "B"));
      await q.como(U.parcerias);
      const oferta = (await q.um(OFERTA(P.A, "publicada"))).id;
      await q.como(U.parceiroB);
      const prot = (await q.um(`select public.pedir_condicao('${oferta}', 'Queremos começar') p`)).p;
      expect(prot).toMatch(/^WP-\d{4}-\d{5}$/);
      const pedido = (await q.um(`select id from public.pedidos_hub where protocolo = '${prot}'`)).id;
      // A empresa da oferta não vê o interesse nem o contato: quem conduz é a Wise (migração 103)
      await q.como(U.parceiroA);
      expect(await q.sql(`select * from public.contato_do_pedido('${pedido}')`)).toEqual([]);
      await q.falha(`select public.marcar_pedido('${pedido}', 'fechado')`);
      await q.como(U.consultor);
      expect((await q.sql(`select * from public.contato_do_pedido('${pedido}')`)).length).toBe(1);
      await q.como(U.parcerias);
      await q.sql(`select public.marcar_pedido('${pedido}', 'fechado')`);
      await q.como(U.parceiroB);
      await q.falha(`select public.marcar_pedido('${pedido}', 'nao_avancou')`);
      expect(await q.sql(`select * from public.contato_do_pedido('${pedido}')`)).toEqual([]);
      await q.falha(`select public.pedir_condicao('${oferta}')`.replace(oferta, "00000000-0000-0000-0000-000000000000"));
    }));
});

describe("Nível que sobe sozinho", () => {
  it("diagnóstico e indicação conferem a regra de 13/12/2026: um indicado que já teve reunião leva a Premium, não a Elite", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql(nivel(P.A, "C"));
      const c = (await q.um(`insert into public.cadastros_cliente (parceiro_id, nome, email, whatsapp, empresa, cnpj, cargo, faturamento_faixa, vendedores,
        segmento, desafio, privacidade_versao, icp, caminho, chave) values ('${P.A}', 'Rui', 'r@x.com', '44999990000', 'Cliente', '11222333000181', 'Diretor',
        '250k_500k', 5, 'Indústria', 'Vender', 'v1', true, 'agenda', 'k') returning id`)).id;
      await q.sql(`update public.cadastros_cliente set status = 'diagnostico_feito' where id = '${c}'`);
      // Alfa tem uma indicação fechada com a Wise (reunião feita, um contrato): cumpre o Premium, mas o Elite pede 5 contratos
      const r = (await q.um(`select public.resultado_nivel('${P.A}') r`)).r;
      expect(r.reunioes_wise).toBeGreaterThan(0);
      expect(r.contratos_wise).toBeLessThan(5);
      expect((await q.um(`select nivel from public.parceiros where id = '${P.A}'`)).nivel).toBe("B");
    }));
});
