// Migração 65 (09/12/2026): RFP em funil. A Wise vê tudo, o cliente vê o pedido inteiro, o parceiro só a própria participação.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

const CLIENTE = "20000000-0000-4000-a000-0000000000c1";
const USUARIO_CLIENTE = "00000000-0000-4000-a000-0000000000c1";

// Empresa cliente da Wise com um usuário, o pedido aberto pelo consultor e três fornecedores (dois parceiros e o produto da Tríade)
async function montar(q: Q) {
  await q.sistema();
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

describe("RFP em funil", () => {
  it("o pedido nasce com histórico e a tarefa do consultor na etapa", () =>
    transacao(async (q) => {
      const id = await montar(q);
      await q.sistema();
      const t = await q.sql("select titulo, responsavel_id, tipo, link, parceiro_id from public.tarefas where pedido_rfp_id = $1 and status = 'a_fazer'", [id]);
      expect(t).toHaveLength(1);
      expect(t[0]).toMatchObject({ titulo: "Levantar os requisitos do RFP de Papelaria Cliente", responsavel_id: U.consultor, tipo: "rfp", link: `/app/rfp/${id}`, parceiro_id: CLIENTE });
      const h = await q.sql("select titulo from public.rfp_historico where pedido_id = $1 order by created_at", [id]);
      expect(h.map((x) => x.titulo)).toEqual(expect.arrayContaining(["Pedido aberto em Levantamento", "Parceiro Alfa entrou no RFP", "Tríade OS entrou no RFP"]));
      // os dois parceiros foram avisados do convite
      const avisos = await q.sql("select usuario_id from public.notificacoes where tipo = 'rfp_convite'");
      expect(avisos.map((a) => a.usuario_id)).toEqual(expect.arrayContaining([U.parceiroA, U.parceiroA2, U.parceiroB]));
    }));

  it("o cliente vê o pedido e todos os participantes, sem a nota interna, e não lê as tabelas", () =>
    transacao(async (q) => {
      await montar(q);
      await q.como(USUARIO_CLIENTE);
      const r = (await q.um("select public.rfp_do_portal() r")).r;
      expect(r.como_fornecedor).toEqual([]);
      expect(r.como_cliente).toHaveLength(1);
      const pedido = r.como_cliente[0];
      expect(pedido).toMatchObject({ titulo: "CRM para a Papelaria", etapa: "levantamento", investimento: "Até R$ 600 por mês" });
      expect(pedido.participantes.map((p: any) => p.nome)).toEqual(["Parceiro Alfa", "Parceiro Beta", "Tríade OS"]);
      // A empresa do grupo, sem ficha própria, aparece com a logo da Tríade (migração 102)
      expect(pedido.participantes[2].logo_caminho).toMatch(/^\/comunidade\/.+\/logo\.png$/);
      expect(JSON.stringify(pedido)).not.toMatch(/nota_interna|Preço alto|Boa demonstração/);
      expect(await q.sql("select id from public.pedidos_rfp")).toHaveLength(0);
      expect(await q.sql("select id from public.rfp_participantes")).toHaveLength(0);
      expect(await q.sql("select id from public.rfp_historico")).toHaveLength(0);
      expect((await q.um("select public.rfp_tem_portal() t")).t).toBe(true);
    }));

  it("o parceiro vê só a própria participação e nunca os concorrentes", () =>
    transacao(async (q) => {
      await montar(q);
      await q.como(U.parceiroA);
      const a = (await q.um("select public.rfp_do_portal() r")).r;
      expect(a.como_cliente).toEqual([]);
      expect(a.como_fornecedor).toHaveLength(1);
      expect(a.como_fornecedor[0]).toMatchObject({ cliente: "Papelaria Cliente", minha: { nome: "Parceiro Alfa", situacao: "convidado" } });
      expect(JSON.stringify(a)).not.toMatch(/Parceiro Beta|Tríade OS|Preço alto|participantes/);
      expect(await q.sql("select id from public.rfp_participantes")).toHaveLength(0);
      expect(await q.falha("insert into public.pedidos_rfp (cliente_nome, empresa_grupo_id, necessidade, consultor_id) select 'X', id, 'Y', $1 from public.empresas_grupo limit 1", [U.parceiroA]))
        .toMatch(/row-level security/i);
      await q.como(U.parceiroB);
      const b = (await q.um("select public.rfp_do_portal() r")).r;
      expect(JSON.stringify(b)).not.toMatch(/Parceiro Alfa|Tríade OS/);
      // empresa fora do RFP não vê nada
      await q.como(U.financeiro);
      expect(await q.sql("select id from public.pedidos_rfp")).toHaveLength(0);
    }));

  it("mudar de etapa fecha a tarefa anterior, abre a nova, registra e avisa o cliente", () =>
    transacao(async (q) => {
      const id = await montar(q);
      await q.como(U.consultor);
      await q.sql("update public.pedidos_rfp set etapa = 'convites' where id = $1", [id]);
      await q.sistema();
      const abertas = await q.sql("select titulo from public.tarefas where pedido_rfp_id = $1 and status = 'a_fazer'", [id]);
      expect(abertas.map((t) => t.titulo)).toEqual(["Convidar os fornecedores do RFP de Papelaria Cliente"]);
      expect((await q.um("select count(*)::int n from public.tarefas where pedido_rfp_id = $1 and status = 'feito' and resolvida_pela_regra", [id])).n).toBe(1);
      expect(await q.sql("select 1 from public.rfp_historico where pedido_id = $1 and titulo = 'Etapa: Levantamento para Convites' and visivel_cliente", [id])).toHaveLength(1);
      expect(await q.sql("select 1 from public.notificacoes where usuario_id = $1 and tipo = 'rfp_etapa'", [USUARIO_CLIENTE])).toHaveLength(1);
      expect(await q.falha("update public.pedidos_rfp set etapa = 'cancelado' where id = $1", [id])).toMatch(/por que o RFP foi cancelado/);
      // O restante do time só acompanha: comercial e outro consultor leem, mas não mudam etapa, fornecedores nem histórico
      for (const quem of [U.comercial, U.consultor2]) {
        await q.como(quem);
        expect(await q.sql("select 1 from public.pedidos_rfp where id = $1", [id])).toHaveLength(1);
        expect(await q.sql("update public.pedidos_rfp set etapa = 'avaliacao' where id = $1 returning id", [id])).toHaveLength(0);
        expect(await q.sql("update public.rfp_participantes set situacao = 'finalista' where pedido_id = $1 returning id", [id])).toHaveLength(0);
        await q.falha("insert into public.rfp_historico (pedido_id, tipo, titulo) values ($1, 'nota', 'x')", [id]);
        await q.falha("insert into public.rfp_participantes (pedido_id, parceiro_id, nome) values ($1, $2, 'Outro')", [id, P.C]);
      }
    }));

  it("contratado: quem não foi escolhido sai e nasce a tarefa de registrar a venda do parceiro", () =>
    transacao(async (q) => {
      const id = await montar(q);
      await q.como(U.consultor);
      await q.sql("update public.rfp_participantes set situacao = 'escolhido' where pedido_id = $1 and parceiro_id = $2", [id, P.A]);
      await q.sql("update public.pedidos_rfp set etapa = 'contratado' where id = $1", [id]);
      await q.sistema();
      const s = await q.sql("select nome, situacao from public.rfp_participantes where pedido_id = $1 order by ordem", [id]);
      expect(s).toEqual([{ nome: "Parceiro Alfa", situacao: "escolhido" }, { nome: "Parceiro Beta", situacao: "nao_escolhido" }, { nome: "Tríade OS", situacao: "nao_escolhido" }]);
      const t = await q.sql("select titulo from public.tarefas where pedido_rfp_id = $1 and status = 'a_fazer'", [id]);
      expect(t.map((x) => x.titulo)).toEqual(["Registrar a venda de Parceiro Alfa para Papelaria Cliente em Para os parceiros"]);
      await q.como(U.parceiroB);
      const b = (await q.um("select public.rfp_do_portal() r")).r;
      expect(b.como_fornecedor[0].minha.situacao).toBe("nao_escolhido");
      expect(JSON.stringify(b)).not.toMatch(/Parceiro Alfa/);
    }));

  it("carga de dados com wise.rfp_sem_aviso não avisa ninguém", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("set local wise.rfp_sem_aviso = 'on'");
      await montar(q);
      await q.sistema();
      expect((await q.um("select count(*)::int n from public.notificacoes where tipo like 'rfp%'")).n).toBe(0);
    }));
});
