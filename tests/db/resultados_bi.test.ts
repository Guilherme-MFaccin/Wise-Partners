// Migração 108 (01/2027): o BI de Resultados da Gestão. Cada número é conferido contra uma consulta direta e contra a lista que o explica.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

const VISOES = ["geral", "parceiros", "clientes", "rfp", "dinheiro", "time"] as const;
const bi = async (q: Q, visao: string, dias = 90) => (await q.um("select public.resultados_bi($1, public.hoje() - $2::int, public.hoje()) r", [visao, dias - 1])).r;
const lista = (q: Q, chave: string, item: string | null = null, dias = 90) =>
  q.sql("select * from public.resultados_bi_lista($1, public.hoje() - $2::int, public.hoje(), $3)", [chave, dias - 1, item]);

type Caso = { parceiro?: string; dias: number; etapa?: string; reuniao?: number; fechou?: number; pontual?: number; nome?: string };
// Uma indicação do parceiro para a Wise, com as datas contadas para trás a partir de hoje
async function indicar(q: Q, { parceiro = P.B, dias, etapa = "em_contato", reuniao, fechou, pontual, nome = "Cliente BI" }: Caso): Promise<string> {
  const wise = await q.um("select id from public.empresas_grupo where codigo = 'wise'");
  const cli = await q.um("insert into public.clientes (razao_social, contato_nome, consentimento) values ($1, 'Ana', true) returning id", [nome]);
  const r = await q.um(`insert into public.indicacoes (sentido, parceiro_id, empresa_grupo_id, cliente_id, origem, data, etapa, etapa_desde, created_at, data_reuniao, data_fechamento, valor_pontual)
    values ('parceiro_para_grupo', $1, $2, $3, 'reuniao', public.hoje() - $4::int, $5, now() - make_interval(days => $4::int), now() - make_interval(days => $4::int), public.hoje() - $6::int, public.hoje() - $7::int, $8) returning id`,
    [parceiro, wise.id, cli.id, dias, etapa, reuniao ?? null, fechou ?? null, pontual ?? null]);
  return r.id;
}
// Sem as automações de etapa: o teste monta o passado pronto
const montar = async (q: Q, fn: () => Promise<void>) => {
  await q.sistema();
  await q.sql("set local session_replication_role = replica");
  await fn();
  await q.sql("set local session_replication_role = origin");
  await q.como(U.parcerias);
};

describe("Quem vê os resultados", () => {
  it("só a Gestão abre os números e as listas, e as contas de apoio não são chamadas de fora", () =>
    transacao(async (q) => {
      for (const u of [U.consultor, U.comercial, U.parceiroB, null]) {
        await q.como(u);
        expect(await q.falha("select public.resultados_bi('geral', public.hoje() - 89, public.hoje())")).toMatch(/permiss/i);
        expect(await q.falha("select * from public.resultados_bi_lista('contratos', public.hoje() - 89, public.hoje())")).toMatch(/permiss/i);
      }
      await q.como(U.parcerias);
      for (const v of VISOES) expect((await bi(q, v)).visao).toBe(v);
      expect(await q.falha("select * from public._bi_clientes()")).toMatch(/permission denied/i);
      expect(await q.falha("select * from public._bi_comissoes()")).toMatch(/permission denied/i);
    }));

  it("recusa período ao contrário, visão e lista que não existem", () =>
    transacao(async (q) => {
      await q.como(U.parcerias);
      expect(await q.falha("select public.resultados_bi('geral', public.hoje(), public.hoje() - 5)")).toContain("Período inválido");
      expect(await q.falha("select public.resultados_bi('outra', public.hoje() - 5, public.hoje())")).toContain("Visão inválida");
      expect(await q.falha("select * from public.resultados_bi_lista('outra', public.hoje() - 5, public.hoje())")).toContain("Lista inválida");
    }));
});

describe("Números contra consultas diretas", () => {
  it("contratos, vendas e o período anterior de mesma duração", () =>
    transacao(async (q) => {
      await q.como(U.parcerias);
      const g0 = (await bi(q, "geral", 30)).dados.contratos, d0 = (await bi(q, "dinheiro", 30)).dados.contratos;
      await montar(q, async () => {
        await indicar(q, { dias: 50, etapa: "fechada", reuniao: 40, fechou: 5, pontual: 10000 });
        await indicar(q, { dias: 50, etapa: "fechada", reuniao: 40, fechou: 29, pontual: 5000 });
        await indicar(q, { dias: 80, etapa: "fechada", reuniao: 60, fechou: 30, pontual: 700 }); // já é do período anterior
        await indicar(q, { dias: 80, etapa: "fechada", reuniao: 60, fechou: 10 }); // sem valor informado
      });
      const g = (await bi(q, "geral", 30)).dados.contratos, d = (await bi(q, "dinheiro", 30)).dados.contratos;
      expect([g.atual - g0.atual, g.anterior - g0.anterior, g.valor - g0.valor, g.sem_valor - g0.sem_valor]).toEqual([3, 1, 15000, 1]);
      expect([d.n - d0.n, d.atual - d0.atual, d.anterior - d0.anterior]).toEqual([3, 15000, 700]);
      await q.sistema();
      const direto = await q.um(`select count(*)::int n from public.indicacoes i join public.empresas_grupo e on e.id = i.empresa_grupo_id
        where e.codigo = 'wise' and i.sentido = 'parceiro_para_grupo' and i.etapa = 'fechada' and i.data_fechamento between public.hoje() - 29 and public.hoje()`);
      expect(g.atual).toBe(direto.n);
    }));

  it("o que a Wise indica ao parceiro não entra no caminho", () =>
    transacao(async (q) => {
      await q.como(U.parcerias);
      const antes = (await bi(q, "geral")).dados.contratos.indicados;
      await montar(q, async () => { const id = await indicar(q, { dias: 3 }); await q.sql("update public.indicacoes set sentido = 'grupo_para_parceiro' where id = $1", [id]); });
      expect((await bi(q, "geral")).dados.contratos.indicados).toBe(antes);
    }));

  it("parado é quem está há mais de 14 dias sem passo", () =>
    transacao(async (q) => {
      await q.como(U.parcerias);
      const a = (await bi(q, "clientes")).dados;
      await montar(q, async () => { await indicar(q, { dias: 14 }); await indicar(q, { dias: 15 }); });
      const b = (await bi(q, "clientes")).dados;
      expect([b.abertos - a.abertos, b.parados - a.parados]).toEqual([2, 1]);
    }));

  it("comissões por estado e tarefas vencidas batem com as tabelas", () =>
    transacao(async (q) => {
      await montar(q, async () => {
        const i = await indicar(q, { dias: 40, etapa: "fechada", fechou: 10, pontual: 10000 });
        await q.sql(`insert into public.comissoes (indicacao_id, parceiro_id, beneficiario, percentual, base_descricao, base_valor, valor, estado, paga_em, parcela)
          values ($1, $2, 'parceiro', 6, 'Venda', 10000, 600, 'a_pagar', null, 'pontual'), ($1, $2, 'parceiro', 6, 'Venda', 5000, 300, 'paga', now(), 'continuo')`, [i, P.B]);
        await q.sql("insert into public.tarefas (titulo, status, prazo, responsavel_id, parceiro_id) values ('Ligar', 'a_fazer', public.hoje() - 1, $1, $2), ('Hoje', 'a_fazer', public.hoje(), $1, $2)", [U.parcerias, P.B]);
      });
      const d = (await bi(q, "dinheiro")).dados, t = (await bi(q, "time")).dados;
      await q.sistema();
      const k = await q.um(`select coalesce(sum(valor) filter (where estado in ('a_pagar', 'nf_recebida')), 0)::float a_pagar, coalesce(sum(valor) filter (where estado = 'paga' and (paga_em at time zone 'America/Sao_Paulo')::date > public.hoje() - 90), 0)::float paga
        from public.comissoes where beneficiario <> 'grupo'`);
      expect([d.a_pagar.valor, d.paga.atual]).toEqual([k.a_pagar, k.paga]);
      const v = await q.um("select count(*)::int n from public.tarefas where status not in ('feito', 'cancelada') and prazo < public.hoje()");
      expect(v.n).toBeGreaterThan(0);
      expect(t.vencidas).toBe(v.n);
    }));

  it("a categoria vem do pedido, nunca da área de quem foi convidado", () =>
    transacao(async (q) => {
      await q.como(U.parcerias);
      const antes = (await bi(q, "rfp")).dados;
      let erp = "";
      await montar(q, async () => {
        const cats = await q.sql("select id from public.categorias order by nome limit 2");
        erp = cats[0].id;
        const wise = await q.um("select id from public.empresas_grupo where codigo = 'wise'");
        for (const cat of [cats[1].id, null]) {
          const p = await q.um(`insert into public.pedidos_rfp (empresa_grupo_id, cliente_nome, titulo, necessidade, estado, etapa, categorias_sugeridas, consultor_id)
            values ($1, 'Compradora', 'Pedido BI', 'Teste', 'publicado', 'convites', $2::jsonb, $3) returning id`, [wise.id, JSON.stringify(cat ? [{ categoria_id: cat }] : []), U.consultor]);
          await q.sql("insert into public.rfp_participantes (pedido_id, parceiro_id, nome, situacao, convite_em) values ($1, $2, 'Proposta A', 'convidado', public.hoje() - 3)", [p.id, P.B]);
        }
        await q.sql("delete from public.parceiro_categorias where parceiro_id = $1", [P.B]);
        await q.sql("insert into public.parceiro_categorias (parceiro_id, categoria_id, principal) values ($1, $2, true)", [P.B, erp]);
      });
      const d = (await bi(q, "rfp")).dados;
      const pedidos = (x: any, id: string) => x.categorias.find((c: any) => c.categoria_id === id)?.pedidos ?? 0;
      expect(pedidos(d, erp)).toBe(pedidos(antes, erp));
      expect([d.sem_categoria - antes.sem_categoria, d.esperando - antes.esperando, d.abertos - antes.abertos]).toEqual([1, 2, 2]);
    }));

  it("conta de demonstração fica fora de tudo", () =>
    transacao(async (q) => {
      await montar(q, async () => { await indicar(q, { dias: 20, etapa: "fechada", fechou: 2, pontual: 9000 }); });
      const antes = (await bi(q, "geral")).dados;
      const dele = (await q.sql("select l.id from public.resultados_bi_lista('contratos', public.hoje() - 89, public.hoje()) l join public.indicacoes i on i.id::text = l.id where i.parceiro_id = $1", [P.B])).length;
      expect(dele).toBeGreaterThan(0);
      await montar(q, async () => { await q.sql("update public.parceiros set demonstracao = true where id = $1", [P.B]); });
      const depois = (await bi(q, "geral")).dados;
      expect(depois.contratos.atual).toBe(antes.contratos.atual - dele);
      expect((await lista(q, "caminho_empresas", "entrou")).some((l) => l.id === P.B)).toBe(false);
      expect((await lista(q, "contratos")).some((l) => l.titulo === "Cliente BI")).toBe(false);
    }));
});

describe("Amostra pequena", () => {
  it("não dá porcentagem nem ponto de trava com menos de 10 casos", () =>
    transacao(async (q) => {
      await montar(q, async () => {
        await q.sql("delete from public.comissoes"); await q.sql("delete from public.indicacoes"); await q.sql("delete from public.cadastros_cliente");
        for (let i = 0; i < 9; i++) await indicar(q, { dias: 5, reuniao: i < 2 ? 1 : undefined });
      });
      const passo = async () => (await bi(q, "geral")).dados.caminho.passos.find((p: any) => p.chave === "reuniao");
      expect(await passo()).toMatchObject({ total: 2, base: 9, taxa: null });
      await montar(q, async () => { await indicar(q, { dias: 5 }); });
      expect(await passo()).toMatchObject({ total: 2, base: 10, taxa: 20 });
    }));

  it("sem programa no período anterior, avisa que não há comparação", () =>
    transacao(async (q) => {
      await montar(q, async () => {
        await q.sql("update public.parceiros set created_at = now() - interval '20 days', data_assinatura = null, select_desde = null");
        await q.sql("delete from public.termos_aceites");
      });
      expect((await bi(q, "geral", 30)).periodo.comparacao).toBe("sem");
      expect((await bi(q, "geral", 15)).periodo.comparacao).toBe("parcial");
      expect((await bi(q, "geral", 7)).periodo.comparacao).toBe("completa");
    }));
});

describe("Cada número abre a lista que o explica", () => {
  it("o total da lista é o número da tela, em todas as visões", () =>
    transacao(async (q) => {
      await montar(q, async () => {
        await indicar(q, { dias: 70, etapa: "fechada", reuniao: 60, fechou: 12, pontual: 8000 });
        await indicar(q, { dias: 45, etapa: "proposta", reuniao: 30 });
        await indicar(q, { dias: 30, etapa: "perdida" });
        await indicar(q, { dias: 2, parceiro: P.A });
        await indicar(q, { dias: 200, parceiro: P.C, etapa: "nutricao" });
        await q.sql("insert into public.tarefas (titulo, status, prazo, concluida_em, responsavel_id) values ('A', 'feito', public.hoje(), now(), $1), ('B', 'feito', public.hoje() - 9, now(), $1), ('C', 'a_fazer', public.hoje() - 2, null, null)", [U.parcerias]);
      });
      const [g, p, c, r, d, t] = (await Promise.resolve().then(async () => { const x = []; for (const v of VISOES) x.push((await bi(q, v)).dados); return x; })) as any[];
      const pares: [string, string | null, number][] = [
        ["contratos", null, g.contratos.atual], ["clientes_na_mesa", null, g.contratos.na_mesa],
        ...g.caminho.passos.map((x: any) => [x.lado === "parceiro" ? "caminho_empresas" : "caminho_clientes", x.chave, x.total]),
        ["parceiros_indicaram", null, p.indicaram.atual], ["parceiros_aptos", null, p.aptos], ["parceiros_aptos_periodo", null, p.aptos_periodo.atual], ["parceiros_entraram", null, p.entraram.atual], ["parceiros_primeira", null, p.primeira.casos],
        ...p.ativacao.map((x: any) => ["parceiros_ativacao", x.chave, x.n]), ...p.niveis.map((x: any) => ["parceiros_nivel", x.nivel, x.n]),
        ["clientes_abertos", null, c.abertos], ["clientes_parados", null, c.parados], ["clientes_indicados", null, c.indicados.atual], ...c.passos.map((x: any) => ["clientes_passo", x.chave, x.n]),
        ["empresas_consultoria", null, c.consultoria.empresas], ["empresas_usaram", null, c.consultoria.usaram], ["empresas_vendas", null, c.vendas.empresas],
        ["pedidos_abertos", null, r.abertos], ["pedidos_novos", null, r.novos.atual], ["pedidos_contratados", null, r.contratados.atual], ["fornecedores_esperando", null, r.esperando], ["fornecedores_resposta", null, r.resposta.casos],
        ...r.etapas.map((x: any) => ["pedidos_etapa", x.chave, x.n]), ...r.categorias.map((x: any) => ["pedidos_categoria", x.categoria_id ?? x.nome, x.pedidos]), ["pedidos_categoria", "sem", r.sem_categoria],
        ["comissoes_a_pagar", null, d.a_pagar.n], ["comissoes_receber", null, d.receber.n], ...d.estados.map((x: any) => ["comissoes_estado", x.chave, x.n]),
        ["tarefas_vencidas", null, t.vencidas], ["tarefas_abertas", null, t.abertas], ["tarefas_no_prazo", null, t.feitas.no_prazo], ["tarefas_com_atraso", null, t.feitas.com_atraso],
        ["conversas_esperando", null, t.esperando], ["primeiro_contato", null, t.contato.casos], ["clientes_sem_contato", null, t.sem_contato], ["empresas_dono", "ninguem", t.sem_dono],
        ...t.pessoas.flatMap((x: any) => [["empresas_dono", x.id ?? "ninguem", x.empresas], ["clientes_dono", x.id ?? "ninguem", x.clientes], ["tarefas_vencidas", x.id ?? "ninguem", x.vencidas], ["conversas_esperando", x.id ?? "ninguem", x.esperando]]),
      ];
      const achado = [];
      for (const [chave, item] of pares) achado.push([chave, item, (await lista(q, chave, item)).length]);
      expect(achado).toEqual(pares);
      // Cada empresa ativa cai em uma situação e em um nível só
      const soma = (x: any[]) => x.reduce((a, b) => a + b.n, 0);
      expect(soma(p.ativacao)).toBe(soma(p.niveis));
      expect(soma(c.passos)).toBe(c.abertos + (c.passos.find((x: any) => x.chave === "concluiu")?.n ?? 0));
    }));
});
