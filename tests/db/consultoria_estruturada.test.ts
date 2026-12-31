// Migração 105 (01/2027): objetivos com resultados medidos, cronograma e vendas antes e depois do plano.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, concluirDiagnostico, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

const DONA = "00000000-0000-4000-a000-0000000000e1";
const UNIDADE = "00000000-0000-4000-a000-0000000000e2";
const OUTRA = "00000000-0000-4000-a000-0000000000e3";
const RESERVADO = "Só a conta principal da empresa";

// Plano que começou no dia 1º, dois meses atrás: há dois meses fechados do depois
async function empresaComPlano(q: Q, extra: Record<string, unknown> = {}) {
  await q.sistema();
  const cli = (await q.um("insert into public.clientes (razao_social) values ('Clínica Exemplo') returning id")).id;
  const lead = (await q.um(
    `insert into public.indicacoes (parceiro_id, empresa_grupo_id, cliente_id, sentido, etapa, origem, responsavel_id, data_reuniao)
     values ($1, (select id from public.empresas_grupo where codigo = 'wise'), $2, 'parceiro_para_grupo', 'plano', 'reuniao', $3, current_date) returning id`, [P.A, cli, U.consultor])).id as string;
  const d = await q.um(`select to_char(date_trunc('month', public.hoje()) - interval '2 months', 'YYYY-MM-DD') ini, to_char(date_trunc('month', public.hoje()) - interval '1 month' - interval '1 day', 'YYYY-MM-DD') fim1,
    to_char(date_trunc('month', public.hoje()) - interval '1 month', 'YYYY-MM-DD') ini2, to_char(date_trunc('month', public.hoje()) + interval '1 month', 'YYYY-MM-DD') fim, to_char(date_trunc('month', public.hoje()) - interval '2 months' + interval '9 days', 'YYYY-MM-DD') p1,
    to_char(date_trunc('month', public.hoje()) - interval '2 months' + interval '19 days', 'YYYY-MM-DD') p2`);
  const acao = (id: string, prazo: string, depende_de: string[] = []) => ({ id, titulo: `Ação ${id}`, prazo, esforco: "alto", responsavel_cargo: "Sócia", depende_de });
  const conteudo = {
    roteiro: [
      { mes: 1, tema: "Registro", inicio: d.ini, fim: d.fim1, objetivo_de_negocio: "Saber de onde vem cada venda", indicadores_saida: ["Leads sem resposta", "Metas publicadas"], frentes: [{ nome: "Base", acoes: [acao("M1-A1", d.p1), acao("M1-A2", d.p2, ["M1-A1"])] }] },
      { mes: 2, tema: "Rotina", inicio: d.ini2, fim: d.fim, objetivo_de_negocio: "Acompanhar toda semana", indicadores_saida: [], frentes: [{ nome: "Gestão", acoes: [acao("M2-A1", d.fim)] }] },
    ],
    indicadores: { tabela: [
      { indicador: "Faturamento do mês", unidade: "R$", linha_base: 100000, meta_mes3: 150000, frequencia: "mensal" },
      { indicador: "Leads sem resposta (tráfego pago)", linha_base_texto: "40% [Doc]", meta_mes3_texto: "até 20%", frequencia: "semanal" },
      { indicador: "Margem", linha_base_texto: "Ausente", meta_mes3_texto: "A definir após medição" },
    ] }, ...extra,
  };
  const plano = (await q.um("insert into public.planos_empresa (indicacao_id, origem, situacao, conteudo, inicio, fim) values ($1, 'consultoria', 'rascunho', $2, $3, $4) returning id", [lead, conteudo, d.ini, d.fim])).id as string;
  await concluirDiagnostico(q, lead);
  const emp = (await q.um("select public._publicar_plano($1, $2) e", [plano, U.consultor])).e as string;
  const outra = (await q.um("insert into public.parceiros (nome_fantasia, parceiro_origem_id) values ('Outra empresa', $1) returning id", [P.A])).id as string;
  for (const [id, e, lider] of [[DONA, emp, true], [UNIDADE, emp, false], [OUTRA, outra, true]] as const) {
    await q.sql("insert into auth.users (id, email) values ($1, $2)", [id, `${id}@x.com.br`]);
    await q.sql("insert into public.perfis (id, nome, email, papel, parceiro_id, is_responsavel_parceiro, ativo) values ($1, 'Pessoa', $2, 'parceiro', $3, $4, true)", [id, `${id}@x.com.br`, e, lider]);
  }
  return { emp, lead, plano, outra };
}
const objetivos = async (q: Q, u: string, p: string | null = null) => { await q.como(u); return (await q.um("select public.objetivos_empresa($1) o", [p])).o as any[]; };
const mes = async (q: Q, atras: number) => (await q.um("select to_char(date_trunc('month', public.hoje()) - make_interval(months => $1), 'YYYY-MM-DD') m", [atras])).m as string;
async function lancar(q: Q) {
  const l: any[] = [];
  for (const m of [4, 3]) l.push({ mes: await mes(q, m), vendedor: "Ana", valor: 60000, vendas: 6, propostas: 20 }, { mes: await mes(q, m), vendedor: "Bruno", valor: 40000, vendas: 4, propostas: 20 });
  for (const m of [2, 1]) l.push({ mes: await mes(q, m), vendedor: "ana", valor: 80000, vendas: 8, propostas: 20 }, { mes: await mes(q, m), vendedor: "Bruno", valor: 45000, vendas: 2, propostas: 20 });
  l.push({ mes: await mes(q, 0), vendedor: "Ana", valor: 1000, vendas: 1, propostas: 1 });
  await q.como(DONA);
  await q.um("select public.vendas_salvar($1::jsonb, $2::jsonb)", [JSON.stringify(l), JSON.stringify([{ mes: await mes(q, 1), valor: 130000 }])]);
}

describe("Objetivos a partir do plano", () => {
  it("publicar monta os objetivos, lê metas em texto e liga as tarefas", () =>
    transacao(async (q) => {
      await empresaComPlano(q);
      const o = await objetivos(q, DONA);
      expect(o.map((x) => x.titulo)).toEqual(["Chegar aos números combinados no plano", "Saber de onde vem cada venda", "Acompanhar toda semana"]);
      const [geral, m1] = o;
      expect(geral.resultados[0]).toMatchObject({ titulo: "Faturamento do mês", fonte: "faturamento", base: 100000, meta: 150000, atual: null, direcao: "subir" });
      expect(geral.resultados[1]).toMatchObject({ titulo: "Margem", meta: null, meta_texto: "A definir após medição", base_texto: "Ausente", pct: null });
      expect(m1.resultados[0]).toMatchObject({ unidade: "%", base: 40, meta: 20, direcao: "descer", medir: true });
      expect(m1.resultados[1]).toMatchObject({ titulo: "Metas publicadas", tipo: "entrega", base: 0, meta: 1 });
      expect(m1.tarefas).toEqual({ total: 2, feitas: 0 });
      // Sem resultado para medir, o objetivo anda pelas tarefas
      expect(o[2]).toMatchObject({ por_tarefas: true, pct: 0 });
    }));

  it("o consultor pode escrever os objetivos no plano, e um plano novo arquiva os antigos", () =>
    transacao(async (q) => {
      const { emp, lead } = await empresaComPlano(q, { okrs: [{ titulo: "Vender mais com o mesmo time", mes_inicio: 1, mes_fim: 2, resultados: [{ titulo: "Ticket médio", base: 100, meta: 150, unidade: "R$", fonte: "ticket" }] }] });
      const o = await objetivos(q, DONA);
      expect(o).toHaveLength(1);
      expect(o[0]).toMatchObject({ titulo: "Vender mais com o mesmo time", tarefas: { total: 3 } });
      await q.sistema();
      const novo = (await q.um("insert into public.planos_empresa (indicacao_id, parceiro_id, origem, situacao, conteudo, inicio, fim) values ($1, $2, 'consultoria', 'rascunho', '{}', current_date, current_date + 90) returning id", [lead, emp])).id;
      await q.um("update public.planos_empresa set situacao = 'arquivado' where parceiro_id = $1 and situacao = 'publicado' returning id", [emp]);
      await q.sql("update public.planos_empresa set situacao = 'publicado', publicado_em = now() where id = $1", [novo]);
      expect(await objetivos(q, DONA)).toEqual([]);
    }));
});

describe("Medir e mudar", () => {
  it("medir move o avanço; qualquer conta mede, só a principal muda, e outra empresa não chega", () =>
    transacao(async (q) => {
      const { emp } = await empresaComPlano(q);
      const kr = (await objetivos(q, UNIDADE))[1].resultados[0].id;
      await q.um("select public.resultados_medir($1::jsonb)", [JSON.stringify([{ id: kr, valor: 30, nota: "Primeira semana" }])]);
      let r = (await objetivos(q, DONA))[1].resultados[0];
      expect(r).toMatchObject({ atual: 30, pct: 50, medir: false });
      // Medir de novo no mesmo dia corrige
      await q.um("select public.resultados_medir($1::jsonb)", [JSON.stringify([{ id: kr, valor: 18 }])]);
      r = (await objetivos(q, DONA))[1].resultados[0];
      expect(r).toMatchObject({ atual: 18, pct: 100, historico: [{ valor: 18, nota: "Primeira semana" }] });
      await q.como(UNIDADE);
      expect(await q.falha("select public.objetivo_salvar('{\"titulo\":\"Outro\"}'::jsonb)")).toContain(RESERVADO);
      expect(await q.falha("select public.resultado_apagar($1)", [kr])).toContain(RESERVADO);
      await q.como(OUTRA);
      expect(await q.falha("select public.resultados_medir($1::jsonb)", [JSON.stringify([{ id: kr, valor: 1 }])])).toContain("não encontrado");
      expect(await q.falha("select public.objetivos_empresa($1)", [emp])).toContain("Sem permissão");
      expect(await q.sql("select 1 from public.resultados_chave")).toHaveLength(0);
      await q.como(null);
      expect(await q.falha("select public.objetivos_empresa()")).toMatch(/permission denied/);
    }));

  it("a conta principal cria, ajusta e apaga; a Wise também, dizendo a empresa", () =>
    transacao(async (q) => {
      const { emp } = await empresaComPlano(q);
      await q.como(DONA);
      const o = (await q.um("select public.objetivo_salvar($1::jsonb) id", [JSON.stringify({ titulo: "Reativar clientes", inicio: "2026-01-01", prazo: "2026-02-01" })])).id;
      expect(await q.falha("select public.objetivo_salvar($1::jsonb)", [JSON.stringify({ titulo: "Datas trocadas", inicio: "2026-02-01", prazo: "2026-01-01" })])).toContain("depois do começo");
      expect(await q.falha("select public.resultado_salvar($1::jsonb)", [JSON.stringify({ objetivo_id: o, titulo: "Sem meta" })])).toContain("aonde quer chegar");
      const k = (await q.um("select public.resultado_salvar($1::jsonb) id", [JSON.stringify({ objetivo_id: o, titulo: "Clientes de volta", base: 0, meta: 10 })])).id;
      await q.como(U.consultor);
      expect(await q.falha("select public.objetivos_empresa()")).toContain("Diga qual é a empresa");
      await q.um("select public.resultado_salvar($1::jsonb, $2)", [JSON.stringify({ id: k, titulo: "Clientes de volta", base: 0, meta: 12 }), emp]);
      expect((await objetivos(q, DONA)).at(-1)).toMatchObject({ titulo: "Reativar clientes", do_plano: false, resultados: [{ meta: 12 }] });
      await q.um("select public.objetivo_apagar($1)", [o]);
      expect(await objetivos(q, DONA)).toHaveLength(3);
    }));
});

describe("Cronograma", () => {
  it("calcula o começo pelo que a tarefa depende e guarda o prazo do plano quando ele muda", () =>
    transacao(async (q) => {
      const { emp } = await empresaComPlano(q);
      await q.como(DONA);
      const ler = async () => (await q.um("select public.cronograma_empresa() c")).c;
      let c = await ler();
      expect(c.meses).toHaveLength(2);
      const [a1, a2] = c.tarefas;
      expect(a2.depende).toEqual([a1.id]);
      expect(a2.inicio > a1.prazo && a2.inicio <= a2.prazo).toBe(true);
      expect(a1.atrasada).toBe(true);
      await q.sql("update public.tarefas_empresa set prazo = prazo + 5, inicio = prazo + 1, prazo_plano = null where id = $1", [a2.id]);
      c = await ler();
      expect(c.tarefas.find((t: any) => t.id === a2.id)).toMatchObject({ desvio: 5, prazo_plano: a2.prazo });
      // O começo nunca passa do prazo
      await q.sql("update public.tarefas_empresa set inicio = prazo + 10 where id = $1", [a1.id]);
      expect((await ler()).tarefas.find((t: any) => t.id === a1.id).inicio).toBe(a1.prazo);
      // Objetivo de outra empresa não entra na tarefa
      await q.como(OUTRA);
      const alheio = (await q.um("select public.objetivo_salvar('{\"titulo\":\"De outra empresa\"}'::jsonb) id")).id;
      await q.como(DONA);
      expect(await q.falha("update public.tarefas_empresa set objetivo_id = $2 where id = $1", [a1.id, alheio])).toContain("outra empresa");
      // A unidade não vê a tarefa de outra conta
      await q.sql("update public.tarefas_empresa set responsavel_perfil_id = $2 where id = $1", [a1.id, DONA]);
      await q.como(UNIDADE);
      expect((await ler()).tarefas.map((t: any) => t.id)).not.toContain(a1.id);
      await q.como(U.consultor);
      expect((await q.um("select public.cronograma_empresa($1) c", [emp])).c.tarefas).toHaveLength(3);
    }));
});

describe("Vendas: antes e depois", () => {
  it("compara as médias, ignora o mês em aberto e junta o mesmo vendedor", () =>
    transacao(async (q) => {
      await empresaComPlano(q);
      await lancar(q);
      const r = (await q.um("select public.resultados_empresa() r")).r;
      expect(r.antes).toMatchObject({ meses: 2, faturamento: 100000, vendedores: 2, por_vendedor: 50000, ticket: 10000, conversao: 25 });
      expect(r.depois).toMatchObject({ meses: 2, faturamento: 125000, por_vendedor: 62500, ticket: 12500, conversao: 25 });
      expect(r.variacao).toMatchObject({ faturamento: 25, por_vendedor: 25, ticket: 25, conversao: 0, vendedores: 0 });
      expect(r.serie).toHaveLength(5);
      expect(r.serie.at(-1)).toMatchObject({ parcial: true, fase: "depois" });
      expect(r.serie.at(-2)).toMatchObject({ meta: 130000, valor: 125000 });
      expect(r.vendedores).toHaveLength(2);
      expect(r.vendedores[0]).toMatchObject({ antes: 60000, depois: 80000, variacao: 33.3, parte: 64 });
      // O resultado ligado às vendas anda sozinho: base do antes, valor do último mês fechado
      expect((await objetivos(q, DONA))[0].resultados[0]).toMatchObject({ base: 100000, atual: 125000, pct: 50 });
    }));

  it("reenviar o mês corrige sem somar; a unidade não vê valores nem lança", () =>
    transacao(async (q) => {
      await empresaComPlano(q);
      await lancar(q);
      await q.um("select public.vendas_salvar($1::jsonb)", [JSON.stringify([{ mes: await mes(q, 1), vendedor: "Ana", valor: 90000 }])]);
      let r = (await q.um("select public.resultados_empresa() r")).r;
      expect(r.serie.at(-2)).toMatchObject({ valor: 90000, vendas: null, vendedores: 1 });
      await q.um("select public.vendas_salvar('[]'::jsonb, '[]'::jsonb, array[$1::date])", [await mes(q, 1)]);
      r = (await q.um("select public.resultados_empresa() r")).r;
      expect(r.serie).toHaveLength(4);
      expect(await q.falha("select public.vendas_salvar($1::jsonb)", [JSON.stringify([{ mes: "2199-01-01", valor: 1 }])])).toContain("fora do período");
      await q.como(UNIDADE);
      expect(await q.falha("select public.resultados_empresa()")).toContain("conta principal");
      expect(await q.falha("select public.vendas_salvar('[]'::jsonb)")).toContain(RESERVADO);
      const kr = (await objetivos(q, UNIDADE))[0].resultados[0];
      expect(kr).toMatchObject({ reservado: true, base: null, atual: null, meta: null });
      expect((await q.um("select public.projeto_empresa() p")).p.vendas).toBeNull();
      expect(await q.sql("select 1 from public.vendas_empresa")).toHaveLength(0);
    }));
});

describe("O que o parceiro que indicou vê", () => {
  // Acordo da consultoria (migração 113): quem indicou acompanha a etapa, o diagnóstico, o plano, as tarefas e os resultados
  it("com o acordo aceito, vê o avanço e as vendas em reais, nunca os nomes dos vendedores", () =>
    transacao(async (q) => {
      const { emp, lead } = await empresaComPlano(q);
      await lancar(q);
      const ver = async () => { await q.sistema(); return (await q.um("select public._acompanhamento_do_cliente($1) a", [lead])).a; };
      const a = await ver();
      expect(a.projeto.objetivos).toHaveLength(3);
      expect(a.projeto.fase).toBe("execucao");
      expect(a.projeto.resultado).toEqual({ variacao: 25, meses: 2, antes: 100000, depois: 125000 });
      expect(JSON.stringify(a.projeto)).not.toMatch(/Ana|Bruno/);
      // Sem o aceite, o parceiro acompanha as etapas, mas não vê os resultados
      await q.sql("delete from public.acordos_respostas");
      expect((await ver()).projeto.resultado).toBeNull();
      await q.como(DONA);
      expect((await q.um("select public.projeto_empresa() p")).p).toMatchObject({ fase: "execucao", plano: { mes: expect.any(Number) }, vendas: { variacao: 25, falta_mes: null }, tarefas: { total: 3 } });
      await q.como(OUTRA);
      expect(await q.falha("select public.projeto_empresa($1)", [emp])).toContain("Sem permissão");
    }));
});
