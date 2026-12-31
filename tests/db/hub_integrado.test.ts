// Hub integrado: formulário guiado, empresa cliente, plano de 3 meses, tarefas da empresa, acompanhamentos,
// formação, autoavaliações, marca do parceiro e o que o parceiro vê dos clientes do link.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, concluirDiagnostico, matriz5x5, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

const USUARIO_EMPRESA = "00000000-0000-4000-a000-0000000000e1";
const USUARIO_OUTRA = "00000000-0000-4000-a000-0000000000e2";

function dados(codigo: string, extra: Record<string, unknown> = {}) {
  return {
    codigo, nome: "Rita Souza", email: "rita@padaria.com.br", whatsapp: "(44) 97777-0000", empresa: "Padaria Exemplo",
    cnpj: "33.444.555/0001-81", cargo: "Sócia", faturamento_faixa: "ate_130k", vendedores: "1",
    segmento: "Varejo", desafio: "Vender mais", aceite_privacidade: true, aceite_acordo: true, ...extra,
  };
}

// 25 respostas da Matriz 5x5 (todas com nota 3)
const MATRIZ = matriz5x5();

const PLANO = {
  sumario_executivo: { tese: "Vender com método", estagio: "Estruturação" },
  roteiro: [
    { mes: 1, frentes: [{ nome: "Funil", acoes: [
      { id: "A1", titulo: "Desenhar o funil", prazo: "2027-01-15", esforco: "baixo", horas_estimadas: "4", aula: "AULA-01" },
      { id: "A2", titulo: "Definir metas", prazo: "2027-01-30", esforco: "alto" },
    ] }] },
    { mes: 2, frentes: [{ nome: "Rotina", acoes: [{ id: "A3", titulo: "Reunião semanal", esforco: "qualquer" }] }] },
  ],
  acompanhamento: [
    { quando: "2027-01-10", gatilho: "Semana 1", acoes_ligadas: ["A1"], mensagem: "Como foi o desenho do funil?" },
    { quando: "sem data", mensagem: "ignorada" },
  ],
};

async function cadastroSolo(q: Q) {
  await q.sistema();
  const codigo = (await q.um("select public.garantir_link_cliente($1) as c", [P.A])).c as string;
  return (await q.um("select public.cadastrar_cliente_parceiro($1::jsonb) as r", [JSON.stringify(dados(codigo))])).r as
    { id: string; chave: string; caminho: string };
}

async function usuarioDa(q: Q, id: string, email: string, empresa: string) {
  await q.sistema();
  await q.sql("insert into auth.users (id, email) values ($1, $2)", [id, email]);
  await q.sql("insert into public.perfis (id, nome, email, papel, parceiro_id, ativo) values ($1, 'Pessoa da empresa', $2, 'parceiro', $3, true)",
    [id, email, empresa]);
}

describe("Formulário guiado (fora do perfil)", () => {
  it("salva por passo só os blocos conhecidos, exige a matriz e cria a empresa ligada ao parceiro", () =>
    transacao(async (q) => {
      const c = await cadastroSolo(q);
      expect(c.caminho).toBe("solo");
      expect(await q.falha("select public.formulario_cliente_carregar($1, 'errada')", [c.id])).toMatch(/Link inválido/);
      const ini = (await q.um("select public.formulario_cliente_carregar($1, $2) r", [c.id, c.chave])).r;
      expect(ini).toMatchObject({ empresa: "Padaria Exemplo", formulario: {}, concluido: false });

      await q.sql("select public.formulario_cliente_salvar($1, $2, 3, $3::jsonb)",
        [c.id, c.chave, JSON.stringify({ comercial: { canais: ["indicacao"] }, invasor: { x: 1 } })]);
      const meio = (await q.um("select public.formulario_cliente_carregar($1, $2) r", [c.id, c.chave])).r;
      expect(meio.passo).toBe(3);
      expect(meio.formulario.comercial).toEqual({ canais: ["indicacao"] });
      expect(meio.formulario.invasor).toBeUndefined();

      expect(await q.falha("select public.concluir_formulario_cliente($1, $2)", [c.id, c.chave])).toMatch(/matriz/);
      await q.sql("select public.formulario_cliente_salvar($1, $2, 10, $3::jsonb)", [c.id, c.chave, JSON.stringify({ matriz: MATRIZ })]);
      const fim = (await q.um("select public.concluir_formulario_cliente($1, $2) r", [c.id, c.chave])).r;
      expect(fim).toMatchObject({ email: "rita@padaria.com.br", ja_existia: false });
      const emp = await q.um("select tipo_parceria, origem, parceiro_origem_id from public.parceiros where id = $1", [fim.empresa_id]);
      expect(emp).toEqual({ tipo_parceria: "cliente", origem: "hub", parceiro_origem_id: P.A });
      const cad = await q.um("select status, empresa_id, diagnostico_resultado is not null tem from public.cadastros_cliente where id = $1", [c.id]);
      expect(cad).toEqual({ status: "conta_criada", empresa_id: fim.empresa_id, tem: true });
      // Concluir de novo devolve a mesma empresa; salvar depois de concluído falha
      expect((await q.um("select public.concluir_formulario_cliente($1, $2) r", [c.id, c.chave])).r).toMatchObject({ empresa_id: fim.empresa_id, ja_existia: true });
      expect(await q.falha("select public.formulario_cliente_salvar($1, $2, 1, '{}'::jsonb)", [c.id, c.chave])).toMatch(/concluído/);
    }));

  it("só o servidor chama o formulário", () =>
    transacao(async (q) => {
      const c = await cadastroSolo(q);
      await q.como(null);
      expect(await q.falha("select public.formulario_cliente_carregar($1, $2)", [c.id, c.chave])).toMatch(/permission denied/);
      await q.como(U.parcerias);
      expect(await q.falha("select public.concluir_formulario_cliente($1, $2)", [c.id, c.chave])).toMatch(/permission denied/);
    }));
});

describe("Plano de 3 meses e tarefas da empresa", () => {
  async function empresaComPlano(q: Q, publicar = true) {
    const c = await cadastroSolo(q);
    await q.sql("select public.formulario_cliente_salvar($1, $2, 10, $3::jsonb)", [c.id, c.chave, JSON.stringify({ matriz: MATRIZ })]);
    const emp = (await q.um("select public.concluir_formulario_cliente($1, $2) r", [c.id, c.chave])).r.empresa_id as string;
    await q.sql("insert into public.formacao_conteudos (slug, codigo, tipo, titulo) values ('aula-funil', 'AULA-01', 'aula', 'Funil de vendas')");
    const pl = (await q.um("insert into public.planos_empresa (parceiro_id, cadastro_id, origem, situacao, conteudo, feito_por) values ($1, $2, 'solo', 'rascunho', $3::jsonb, 'regras') returning id",
      [emp, c.id, JSON.stringify(PLANO)])).id as string;
    if (publicar) await q.sql("select public._publicar_plano($1, null)", [pl]);
    return { emp, pl, cadastro: c.id };
  }

  it("publicar cria as tarefas das ações, liga a aula e marca o plano", () =>
    transacao(async (q) => {
      const { emp, pl } = await empresaComPlano(q);
      const t = await q.sql("select acao_id, mes, frente, esforco, horas::float h, prazo::text, conteudo_id is not null aula from public.tarefas_empresa where plano_id = $1 order by ordem", [pl]);
      expect(t).toEqual([
        { acao_id: "A1", mes: 1, frente: "Funil", esforco: "baixo", h: 4, prazo: "2027-01-15", aula: true },
        { acao_id: "A2", mes: 1, frente: "Funil", esforco: "alto", h: null, prazo: "2027-01-30", aula: false },
        { acao_id: "A3", mes: 2, frente: "Rotina", esforco: "medio", h: null, prazo: null, aula: false },
      ]);
      // Tarefas nos 3 primeiros meses, acesso por 6 (migração 113)
      const p = await q.um("select situacao, parceiro_id, fim = (inicio + interval '6 months')::date seis_meses from public.planos_empresa where id = $1", [pl]);
      expect(p).toEqual({ situacao: "publicado", parceiro_id: emp, seis_meses: true });
      expect((await q.um("select consultoria_ate = (public.hoje() + interval '6 months')::date ok from public.parceiros where id = $1", [emp])).ok).toBe(true);
      // Publicar de novo não duplica
      await q.sql("select public._publicar_plano($1, null)", [pl]);
      expect((await q.um("select count(*)::int n from public.tarefas_empresa where plano_id = $1", [pl])).n).toBe(3);
    }));

  it("novo plano arquiva o anterior e tira só as tarefas abertas dele", () =>
    transacao(async (q) => {
      const { emp, pl, cadastro } = await empresaComPlano(q);
      await q.sql("update public.tarefas_empresa set status = 'feito' where plano_id = $1 and acao_id = 'A1'", [pl]);
      const pl2 = (await q.um("insert into public.planos_empresa (parceiro_id, cadastro_id, origem, situacao, conteudo) values ($1, $2, 'solo', 'rascunho', $3::jsonb) returning id",
        [emp, cadastro, JSON.stringify(PLANO)])).id;
      await q.sql("select public._publicar_plano($1, null)", [pl2]);
      expect((await q.um("select situacao from public.planos_empresa where id = $1", [pl])).situacao).toBe("arquivado");
      expect(await q.sql("select acao_id from public.tarefas_empresa where plano_id = $1", [pl])).toEqual([{ acao_id: "A1" }]);
      expect((await q.um("select count(*)::int n from public.tarefas_empresa where plano_id = $1", [pl2])).n).toBe(3);
    }));

  it("a empresa vê o próprio plano publicado e muda andamento, dono e prazo, mas não o que veio do plano", () =>
    transacao(async (q) => {
      const { emp, pl } = await empresaComPlano(q);
      await usuarioDa(q, USUARIO_EMPRESA, "rita@padaria.com.br", emp);
      await q.como(USUARIO_EMPRESA);
      expect((await q.sql("select id from public.planos_empresa")).map((r) => r.id)).toEqual([pl]);
      const t = await q.um("select id from public.tarefas_empresa where acao_id = 'A2'");
      await q.sql("update public.tarefas_empresa set status = 'feito', responsavel_nome = 'Rita', mes = 9, acao_id = 'X' where id = $1", [t.id]);
      await q.sistema();
      const depois = await q.um("select status, responsavel_nome, mes, acao_id, concluida_em is not null c from public.tarefas_empresa where id = $1", [t.id]);
      expect(depois).toEqual({ status: "feito", responsavel_nome: "Rita", mes: 1, acao_id: "A2", c: true });
      // Tarefa própria (sem plano) pode criar e apagar; do plano não apaga
      await q.como(USUARIO_EMPRESA);
      const minha = (await q.um("insert into public.tarefas_empresa (parceiro_id, titulo) values ($1, 'Ligar para o contador') returning id", [emp])).id;
      await q.sql("delete from public.tarefas_empresa where id = $1", [minha]);
      await q.sql("delete from public.tarefas_empresa where id = $1", [t.id]);
      await q.sistema();
      expect((await q.um("select count(*)::int n from public.tarefas_empresa where id = $1", [t.id])).n).toBe(1);
      await q.como(USUARIO_EMPRESA);
      expect(await q.falha("insert into public.tarefas_empresa (parceiro_id, titulo, plano_id) values ($1, 'X', $2)", [emp, pl])).toMatch(/row-level/);
    }));

  it("rascunho fica escondido da empresa e outra empresa não vê nada", () =>
    transacao(async (q) => {
      const { emp } = await empresaComPlano(q, false);
      await usuarioDa(q, USUARIO_EMPRESA, "rita@padaria.com.br", emp);
      await q.como(USUARIO_EMPRESA);
      expect(await q.sql("select id from public.planos_empresa")).toEqual([]);
      expect((await q.um("select public.resumo_area_empresa() r")).r).toMatchObject({ empresa: "Padaria Exemplo", plano: null, gerando: true });
      await q.sistema();
      await q.sql("select public._publicar_plano(id, null) from public.planos_empresa where parceiro_id = $1", [emp]);
      await usuarioDa(q, USUARIO_OUTRA, "outra@empresa.com.br", P.B);
      await q.como(USUARIO_OUTRA);
      expect(await q.sql("select id from public.planos_empresa")).toEqual([]);
      expect(await q.sql("select id from public.tarefas_empresa")).toEqual([]);
      await q.como(USUARIO_EMPRESA);
      const r = (await q.um("select public.resumo_area_empresa() r")).r;
      expect(r).toMatchObject({ plano: { tese: "Vender com método", estagio: "Estruturação" }, gerando: false, tarefas: { total: 3, feitas: 0 } });
      expect((await q.um("select public.acesso_comunidade() a")).a).toMatchObject({ cliente_hub: true, tem_plano: true, indicar: false });
    }));

  it("só a Wise publica pelo portal", () =>
    transacao(async (q) => {
      const { pl } = await empresaComPlano(q, false);
      await q.como(U.parceiroA);
      expect(await q.falha("select public.publicar_plano($1)", [pl])).toMatch(/Só a Wise|permission/);
      await q.como(U.consultor);
      await q.sql("select public.publicar_plano($1)", [pl]);
      await q.sistema();
      expect((await q.um("select publicado_por from public.planos_empresa where id = $1", [pl])).publicado_por).toBe(U.consultor);
    }));
});

describe("Consultoria: plano do lead e acompanhamentos", () => {
  async function leadComPlano(q: Q) {
    await q.sistema();
    const codigo = (await q.um("select public.garantir_link_cliente($1) as c", [P.A])).c;
    const r = (await q.um("select public.cadastrar_cliente_parceiro($1::jsonb) as r",
      [JSON.stringify(dados(codigo, { faturamento_faixa: "300k_500k", vendedores: "4", cnpj: "44.555.666/0001-81", empresa: "Metal Sul" }))])).r;
    const lead = (await q.um("select id from public.indicacoes where cadastro_id = $1", [r.id])).id as string;
    await q.sql("update public.indicacoes set responsavel_id = $1 where id = $2", [U.consultor, lead]);
    const pl = (await q.um("insert into public.planos_empresa (indicacao_id, origem, situacao, conteudo) values ($1, 'consultoria', 'rascunho', $2::jsonb) returning id",
      [lead, JSON.stringify(PLANO)])).id as string;
    return { lead, pl, cadastro: r.id as string };
  }

  it("publicar pede o diagnóstico concluído, cria a empresa do lead e uma tarefa de mensagem por vez, sem reavaliação", () =>
    transacao(async (q) => {
      const { lead, pl, cadastro } = await leadComPlano(q);
      await q.sql("update public.planos_empresa set conteudo = jsonb_set(conteudo, '{acompanhamento}', conteudo->'acompanhamento' || $2::jsonb) where id = $1",
        [pl, JSON.stringify([{ quando: "2027-02-10", gatilho: "Mês 1", mensagem: "Como foram as metas?" }])]);
      await q.como(U.consultor);
      expect(await q.falha("select public.publicar_plano($1)", [pl])).toMatch(/Conclua o diagnóstico/);
      await concluirDiagnostico(q, lead);
      await q.como(U.consultor);
      const emp = (await q.um("select public.publicar_plano($1) e", [pl])).e;
      await q.sistema();
      expect((await q.um("select empresa_id from public.indicacoes where id = $1", [lead])).empresa_id).toBe(emp);
      expect((await q.um("select empresa_id from public.cadastros_cliente where id = $1", [cadastro])).empresa_id).toBe(emp);
      expect((await q.um("select tipo_parceria, parceiro_origem_id from public.parceiros where id = $1", [emp]))).toEqual({ tipo_parceria: "cliente", parceiro_origem_id: P.A });
      const mensagens = () => q.sql("select id, quando::text, mensagem, tarefa_id is not null t from public.acompanhamentos where plano_id = $1 order by quando", [pl]);
      const ac = await mensagens();
      expect(ac).toMatchObject([{ quando: "2027-01-10", mensagem: "Como foi o desenho do funil?", t: true }, { quando: "2027-02-10", t: false }]);
      const tarefas = () => q.sql("select responsavel_id, split_part(chave_regra, ':', 1) k, status from public.tarefas where indicacao_id = $1 and tipo = 'acompanhamento' order by created_at, status desc", [lead]);
      expect(await tarefas()).toEqual([{ responsavel_id: U.consultor, k: "acompanhamento", status: "a_fazer" }]);
      // Resolvida a primeira, a seguinte ganha a própria tarefa
      await q.como(U.consultor);
      await q.sql("select public.pular_acompanhamento($1)", [ac[0].id]);
      await q.sistema();
      expect((await mensagens()).map((m: any) => m.t)).toEqual([true, true]);
      expect((await tarefas()).map((t: any) => t.status).sort()).toEqual(["a_fazer", "cancelada"]);
    }));

  it("enviar a mensagem exige grupo ligado, põe na fila do robô e fecha a tarefa; pular cancela", () =>
    transacao(async (q) => {
      const { lead, pl } = await leadComPlano(q);
      await concluirDiagnostico(q, lead);
      await q.sql("select public._publicar_plano($1, $2)", [pl, U.consultor]);
      const ac = await q.um("select id, tarefa_id from public.acompanhamentos where plano_id = $1", [pl]);
      await q.como(U.consultor);
      expect(await q.falha("select public.enviar_acompanhamento($1, 'Oi')", [ac.id])).toMatch(/grupo/);
      await q.sistema();
      await q.sql("insert into public.whatsapp_grupos (jid, nome, ativo, ativado_em, indicacao_id) values ('999@g.us', 'Metal Sul e Wise', true, now(), $1)", [lead]);
      await q.como(U.consultor);
      await q.sql("select public.enviar_acompanhamento($1, 'Oi, como foi o funil?')", [ac.id]);
      await q.sistema();
      expect(await q.um("select grupo_jid, texto from public.whatsapp_envios order by created_at desc limit 1")).toEqual({ grupo_jid: "999@g.us", texto: "Oi, como foi o funil?" });
      expect((await q.um("select situacao from public.acompanhamentos where id = $1", [ac.id])).situacao).toBe("enviada");
      expect((await q.um("select status from public.tarefas where id = $1", [ac.tarefa_id])).status).toBe("feito");
      await q.como(U.parceiroA);
      expect(await q.falha("select public.pular_acompanhamento($1)", [ac.id])).toMatch(/permissão|permission/);
    }));

  it("o diagnóstico do lead calcula a matriz quando as 25 respostas chegam; parceiro não lê", () =>
    transacao(async (q) => {
      const { lead } = await leadComPlano(q);
      await q.como(U.consultor);
      await q.sql("insert into public.diagnosticos_lead (indicacao_id, respostas) values ($1, '{\"1.1\": \"resposta\"}')", [lead]);
      expect((await q.um("select matriz_resultado from public.diagnosticos_lead where indicacao_id = $1", [lead])).matriz_resultado).toBeNull();
      await q.sql("update public.diagnosticos_lead set matriz = $2::jsonb where indicacao_id = $1", [lead, JSON.stringify(MATRIZ)]);
      expect((await q.um("select matriz_resultado is not null r, updated_by from public.diagnosticos_lead where indicacao_id = $1", [lead]))).toEqual({ r: true, updated_by: U.consultor });
      await q.como(U.parceiroA);
      expect(await q.sql("select 1 from public.diagnosticos_lead")).toEqual([]);
    }));
});

describe("Formação e ferramentas", () => {
  it("marca aula, emite o certificado só com a trilha completa e verifica pelo código sem login", () =>
    transacao(async (q) => {
      await q.sistema();
      const a1 = (await q.um("insert into public.formacao_conteudos (slug, tipo, titulo, minutos) values ('a1', 'aula', 'Aula 1', 10) returning id")).id;
      const a2 = (await q.um("insert into public.formacao_conteudos (slug, tipo, titulo, minutos) values ('a2', 'aula', 'Aula 2', 20) returning id")).id;
      await q.sql("insert into public.formacao_conteudos (slug, tipo, titulo, publicado) values ('a3', 'aula', 'Rascunho', false)");
      const t = (await q.um("insert into public.formacao_trilhas (slug, titulo) values ('imersao', 'Imersão') returning id")).id;
      await q.sql("insert into public.formacao_trilha_itens (trilha_id, conteudo_id, posicao) values ($1, $2, 1), ($1, $3, 2)", [t, a1, a2]);
      await usuarioDa(q, USUARIO_EMPRESA, "rita@padaria.com.br", P.B);
      await q.como(USUARIO_EMPRESA);
      expect((await q.sql("select slug from public.formacao_conteudos order by slug")).map((r) => r.slug)).toEqual(["a1", "a2"]);
      await q.sql("select public.formacao_marcar($1, true)", [a1]);
      expect(await q.falha("select public.formacao_emitir_certificado($1)", [t])).toMatch(/Faltam 1/);
      await q.sql("select public.formacao_marcar($1, true, true)", [a2]);
      await q.sql("select public.formacao_marcar($1, null, false)", [a2]);
      expect(await q.um("select concluido_em is not null c, favorito from public.formacao_progresso where conteudo_id = $1", [a2])).toEqual({ c: true, favorito: false });
      const cod = (await q.um("select public.formacao_emitir_certificado($1) c", [t])).c;
      expect((await q.um("select public.formacao_emitir_certificado($1) c", [t])).c).toBe(cod);
      await q.como(null);
      expect((await q.um("select public.formacao_verificar_certificado($1) r", [cod.toLowerCase()])).r).toMatchObject({ nome: "Pessoa da empresa", trilha: "Imersão", minutos: 30 });
      expect((await q.um("select public.verificar_certificado($1) r", [cod])).r).toMatchObject({ origem: "formacao", nome: "Pessoa da empresa", minutos: 30 });
      expect(await q.sql("select id from public.formacao_conteudos")).toEqual([]);
      await q.como(USUARIO_EMPRESA);
      expect(await q.falha("insert into public.formacao_conteudos (slug, tipo, titulo) values ('x1', 'aula', 'X')")).toMatch(/row-level/);
    }));

  it("autoavaliação rápida soma, acha o nível e a nota por pilar", () =>
    transacao(async (q) => {
      await q.sistema();
      const config = {
        questions: [
          { id: "q1", pillar: "p1", options: [{ score: 0 }, { score: 2 }] },
          { id: "q2", pillar: "p1", options: [{ score: 0 }, { score: 2 }] },
          { id: "q3", pillar: "p2", options: [{ score: 0 }, { score: 4 }] },
        ],
        pillars: [{ id: "p1", label: "Processo" }, { id: "p2", label: "Metas" }],
        levels: [{ min: 0, label: "Inicial", summary: "Comece pelo básico." }, { min: 4, label: "Em evolução", summary: "Siga." }],
      };
      await q.sql("insert into public.diagnosticos_rapidos (slug, titulo, modo, config) values ('teste', 'Teste', 'soma', $1::jsonb)", [JSON.stringify(config)]);
      await usuarioDa(q, USUARIO_EMPRESA, "rita@padaria.com.br", P.B);
      await q.como(USUARIO_EMPRESA);
      expect(await q.falha("select public.responder_diagnostico_rapido('teste', '{\"q1\": 2}')")).toMatch(/todas/);
      expect(await q.falha("select public.responder_diagnostico_rapido('teste', '{\"q1\": 5, \"q2\": 0, \"q3\": 0}')")).toMatch(/inválida/);
      const r = (await q.um("select public.responder_diagnostico_rapido('teste', '{\"q1\": 2, \"q2\": 0, \"q3\": 4}') r")).r;
      expect(r).toMatchObject({ nota: 6, maximo: 8, nivel: "Em evolução" });
      expect(r.pilares).toEqual(expect.arrayContaining([{ id: "p1", rotulo: "Processo", nota: 50 }, { id: "p2", rotulo: "Metas", nota: 100 }]));
      expect((await q.um("select count(*)::int n from public.respostas_diagnostico")).n).toBe(1);
      await q.sql("insert into public.calculos_empresa (tipo, entradas, resultado) values ('receita_base', '{}', '{}')");
      expect((await q.um("select parceiro_id from public.calculos_empresa")).parceiro_id).toBe(P.B);
    }));
});

describe("Marca do parceiro e clientes do link", () => {
  it("a empresa trazida pelo parceiro vê a marca dele; só o responsável muda as cores", () =>
    transacao(async (q) => {
      const c = await cadastroSolo(q);
      await q.sql("select public.formulario_cliente_salvar($1, $2, 10, $3::jsonb)", [c.id, c.chave, JSON.stringify({ matriz: MATRIZ })]);
      const emp = (await q.um("select public.concluir_formulario_cliente($1, $2) r", [c.id, c.chave])).r.empresa_id;
      await usuarioDa(q, USUARIO_EMPRESA, "rita@padaria.com.br", emp);
      await q.como(U.parcerias);
      await q.sql("select public.definir_cores_parceiro('#123456', '#abcdef', $1)", [P.A]);
      expect(await q.falha("select public.definir_cores_parceiro('azul', null, $1)", [P.A])).toBeTruthy();
      await q.como(USUARIO_EMPRESA);
      expect((await q.um("select public.marca_atual() m")).m).toMatchObject({ parceiro_id: P.A, nome: "Parceiro Alfa", cor_principal: "#123456" });
      expect(await q.falha("select public.definir_cores_parceiro('#000000', null, $1)", [P.A])).toMatch(/responsável/);
    }));

  it("o parceiro vê o caminho, o plano, o resultado e o andamento do cliente; outro parceiro não", () =>
    transacao(async (q) => {
      const c = await cadastroSolo(q);
      await q.sql("select public.formulario_cliente_salvar($1, $2, 10, $3::jsonb)", [c.id, c.chave, JSON.stringify({ matriz: MATRIZ })]);
      const emp = (await q.um("select public.concluir_formulario_cliente($1, $2) r", [c.id, c.chave])).r.empresa_id;
      const pl = (await q.um("insert into public.planos_empresa (parceiro_id, origem, situacao, conteudo) values ($1, 'solo', 'rascunho', $2::jsonb) returning id", [emp, JSON.stringify(PLANO)])).id;
      await q.sql("select public._publicar_plano($1, null)", [pl]);
      await q.sql("update public.tarefas_empresa set status = 'feito' where plano_id = $1 and acao_id = 'A1'", [pl]);
      const linha = (await q.sql("select * from public.clientes_do_link($1)", [P.A]))[0];
      expect(linha).toMatchObject({ empresa: "Padaria Exemplo", caminho: "solo", status: "conta_criada", plano_publicado: true, tarefas_feitas: 1, tarefas_total: 3 });
      expect(linha.resultado).toMatchObject({ media: 3 });
      await q.como(U.parceiroB);
      expect(await q.falha("select * from public.clientes_do_link($1)", [P.A])).toMatch(/permiss/i);
      await q.como(U.parcerias);
      expect((await q.sql("select empresa, caminho, origem_parceiro from public.empresas_area_cliente()"))).toEqual(
        expect.arrayContaining([{ empresa: "Padaria Exemplo", caminho: "solo", origem_parceiro: "Parceiro Alfa" }]));
      await q.como(U.parceiroA);
      expect(await q.sql("select * from public.empresas_area_cliente()")).toEqual([]);
    }));
});

describe("Autoavaliação da empresa", () => {
  it("guarda a do formulário, sem segunda medição, e esconde das outras", () =>
    transacao(async (q) => {
      await q.sistema();
      const codigo = (await q.um("select public.garantir_link_cliente($1) as c", [P.A])).c as string;
      const c = (await q.um("select public.cadastrar_cliente_parceiro($1::jsonb) as r", [JSON.stringify(dados(codigo))])).r;
      await q.sql("select public.formulario_cliente_salvar($1, $2, 10, $3::jsonb)", [c.id, c.chave, JSON.stringify({ matriz: MATRIZ })]);
      const emp = (await q.um("select public.concluir_formulario_cliente($1, $2) r", [c.id, c.chave])).r.empresa_id;
      expect(await q.sql("select origem from public.avaliacoes_empresa where parceiro_id = $1", [emp])).toEqual([{ origem: "formulario" }]);
      await usuarioDa(q, USUARIO_EMPRESA, "rita@padaria.com.br", emp);
      await q.como(USUARIO_EMPRESA);
      expect(await q.sql("select origem from public.avaliacoes_empresa")).toEqual([{ origem: "formulario" }]);
      await q.como(U.parceiroA);
      expect(await q.sql("select 1 from public.avaliacoes_empresa")).toEqual([]);
    }));
});

describe("Ajustes de 11/12/2026: cadastro simples, roteiro e prompts, grupo do lead, Minha empresa", () => {
  it("o cadastro simples aceita sem cargo, segmento e desafio, e pede o CNPJ com 14 dígitos", () =>
    transacao(async (q) => {
      await q.sistema();
      const codigo = (await q.um("select public.garantir_link_cliente($1) as c", [P.A])).c as string;
      const r = (await q.um("select public.cadastrar_cliente_parceiro($1::jsonb) as r",
        [JSON.stringify(dados(codigo, { cargo: "", segmento: "", desafio: "" }))])).r;
      expect(r.caminho).toBe("solo");
      expect((await q.um("select cnpj from public.cadastros_cliente where id = $1", [r.id])).cnpj).toBe("33444555000181");
      for (const cnpj of ["", "123"]) expect(await q.falha("select public.cadastrar_cliente_parceiro($1::jsonb)", [JSON.stringify(dados(codigo, { cnpj, email: "nova@padaria.com.br" }))])).toMatch(/CNPJ/);
    }));

  it("só a Gestão troca o roteiro e os prompts, e sempre fica uma versão ativa", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("insert into public.roteiros_diagnostico (versao, titulo, conteudo, ativo) values ('t1', 'Um', '{}', true), ('t2', 'Dois', '{}', false)");
      await q.como(U.consultor);
      expect(await q.falha("select public.ativar_roteiro('t2')")).toMatch(/Gestão/);
      await q.como(U.parcerias);
      await q.sql("select public.ativar_roteiro('t2')");
      expect(await q.sql("select versao from public.roteiros_diagnostico where ativo")).toEqual([{ versao: "t2" }]);
      expect(await q.falha("select public.ativar_roteiro('nao-existe')")).toMatch(/não encontrada/);
      expect(await q.sql("select versao from public.roteiros_diagnostico where ativo")).toEqual([{ versao: "t2" }]);

      const v1 = (await q.um("select public.nova_versao_prompt('conferencia', 'Primeiro texto') v")).v;
      const v2 = (await q.um("select public.nova_versao_prompt('conferencia', 'Segundo texto', 'claude-haiku-5-5') v")).v;
      expect(v2).toBe(v1 + 1);
      expect(await q.sql("select versao, modelo from public.prompts_ia where chave = 'conferencia' and ativo")).toEqual([{ versao: v2, modelo: "claude-haiku-5-5" }]);
      await q.sql("select public.ativar_prompt('conferencia', $1)", [v1]);
      expect(await q.sql("select versao from public.prompts_ia where chave = 'conferencia' and ativo")).toEqual([{ versao: v1 }]);
      expect(await q.falha("select public.nova_versao_prompt('conferencia', '  ')")).toMatch(/texto/);
    }));

  it("o time sabe se o lead tem grupo sem ler a tabela de grupos; o parceiro não", () =>
    transacao(async (q) => {
      await q.sistema();
      const emp = await q.um("select id from public.empresas_grupo where codigo = 'wise'");
      const cli = await q.um("insert into public.clientes (razao_social) values ('Grupo Teste') returning id");
      const lead = (await q.um(`insert into public.indicacoes (sentido, parceiro_id, empresa_grupo_id, cliente_id, origem, responsavel_id)
        values ('parceiro_para_grupo', $1, $2, $3, 'reuniao', $4) returning id`, [P.A, emp.id, cli.id, U.consultor])).id;
      await q.como(U.consultor);
      expect((await q.um("select public.grupo_do_lead($1) g", [lead])).g).toBeNull();
      await q.sistema();
      await q.sql("insert into public.whatsapp_grupos (jid, nome, ativo, ativado_em, indicacao_id) values ('777@g.us', 'Grupo Teste e Wise', true, now(), $1)", [lead]);
      await q.como(U.consultor);
      expect((await q.um("select public.grupo_do_lead($1) g", [lead])).g).toMatchObject({ nome: "Grupo Teste e Wise" });
      await q.como(U.parceiroA);
      expect((await q.um("select public.grupo_do_lead($1) g", [lead])).g).toBeNull();
    }));

  it("Minha empresa mostra os dados do cadastro e quem trouxe; outra empresa só vê a dela", () =>
    transacao(async (q) => {
      const c = await cadastroSolo(q);
      await q.sql("select public.formulario_cliente_salvar($1, $2, 10, $3::jsonb)", [c.id, c.chave, JSON.stringify({ matriz: MATRIZ })]);
      const emp = (await q.um("select public.concluir_formulario_cliente($1, $2) r", [c.id, c.chave])).r.empresa_id;
      await usuarioDa(q, USUARIO_EMPRESA, "rita@padaria.com.br", emp);
      await q.como(USUARIO_EMPRESA);
      const m = (await q.um("select public.minha_empresa_area() m")).m;
      expect(m).toMatchObject({ nome: "Padaria Exemplo", faturamento_faixa: "ate_130k", caminho: "solo" });
      expect(m.origem?.nome).toBeTruthy();
      await q.como(U.parceiroA);
      expect((await q.um("select public.minha_empresa_area() m")).m).toBeNull();
    }));
});
