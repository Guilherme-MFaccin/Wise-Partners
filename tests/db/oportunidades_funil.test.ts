// Migração 62 (07/12/2026): Oportunidades em dois funis, tarefa por etapa, follow-up, nutrição, ficha, histórico e conversas com possíveis clientes.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao } from "./ajuda";

beforeAll(prepararDados);

async function oportunidade(q: any, sentido: string, razao: string, parceiro = P.A) {
  await q.sistema();
  const emp = await q.um("select id from public.empresas_grupo where codigo = 'wise'");
  const cli = await q.um("insert into public.clientes (razao_social) values ($1) returning id", [razao]);
  return (await q.um(`insert into public.indicacoes (sentido, parceiro_id, empresa_grupo_id, cliente_id, origem, responsavel_id)
    values ($1, $2, $3, $4, 'reuniao', $5) returning id`, [sentido, parceiro, emp.id, cli.id, U.parcerias])).id as string;
}

const abertas = (q: any, id: string) =>
  q.sql("select titulo, tipo, prazo::text, responsavel_id from public.tarefas where indicacao_id = $1 and status not in ('feito','cancelada') order by created_at", [id]);

describe("Funil para a Wise fechar", () => {
  it("cada etapa gera a próxima tarefa do closer e fecha a anterior", () =>
    transacao(async (q) => {
      const id = await oportunidade(q, "parceiro_para_grupo", "Clínica Sorriso");
      let t = await abertas(q, id);
      expect(t).toHaveLength(1);
      expect(t[0]).toMatchObject({ titulo: "Fazer o primeiro contato com Clínica Sorriso", tipo: "oportunidade", responsavel_id: U.parcerias });

      await q.como(U.parcerias);
      await q.sql("update public.indicacoes set etapa = 'em_contato' where id = $1", [id]);
      t = await abertas(q, id);
      expect(t.map((x: any) => x.titulo)).toEqual(["Agendar a reunião de diagnóstico com Clínica Sorriso"]);

      await q.sql("update public.indicacoes set etapa = 'reuniao', data_reuniao = public.hoje() + 3 where id = $1", [id]);
      t = await abertas(q, id);
      expect(t[0].titulo).toBe("Conduzir a reunião de diagnóstico com Clínica Sorriso");
      expect(t[0].prazo).toBe((await q.um("select (public.hoje() + 3)::text d")).d);

      await q.sql("update public.indicacoes set etapa = 'negociacao' where id = $1", [id]);
      t = await abertas(q, id);
      expect(t.map((x: any) => x.titulo)).toEqual(["Conduzir a negociação com Clínica Sorriso"]);
      const h = await q.sql("select tipo, titulo from public.oportunidade_historico where indicacao_id = $1 and tipo = 'etapa' order by data", [id]);
      expect(h.map((x: any) => x.titulo)).toContain("Etapa: Reunião para Negociação");

      await q.sql("update public.indicacoes set etapa = 'perdida', motivo_perda = 'Sem orçamento este ano' where id = $1", [id]);
      expect(await abertas(q, id)).toHaveLength(0);
      expect((await q.um("select resumo from public.oportunidade_historico where indicacao_id = $1 and titulo like '%Perdida'", [id])).resumo).toBe("Sem orçamento este ano");
    }));

  it("concluir a tarefa sem mudar de etapa gera o follow-up; concluir a reunião gera a proposta", () =>
    transacao(async (q) => {
      const id = await oportunidade(q, "parceiro_para_grupo", "Clínica Dente");
      await q.como(U.parcerias);
      await q.sql("update public.indicacoes set etapa = 'proposta' where id = $1", [id]);
      let t = await q.um("select id from public.tarefas where indicacao_id = $1 and status = 'a_fazer'", [id]);
      await q.sql("update public.tarefas set status = 'feito' where id = $1", [t.id]);
      let a = await abertas(q, id);
      expect(a).toHaveLength(1);
      expect(a[0]).toMatchObject({ titulo: "Fazer o follow-up com Clínica Dente", tipo: "oportunidade_followup" });
      expect((await q.um("select count(*)::int n from public.oportunidade_historico where indicacao_id = $1 and tipo = 'tarefa'", [id])).n).toBe(1);

      await q.sql("update public.indicacoes set etapa = 'reuniao', data_reuniao = public.hoje() where id = $1", [id]);
      t = await q.um("select id from public.tarefas where indicacao_id = $1 and status = 'a_fazer'", [id]);
      await q.sql("update public.tarefas set status = 'feito' where id = $1", [t.id]);
      a = await abertas(q, id);
      expect(a.map((x: any) => x.titulo)).toEqual(["Enviar o plano de ação e a proposta para Clínica Dente"]);
    }));

  it("nutrição gera tarefa na data e, concluída, agenda o próximo contato", () =>
    transacao(async (q) => {
      const id = await oportunidade(q, "parceiro_para_grupo", "Clínica Nutrida");
      await q.como(U.parcerias);
      await q.sql("update public.indicacoes set etapa = 'nutricao' where id = $1", [id]);
      const i = await q.um("select nutricao_ate::text, (public.hoje() + 30)::text esperado from public.indicacoes where id = $1", [id]);
      expect(i.nutricao_ate).toBe(i.esperado);
      const t = await q.um("select id, titulo from public.tarefas where indicacao_id = $1 and status = 'a_fazer'", [id]);
      expect(t.titulo).toBe("Retomar o contato com Clínica Nutrida (nutrição)");
      await q.sql("update public.tarefas set status = 'feito' where id = $1", [t.id]);
      expect((await q.um("select nutricao_ate - public.hoje() d from public.indicacoes where id = $1", [id])).d).toBe(15);
      expect(await abertas(q, id)).toHaveLength(1);
      await q.sql("update public.indicacoes set etapa = 'proposta' where id = $1", [id]);
      expect((await q.um("select nutricao_ate from public.indicacoes where id = $1", [id])).nutricao_ate).toBeNull();
    }));
});

describe("Funil para os parceiros", () => {
  it("as tarefas são de acompanhar o parceiro no grupo", () =>
    transacao(async (q) => {
      const id = await oportunidade(q, "grupo_para_parceiro", "Indústria Norte", P.B);
      expect((await abertas(q, id))[0].titulo).toMatch(/^Apresentar Indústria Norte a .+ no grupo$/);
      await q.como(U.parcerias);
      await q.sql("update public.indicacoes set etapa = 'proposta' where id = $1", [id]);
      expect((await abertas(q, id))[0].titulo).toMatch(/^Acompanhar a proposta de .+ para Indústria Norte$/);
    }));
});

describe("Ficha, histórico e conversas", () => {
  it("só a equipe interna vê a ficha e o histórico; o parceiro não", () =>
    transacao(async (q) => {
      const id = await oportunidade(q, "parceiro_para_grupo", "Cliente Sigiloso");
      await q.como(U.parcerias);
      await q.sql("insert into public.oportunidades_ficha (indicacao_id, resumo, ficha) values ($1, 'Três clínicas', '{\"segmento\":\"Odontologia\"}')", [id]);
      await q.sql("insert into public.oportunidade_historico (indicacao_id, tipo, titulo, anexos) values ($1, 'reuniao_presencial', 'Diagnóstico', '[{\"caminho\":\"oportunidades/x.pdf\",\"nome\":\"x.pdf\"}]')", [id]);
      expect(await q.falha("insert into public.oportunidade_historico (indicacao_id, tipo, titulo) values ($1, 'nota', $2)", [id, "Nota " + String.fromCharCode(8212) + " ruim"])).toBeTruthy();
      await q.como(U.parceiroA);
      expect((await q.um("select count(*)::int n from public.oportunidades_ficha where indicacao_id = $1", [id])).n).toBe(0);
      expect((await q.um("select count(*)::int n from public.oportunidade_historico where indicacao_id = $1", [id])).n).toBe(0);
      expect((await q.um("select count(*)::int n from public.indicacoes where id = $1", [id])).n).toBe(1);
    }));

  it("ligar a conversa à oportunidade a põe em Possíveis clientes e ativa o recebimento", () =>
    transacao(async (q) => {
      const id = await oportunidade(q, "parceiro_para_grupo", "Odonto Teste");
      await q.sql("insert into public.whatsapp_grupos (jid, nome, tipo, ativo) values ('120363000000000001@g.us', 'Odonto Teste e Wise', 'grupo', false)");
      await q.como(U.parceiroA);
      expect(await q.falha("select public.whatsapp_ligar_oportunidade('120363000000000001@g.us', $1)", [id])).toMatch(/Gestão/);
      await q.como(U.parcerias);
      await q.sql("select public.whatsapp_ligar_oportunidade('120363000000000001@g.us', $1)", [id]);
      const c = await q.um("select situacao, indicacao_id, oportunidade_cliente from public.mensageria_conversas() where jid = '120363000000000001@g.us'");
      expect(c).toMatchObject({ situacao: "cliente", indicacao_id: id, oportunidade_cliente: "Odonto Teste" });
      await q.sql("select public.whatsapp_desligar_oportunidade('120363000000000001@g.us')");
      expect((await q.um("select situacao, indicacao_id from public.whatsapp_grupos where jid = '120363000000000001@g.us'"))).toMatchObject({ situacao: "triagem", indicacao_id: null });
    }));

  it("cadastro pelo link do parceiro vira oportunidade uma vez só, na etapa certa", () =>
    transacao(async (q) => {
      await q.sistema();
      const c = await q.um(`insert into public.cadastros_cliente (parceiro_id, nome, email, whatsapp, empresa, cnpj, cargo, faturamento_faixa, vendedores,
        segmento, desafio, privacidade_versao, icp, caminho, chave, status) values ($1, 'Rui', 'rui@x.com', '44999990000', 'Cadastro Link SA', '11222333000181',
        'Diretor', '250k_500k', 5, 'Indústria', 'Vender mais', 'v1', true, 'agenda', 'k', 'diagnostico_feito') returning id`, [P.A]);
      await q.como(U.parcerias);
      const a = (await q.um("select public.oportunidade_do_cadastro($1) id", [c.id])).id;
      const b = (await q.um("select public.oportunidade_do_cadastro($1) id", [c.id])).id;
      expect(a).toBe(b);
      expect(await q.um("select etapa, sentido, origem from public.indicacoes where id = $1", [a])).toMatchObject({ etapa: "proposta", sentido: "parceiro_para_grupo", origem: "link_parceiro" });
      expect((await abertas(q, a))[0].titulo).toBe("Fazer o follow-up da proposta com Cadastro Link SA");
    }));
});
