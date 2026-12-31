// Migrações 62 e 67 (07 e 09/12/2026): Leads Wise e o funil dos parceiros, tarefa por etapa, follow-up, nutrição, ficha, histórico e conversas com possíveis clientes.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, concluirDiagnostico, prepararDados, transacao } from "./ajuda";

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

// Os passos da tarefa aberta da etapa
const passos = async (q: any, id: string) =>
  ((await q.um("select checklist from public.tarefas where indicacao_id = $1 and tipo = 'oportunidade' and status = 'a_fazer'", [id])).checklist as { texto: string }[]).map((x) => x.texto);

describe("Leads Wise", () => {
  it("cada etapa tem uma tarefa só, com os passos na lista de conferência, e fecha a da anterior", () =>
    transacao(async (q) => {
      const id = await oportunidade(q, "parceiro_para_grupo", "Clínica Sorriso");
      expect((await q.um("select etapa from public.indicacoes where id = $1", [id])).etapa).toBe("em_contato");
      expect(await abertas(q, id)).toMatchObject([{ titulo: "Agendar o diagnóstico com Clínica Sorriso", tipo: "oportunidade", responsavel_id: U.parcerias }]);
      expect(await passos(q, id)).toEqual(["Falar com quem decide", "Convidar Parceiro Alfa para a reunião"]);

      // A data do diagnóstico no lead leva para Diagnóstico, com a tarefa no dia da reunião
      await q.como(U.parcerias);
      const dia = (await q.um("select public.dia_util_mais(public.hoje(), 3)::text d")).d;
      await q.sql("update public.indicacoes set data_reuniao = $2::date where id = $1", [id, dia]);
      expect((await q.um("select etapa from public.indicacoes where id = $1", [id])).etapa).toBe("reuniao");
      expect(await abertas(q, id)).toMatchObject([{ titulo: "Fazer o diagnóstico de Clínica Sorriso", prazo: dia }]);
      expect(await passos(q, id)).toContain("Marcar as 25 notas da Matriz 5x5");

      // A tarefa não fecha à mão: quem fecha é Concluir o diagnóstico, que leva para Coleta de dados
      expect(await q.falha("update public.tarefas set status = 'feito' where indicacao_id = $1 and status = 'a_fazer'", [id])).toMatch(/Concluir o diagnóstico/);
      await concluirDiagnostico(q, id, U.parcerias);
      await q.como(U.parcerias);
      const i = await q.um("select etapa, dados_ate::text, public.dia_util_mais(public.hoje(), 5)::text esperado from public.indicacoes where id = $1", [id]);
      expect(i).toMatchObject({ etapa: "dados", dados_ate: i.esperado });
      expect(await abertas(q, id)).toMatchObject([{ titulo: "Receber os dados de Clínica Sorriso", prazo: i.dados_ate }]);
      expect(await passos(q, id)).toEqual(["Criar o grupo de WhatsApp", "Mandar a lista de dados no grupo", "Conferir o que chegou e cobrar o que falta"]);
      const h = await q.sql("select titulo from public.oportunidade_historico where indicacao_id = $1 and tipo = 'etapa' order by data", [id]);
      expect(h.map((x: any) => x.titulo)).toEqual(["Etapa: Agendar diagnóstico para Diagnóstico", "Etapa: Diagnóstico para Coleta de dados"]);

      // Plano de ação: a mesma tarefa vai até a apresentação
      await q.sql("update public.indicacoes set etapa = 'plano' where id = $1", [id]);
      expect(await abertas(q, id)).toMatchObject([{ titulo: "Montar e apresentar o plano de Clínica Sorriso" }]);
      await q.sql("update public.indicacoes set devolutiva_em = public.dia_util_mais(public.hoje(), 4) where id = $1", [id]);
      expect(await abertas(q, id)).toHaveLength(1);

      await q.sql("update public.indicacoes set etapa = 'fechada', valor_base = 5500 where id = $1", [id]);
      expect(await abertas(q, id)).toMatchObject([{ titulo: "Começar a consultoria com Clínica Sorriso" }]);
      expect(await passos(q, id)).toContain("Contar a Parceiro Alfa que o cliente fechou");
    }));

  it("reunião que passou sem conclusão pede para concluir o diagnóstico ou marcar outra data", () =>
    transacao(async (q) => {
      const id = await oportunidade(q, "parceiro_para_grupo", "Clínica Ontem");
      await q.como(U.parcerias);
      await q.sql("update public.indicacoes set etapa = 'reuniao', data_reuniao = public.hoje() - 1 where id = $1", [id]);
      expect(await abertas(q, id)).toMatchObject([{ titulo: "Concluir o diagnóstico de Clínica Ontem" }]);
      await q.sql("update public.indicacoes set data_reuniao = public.hoje() + 5 where id = $1", [id]);
      expect(await abertas(q, id)).toMatchObject([{ titulo: "Fazer o diagnóstico de Clínica Ontem" }]);
    }));

  it("perdida: só a tarefa de contar ao parceiro, com o motivo", () =>
    transacao(async (q) => {
      const id = await oportunidade(q, "parceiro_para_grupo", "Clínica Perdida");
      await q.como(U.parcerias);
      await q.sql("update public.indicacoes set etapa = 'perdida', motivo_perda = 'Sem orçamento este ano' where id = $1", [id]);
      const t = await q.sql("select titulo, descricao from public.tarefas where indicacao_id = $1 and status = 'a_fazer'", [id]);
      expect(t).toHaveLength(1);
      expect(t[0].titulo).toMatch(/^Contar a .+ o resultado de Clínica Perdida$/);
      expect(t[0].descricao).toContain("Sem orçamento este ano");
      expect((await q.um("select resumo from public.oportunidade_historico where indicacao_id = $1 and titulo like '%para Perdida'", [id])).resumo).toBe("Sem orçamento este ano");
    }));

  it("proposta: a cadência de follow-up vai até a mensagem de encerramento e a decisão", () =>
    transacao(async (q) => {
      const id = await oportunidade(q, "parceiro_para_grupo", "Clínica Dente");
      await q.como(U.parcerias);
      await q.sql("update public.indicacoes set etapa = 'proposta' where id = $1", [id]);
      expect((await abertas(q, id)).map((x: any) => x.titulo)).toEqual(["Fazer o follow-up da proposta com Clínica Dente"]);
      expect(await passos(q, id)).toEqual(["Proposta por escrito no grupo", "Valor registrado no cartão"]);
      const titulos: string[] = [];
      for (let n = 0; n < 7; n++) {
        for (const t of await q.sql("select id from public.tarefas where indicacao_id = $1 and status = 'a_fazer'", [id])) {
          await q.sql("update public.tarefas set status = 'feito' where id = $1", [t.id]);
        }
        titulos.push(...(await abertas(q, id)).map((x: any) => x.titulo));
      }
      expect(titulos).toEqual([
        "Fazer o 2º follow-up da proposta com Clínica Dente", "Fazer o 3º follow-up da proposta com Clínica Dente",
        "Fazer o 4º follow-up da proposta com Clínica Dente", "Fazer o 5º follow-up da proposta com Clínica Dente",
        "Mandar a mensagem de encerramento para Clínica Dente", "Mover Clínica Dente para Nutrição ou Perdida",
        "Mover Clínica Dente para Nutrição ou Perdida",
      ]);
      expect((await q.um("select count(*)::int n from public.oportunidade_historico where indicacao_id = $1 and tipo = 'tarefa'", [id])).n).toBe(7);
    }));

  it("agendar sem resposta: três novas tentativas e depois decidir", () =>
    transacao(async (q) => {
      const id = await oportunidade(q, "parceiro_para_grupo", "Clínica Muda");
      await q.como(U.parcerias);
      const titulos: string[] = [];
      for (let n = 0; n < 4; n++) {
        for (const t of await q.sql("select id from public.tarefas where indicacao_id = $1 and status = 'a_fazer'", [id])) {
          await q.sql("update public.tarefas set status = 'feito' where id = $1", [t.id]);
        }
        titulos.push(...(await abertas(q, id)).map((x: any) => x.titulo));
      }
      expect(titulos).toEqual([
        "Tentar de novo o contato com Clínica Muda (2ª tentativa)", "Tentar de novo o contato com Clínica Muda (3ª tentativa)",
        "Tentar de novo o contato com Clínica Muda (4ª tentativa)", "Decidir o que fazer com Clínica Muda",
      ]);
    }));

  it("concluir a tarefa de agendar conta como primeiro contato", () =>
    transacao(async (q) => {
      const id = await oportunidade(q, "parceiro_para_grupo", "Clínica Contatada");
      await q.como(U.parcerias);
      await q.sql("update public.tarefas set status = 'feito' where indicacao_id = $1 and status = 'a_fazer'", [id]);
      expect((await q.um("select primeiro_contato_em is not null c from public.indicacoes where id = $1", [id])).c).toBe(true);
    }));

  it("nutrição gera tarefa na data e, concluída, agenda o próximo contato", () =>
    transacao(async (q) => {
      const id = await oportunidade(q, "parceiro_para_grupo", "Clínica Nutrida");
      await q.como(U.parcerias);
      await q.sql("update public.indicacoes set etapa = 'nutricao' where id = $1", [id]);
      const i = await q.um("select nutricao_ate::text, (public.hoje() + 30)::text esperado from public.indicacoes where id = $1", [id]);
      expect(i.nutricao_ate).toBe(i.esperado);
      const t = await q.um("select id, titulo from public.tarefas where indicacao_id = $1 and status = 'a_fazer'", [id]);
      expect(t.titulo).toBe("Retomar o contato com Clínica Nutrida");
      await q.sql("update public.tarefas set status = 'feito' where id = $1", [t.id]);
      expect((await q.um("select nutricao_ate - public.hoje() d from public.indicacoes where id = $1", [id])).d).toBe(15);
      expect(await abertas(q, id)).toHaveLength(1);
      await q.sql("update public.indicacoes set etapa = 'proposta' where id = $1", [id]);
      expect((await q.um("select nutricao_ate from public.indicacoes where id = $1", [id])).nutricao_ate).toBeNull();
    }));

  it("Coleta de dados e Plano de ação não valem no funil dos parceiros", () =>
    transacao(async (q) => {
      const id = await oportunidade(q, "grupo_para_parceiro", "Indústria Sul", P.B);
      await q.como(U.parcerias);
      expect(await q.falha("update public.indicacoes set etapa = 'dados' where id = $1", [id])).toMatch(/Leads Wise/);
    }));
});

describe("Grupo de WhatsApp do lead", () => {
  const JID = "120363000000000077@g.us";
  async function emDados(q: any, nome: string) {
    const id = await oportunidade(q, "parceiro_para_grupo", nome);
    await q.como(U.parcerias);
    await q.sql("update public.indicacoes set etapa = 'dados' where id = $1", [id]);
    await q.sistema();
    await q.sql("insert into public.whatsapp_grupos (jid, nome, tipo, ativo) values ($1, $2, 'grupo', true)", [JID, nome + " e Wise"]);
    return id;
  }
  const doGrupo = (q: any, id: string) =>
    q.sql("select titulo, link from public.tarefas where indicacao_id = $1 and status = 'a_fazer' and chave_regra like '%:grupo:%' order by created_at", [id]);

  it("criar o grupo é um passo da coleta de dados, e só aparece para quem ainda não tem grupo", () =>
    transacao(async (q) => {
      const id = await emDados(q, "Grill Norte");
      expect(await passos(q, id)).toContain("Criar o grupo de WhatsApp");
      // Ligar e desligar o grupo não cria outra tarefa
      await q.como(U.parcerias);
      await q.sql("select public.whatsapp_ligar_oportunidade($1, $2)", [JID, id]);
      expect(await abertas(q, id)).toMatchObject([{ titulo: "Receber os dados de Grill Norte" }]);
      await q.sql("select public.whatsapp_desligar_oportunidade($1)", [JID]);
      expect(await abertas(q, id)).toMatchObject([{ titulo: "Receber os dados de Grill Norte" }]);
      // Quem já chega com o grupo ligado não recebe esse passo
      const outro = await oportunidade(q, "parceiro_para_grupo", "Grill Oeste");
      await q.como(U.parcerias);
      await q.sql("select public.whatsapp_ligar_oportunidade($1, $2)", [JID, outro]);
      await q.sql("update public.indicacoes set etapa = 'dados' where id = $1", [outro]);
      expect(await passos(q, outro)).toEqual(["Mandar a lista de dados no grupo", "Conferir o que chegou e cobrar o que falta"]);
    }));

  it("o cliente escreve: nasce Responder no grupo; a Wise responde: a tarefa fecha", () =>
    transacao(async (q) => {
      const id = await emDados(q, "Grill Sul");
      await q.como(U.parcerias);
      await q.sql("select public.whatsapp_ligar_oportunidade($1, $2)", [JID, id]);
      await q.sistema();
      const travessao = String.fromCharCode(8212);
      await q.sql("insert into public.whatsapp_mensagens (id, grupo_jid, autor, texto, enviada_em) values ('m1', $1, 'Silvio', $2, now())", [JID, `Mandei os relatórios ${travessao} falta o funil`]);
      await q.sql("insert into public.whatsapp_mensagens (id, grupo_jid, autor, texto, enviada_em) values ('m2', $1, 'Silvio', 'E o catálogo', now())", [JID]);
      const g = await doGrupo(q, id);
      expect(g).toHaveLength(1);
      expect(g[0]).toMatchObject({ titulo: "Responder Grill Sul no grupo", link: `/app/mensagens?g=${JID}` });
      expect((await q.um("select descricao from public.tarefas where chave_regra like '%:grupo:responder:m1'")).descricao).toBe('Silvio escreveu no grupo: "Mandei os relatórios - falta o funil"');
      // Mensagem antiga trazida pelo robô não gera tarefa
      await q.sql("insert into public.whatsapp_mensagens (id, grupo_jid, autor, texto, de_mim, enviada_em) values ('m3', $1, 'Wise', 'Recebido, obrigado', true, now())", [JID]);
      expect(await doGrupo(q, id)).toHaveLength(0);
      await q.sql("insert into public.whatsapp_mensagens (id, grupo_jid, autor, texto, enviada_em) values ('m0', $1, 'Silvio', 'Bom dia', now() - interval '3 days')", [JID]);
      expect(await doGrupo(q, id)).toHaveLength(0);
      // Concluir o responder não gera follow-up
      expect((await abertas(q, id)).map((x: any) => x.titulo)).toEqual(["Receber os dados de Grill Sul"]);
    }));

  it("grupo parado há mais de 5 dias: a rotina cria Puxar a conversa", () =>
    transacao(async (q) => {
      const id = await emDados(q, "Grill Leste");
      await q.como(U.parcerias);
      await q.sql("select public.whatsapp_ligar_oportunidade($1, $2)", [JID, id]);
      await q.sistema();
      await q.sql("insert into public.whatsapp_mensagens (id, grupo_jid, autor, texto, de_mim, enviada_em) values ('v1', $1, 'Wise', 'Lista de dados', true, now() - interval '8 days')", [JID]);
      await q.sql("update public.tarefas set prazo = public.hoje() + 10 where indicacao_id = $1 and status = 'a_fazer'", [id]);
      const util = (await q.um("select public.is_dia_util(public.hoje()) u")).u;
      const n = (await q.um("select public.leads_wise_rotina() n")).n;
      if (!util) { expect(n).toBe(0); return; }
      expect(n).toBe(1);
      expect((await doGrupo(q, id))[0].titulo).toBe("Puxar a conversa com Grill Leste no grupo");
      expect((await q.um("select public.leads_wise_rotina() n")).n).toBe(0);
    }));

  it("grupo criado pelo lead nasce ligado a ele", () =>
    transacao(async (q) => {
      const id = await emDados(q, "Grill Oeste");
      await q.como(U.parcerias);
      const envio = (await q.um("select public.whatsapp_criar_grupo_lead($1, 'Grill Oeste | Wise Makers', null, null) id", [id])).id;
      await q.sistema();
      await q.sql("update public.whatsapp_envios set estado = 'enviando' where id = $1", [envio]);
      await q.sql("select public.whatsapp_concluir_envio($1, true, null, '{\"jid\":\"120363000000000088@g.us\",\"convite\":\"https://chat.whatsapp.com/abc\"}'::jsonb, null)", [envio]);
      expect(await q.um("select situacao, indicacao_id from public.whatsapp_grupos where jid = '120363000000000088@g.us'")).toMatchObject({ situacao: "cliente", indicacao_id: id });
      expect((await abertas(q, id)).map((x: any) => x.titulo)).not.toContain("Criar o grupo de WhatsApp com Grill Oeste");
      expect((await q.um("select count(*)::int n from public.oportunidade_historico where indicacao_id = $1 and titulo like 'Grupo criado%'", [id])).n).toBe(1);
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
      expect((await abertas(q, a)).map((x: any) => x.titulo)).toContain("Fazer o follow-up da proposta com Cadastro Link SA");
    }));
});
