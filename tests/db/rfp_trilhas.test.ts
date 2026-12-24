// Migração 66 (09/12/2026): a trilha de cada fornecedor no RFP. Cada um anda no próprio ritmo; o consultor registra o que
// o cliente contou, com a data em que aconteceu, e a última notícia mostra sobre quem perguntar.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

const CLIENTE = "20000000-0000-4000-a000-0000000000c1";
const USUARIO_CLIENTE = "00000000-0000-4000-a000-0000000000c1";

// Empresa cliente da Wise com um usuário, o pedido aberto pelo consultor e três fornecedores (dois parceiros e o produto da Tríade)
async function montar(q: Q) {
  await q.sistema();
  // Sem etiqueta, a empresa cairia na venda simples, que não tem demonstração (migração 99)
  await q.sql("update public.parceiros set processo_venda = 'sistema' where id in ($1, $2)", [P.A, P.B]);
  const emp = (await q.sql("select codigo, id from public.empresas_grupo")).reduce((a: any, r: any) => ({ ...a, [r.codigo]: r.id }), {});
  await q.sql(
    `insert into public.parceiros (id, nome_fantasia, tipo_parceria, origem, cliente_grupo, empresa_grupo_cliente_id, consultor_cliente_id)
     values ($1, 'Papelaria Cliente', 'cliente', 'cliente_grupo', true, $2, $3)`, [CLIENTE, emp.wise, U.consultor]);
  await q.sql("insert into auth.users (id, email) values ($1, 'cliente@teste.wise')", [USUARIO_CLIENTE]);
  await q.sql("insert into public.perfis (id, nome, email, papel, parceiro_id, ativo) values ($1, 'Cliente Teste', 'cliente@teste.wise', 'parceiro', $2, true)",
    [USUARIO_CLIENTE, CLIENTE]);
  await q.como(U.consultor);
  const id = (await q.um(
    `insert into public.pedidos_rfp (titulo, cliente_nome, cliente_parceiro_id, empresa_grupo_id, necessidade, requisitos, investimento)
     values ('CRM para a Papelaria', 'Papelaria Cliente', $1, $2, 'Um CRM para as duas vendedoras', '[{"titulo":"Um lugar só","texto":"Contatos e vendas no mesmo sistema"}]', 'Até R$ 600 por mês')
     returning id`, [CLIENTE, emp.wise])).id as string;
  await q.sql(
    `insert into public.rfp_participantes (pedido_id, parceiro_id, empresa_grupo_id, nome, solucao, nota_interna, ordem) values
      ($1, $2, null, 'Parceiro Alfa', 'CRM do Alfa', 'Preço alto', 1),
      ($1, $3, null, 'Parceiro Beta', 'CRM do Beta', 'Boa demonstração', 2),
      ($1, null, $4, 'Tríade OS', 'CRM do Grupo Tríade', 'Produto do grupo', 3)`, [id, P.A, P.B, emp.triade]);
  return id;
}

const participante = async (q: Q, pedido: string, nome: string) =>
  (await q.um("select id from public.rfp_participantes where pedido_id = $1 and nome = $2", [pedido, nome])).id as string;
const dias = (n: number) => `now() - interval '${n} days'`;

describe("Trilha dos fornecedores no RFP", () => {
  it("cada fornecedor guarda as próprias datas e a situação sai do marco mais recente", () =>
    transacao(async (q) => {
      const id = await montar(q);
      const alfa = await participante(q, id, "Parceiro Alfa");
      const beta = await participante(q, id, "Parceiro Beta");
      await q.como(U.consultor);
      await q.sql(`select public.rfp_registrar_andamento($1, 'reuniao', ${dias(5)}, 'Gostaram da conversa', true)`, [alfa]);
      await q.sql(`select public.rfp_registrar_andamento($1, 'proposta', ${dias(2)}, null, true, 'R$ 500 por mês')`, [alfa]);
      await q.sql(`select public.rfp_registrar_andamento($1, 'demonstracao_agendada', now() + interval '3 days', null, true)`, [beta]);
      await q.sistema();
      const a = await q.um("select situacao, reuniao_em is not null r, proposta_em, proposta_valor, now() - noticia_em < interval '1 minute' recente from public.rfp_participantes where id = $1", [alfa]);
      expect(a).toMatchObject({ situacao: "proposta", r: true, proposta_valor: "R$ 500 por mês", recente: true });
      const b = await q.um("select situacao, demonstracao_em > now() futura from public.rfp_participantes where id = $1", [beta]);
      expect(b).toMatchObject({ situacao: "convidado", futura: true });
      // demonstração feita depois da proposta: a situação passa a ser a demonstração
      await q.como(U.consultor);
      await q.sql(`select public.rfp_registrar_andamento($1, 'demonstracao', ${dias(1)}, null, true)`, [alfa]);
      expect((await q.um("select situacao from public.rfp_participantes where id = $1", [alfa])).situacao).toBe("demonstracao");
      // linha do tempo do fornecedor: um registro por andamento, com a data em que aconteceu, sem registro duplicado de situação
      const h = await q.sql("select tipo, titulo, texto, data < now() - interval '4 days' antigo from public.rfp_historico where participante_id = $1 order by data", [alfa]);
      expect(h.map((x) => x.titulo)).toEqual(["Parceiro Alfa: conversou com o cliente", "Parceiro Alfa: proposta enviada (R$ 500 por mês)",
        "Parceiro Alfa: demonstração feita", "Parceiro Alfa entrou no RFP"]);
      expect(h[0]).toMatchObject({ tipo: "reuniao", texto: "Gostaram da conversa", antigo: true });
    }));

  it("decisão e notícia: resultado com data, o cliente vê a trilha de todos e o fornecedor só a própria", () =>
    transacao(async (q) => {
      const id = await montar(q);
      const alfa = await participante(q, id, "Parceiro Alfa");
      const beta = await participante(q, id, "Parceiro Beta");
      await q.como(U.consultor);
      await q.sql(`select public.rfp_registrar_andamento($1, 'desistiu', ${dias(3)}, 'Achou o porte pequeno', false)`, [beta]);
      await q.sql(`select public.rfp_registrar_andamento($1, 'noticia', ${dias(0)}, 'O cliente vai ver a demonstração semana que vem', true)`, [alfa]);
      await q.falha(`select public.rfp_registrar_andamento($1, 'noticia', now(), '', true)`, [alfa]);
      await q.sistema();
      const b = await q.um("select situacao, resultado_em = (now() - interval '3 days')::date mesmo_dia from public.rfp_participantes where id = $1", [beta]);
      expect(b).toMatchObject({ situacao: "desistiu", mesmo_dia: true });
      // o parceiro Beta foi avisado da mudança da própria situação
      expect(await q.sql("select 1 from public.notificacoes where usuario_id = $1 and tipo = 'rfp_situacao'", [U.parceiroB])).toHaveLength(1);

      await q.como(USUARIO_CLIENTE);
      const cli = (await q.um("select public.rfp_do_portal() r")).r.como_cliente[0];
      const pb = cli.participantes.find((p: any) => p.nome === "Parceiro Beta");
      expect(pb).toMatchObject({ situacao: "desistiu" });
      expect(pb).toHaveProperty("convite_em");
      // o registro marcado como interno não aparece para o cliente; a notícia visível aparece ligada ao fornecedor
      expect(JSON.stringify(cli.historico)).not.toMatch(/Achou o porte pequeno/);
      expect(cli.historico.find((h: any) => h.titulo === "Parceiro Alfa: notícia do cliente")).toMatchObject({ participante_id: alfa });

      await q.como(U.parceiroA);
      const f = (await q.um("select public.rfp_do_portal() r")).r.como_fornecedor[0];
      expect(f.minha).toHaveProperty("convite_em");
      expect(JSON.stringify(f)).not.toMatch(/Parceiro Beta|notícia do cliente|historico/);
    }));

  it("só a Gestão e o consultor do pedido registram, sem data futura e só fornecedor do próprio pedido", () =>
    transacao(async (q) => {
      const id = await montar(q);
      const alfa = await participante(q, id, "Parceiro Alfa");
      for (const quem of [U.comercial, U.consultor2, U.parceiroA]) {
        await q.como(quem);
        expect(await q.falha(`select public.rfp_registrar_andamento($1, 'reuniao', now(), null, true)`, [alfa])).toMatch(/Só a Gestão/);
      }
      await q.como(U.consultor);
      expect(await q.falha(`select public.rfp_registrar_andamento($1, 'proposta', now() + interval '2 days', null, true)`, [alfa])).toMatch(/futuro/);
      expect(await q.falha(`select public.rfp_registrar_andamento($1, 'demonstracao_agendada', now() - interval '2 days', null, true)`, [alfa])).toMatch(/data futura/);
      await q.como(U.parcerias);
      await q.sql(`select public.rfp_registrar_andamento($1, 'finalista', now(), null, true)`, [alfa]);
      // registro manual no histórico não pode apontar para fornecedor de outro pedido
      await q.sistema();
      const outro = (await q.um(
        `insert into public.pedidos_rfp (titulo, cliente_nome, consultor_id, empresa_grupo_id, necessidade)
         select 'Outro', 'Outro cliente', $1, id, 'ERP' from public.empresas_grupo where codigo = 'wise' returning id`, [U.consultor])).id;
      expect(await q.falha("insert into public.rfp_historico (pedido_id, participante_id, tipo, titulo) values ($1, $2, 'nota', 'x')", [outro, alfa]))
        .toMatch(/não faz parte deste RFP/);
    }));
});
