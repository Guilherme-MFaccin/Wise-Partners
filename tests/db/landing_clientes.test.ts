// Landing page do cliente do parceiro (FO-10): link por parceiro, cadastro com ICP, autodiagnóstico 5x5 e o que o parceiro vê.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, matriz5x5, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

async function link(q: Q, parceiro = P.A) {
  await q.sistema();
  return (await q.um("select public.garantir_link_cliente($1) as c", [parceiro])).c as string;
}

function dados(codigo: string, extra: Record<string, unknown> = {}) {
  return {
    codigo, nome: "Carla Lima", email: "carla@industria.com.br", whatsapp: "(44) 98888-0000", empresa: "Indústria Exemplo",
    cnpj: "11.222.333/0001-81", cargo: "Diretora comercial", faturamento_faixa: "300k_500k", vendedores: "6",
    segmento: "Indústria", desafio: "Previsibilidade", aceite_privacidade: true, aceite_acordo: true, utm_source: "whatsapp", ...extra,
  };
}

describe("Página do cliente do parceiro", () => {
  it("cria um link por parceiro com contrato e recusa parceiro sem contrato", () =>
    transacao(async (q) => {
      const a1 = await link(q);
      const a2 = await link(q);
      expect(a1).toBe(a2);
      // O link leva o nome da empresa
      expect(a1).toBe("parceiroalfa");
      expect(await q.falha("select public.garantir_link_cliente($1)", [P.D])).toMatch(/aceitaram os termos/);
    }));

  it("no perfil (faixa mínima e dois vendedores) vira lead com tarefa; fora do perfil vai para o formulário guiado", () =>
    transacao(async (q) => {
      const c = await link(q);
      const cadastrar = async (extra: Record<string, unknown>) => (await q.um("select public.cadastrar_cliente_parceiro($1::jsonb) as r", [JSON.stringify(dados(c, extra))])).r;
      const icp = await cadastrar({ vendedores: "2" });
      expect(icp).toMatchObject({ icp: true, caminho: "lead", parceiro: "Parceiro Alfa" });
      const lead = await q.um("select id, etapa from public.indicacoes where cadastro_id = $1", [icp.id]);
      expect(lead.etapa).toBe("em_contato");
      expect((await q.sql("select titulo from public.tarefas where indicacao_id = $1 and tipo = 'oportunidade' and status = 'a_fazer'", [lead.id])))
        .toEqual([{ titulo: "Agendar o diagnóstico com Indústria Exemplo" }]);
      const fora = await cadastrar({ faturamento_faixa: "ate_130k", cnpj: "22.333.444/0001-81", email: "fora@faixa.com.br" });
      const sozinho = await cadastrar({ vendedores: "1", cnpj: "33.444.555/0001-81", email: "um@vendedor.com.br" });
      for (const x of [fora, sozinho]) {
        expect(x).toMatchObject({ icp: false, caminho: "solo" });
        expect(await q.sql("select 1 from public.indicacoes where cadastro_id = $1", [x.id])).toEqual([]);
      }
      const s = await q.sql("select caminho, status from public.cadastros_cliente where parceiro_id = $1 order by caminho", [P.A]);
      expect(s).toEqual([{ caminho: "lead", status: "cadastrado" }, { caminho: "solo", status: "formulario" }, { caminho: "solo", status: "formulario" }]);
      expect((await q.um("select count(*)::int n from public.notificacoes where tipo = 'cliente_link'")).n).toBeGreaterThan(0);
    }));

  it("respeita a faixa mínima de faturamento quando configurada", () =>
    transacao(async (q) => {
      const c = await link(q);
      await q.sql("update public.config_landing_cliente set icp_faturamento_min = '500k_1m' where id = 1");
      const r = (await q.um("select public.cadastrar_cliente_parceiro($1::jsonb) as r", [JSON.stringify(dados(c, { vendedores: "10" }))])).r;
      expect(r.icp).toBe(false);
    }));

  it("recusa link inválido, campo que falta e quem não aceita a privacidade ou o acordo", () =>
    transacao(async (q) => {
      const c = await link(q);
      const recusa = (codigo: string, extra: Record<string, unknown> = {}) => q.falha("select public.cadastrar_cliente_parceiro($1::jsonb)", [JSON.stringify(dados(codigo, extra))]);
      expect(await recusa("naoexiste")).toMatch(/Link inválido/);
      expect(await recusa(c, { aceite_privacidade: false })).toMatch(/política de privacidade/);
      expect(await recusa(c, { empresa: " " })).toMatch(/Preencha/);
      expect(await recusa(c, { faturamento_faixa: "x" })).toMatch(/faixa de faturamento/);
      for (const cnpj of ["", "123", undefined]) expect(await recusa(c, { cnpj })).toMatch(/CNPJ/);
      for (const vendedores of ["", "muitos", undefined]) expect(await recusa(c, { vendedores })).toMatch(/quantas pessoas vendem/);
      for (const aceite_acordo of [false, undefined]) expect(await recusa(c, { aceite_acordo })).toMatch(/acordo da consultoria/);
      expect(await q.sql("select 1 from public.cadastros_cliente where parceiro_id = $1", [P.A])).toEqual([]);
    }));

  it("a mesma empresa com outro e-mail não entra duas vezes, e o aviso diz com quem falar", () =>
    transacao(async (q) => {
      const c = await link(q);
      await q.um("select public.cadastrar_cliente_parceiro($1::jsonb) as r", [JSON.stringify(dados(c))]);
      expect(await q.falha("select public.cadastrar_cliente_parceiro($1::jsonb)", [JSON.stringify(dados(c, { email: "outra@industria.com.br" }))])).toMatch(/já tem cadastro no Wise Partners/);
      // O mesmo e-mail segue para a retomada
      expect((await q.um("select public.cadastrar_cliente_parceiro($1::jsonb) as r", [JSON.stringify(dados(c))])).r).toMatchObject({ existente: true });
    }));

  it("calcula a Matriz 5x5 no banco, com o pilar mais frágil e o nível", () =>
    transacao(async (q) => {
      const c = await link(q);
      const r = (await q.um("select public.cadastrar_cliente_parceiro($1::jsonb) as r", [JSON.stringify(dados(c, { vendedores: "2" }))])).r;
      await q.falha("select public.registrar_diagnostico_cliente($1, 'errada', $2::jsonb)", [r.id, JSON.stringify(matriz5x5(() => 3))]);
      await q.falha("select public.registrar_diagnostico_cliente($1, $2, $3::jsonb)", [r.id, r.chave, JSON.stringify({ "identidade.estrategia": 3 })]);
      const res = (await q.um("select public.registrar_diagnostico_cliente($1, $2, $3::jsonb) as r",
        [r.id, r.chave, JSON.stringify(matriz5x5((p) => (p === 3 ? 1 : 4)))])).r;
      expect(res.pilar_mais_fragil).toBe("expansao");
      expect(res.pilares.find((x: any) => x.chave === "expansao")).toMatchObject({ media: 1, percentual: 0 });
      expect(res.pilares.find((x: any) => x.chave === "identidade")).toMatchObject({ media: 4, percentual: 75 });
      expect(res.media).toBe(3.4);
      expect(res.nivel).toBe("estruturado");
      expect(res.hub_url).toMatch(/^https:\/\//);
      expect((await q.um("select status from public.cadastros_cliente where id = $1", [r.id])).status).toBe("diagnostico_feito");
    }));

  it("quem indicou vê os próprios clientes com o resultado, os outros parceiros não; a chave não sai pela API", () =>
    transacao(async (q) => {
      const c = await link(q);
      const um = (await q.um("select public.cadastrar_cliente_parceiro($1::jsonb) as r", [JSON.stringify(dados(c, { vendedores: "1" }))])).r;
      // A marca antiga chega em falso e não vale mais
      const dois = (await q.um("select public.cadastrar_cliente_parceiro($1::jsonb) as r",
        [JSON.stringify(dados(c, { vendedores: "1", empresa: "Segunda SA", cnpj: "22.333.444/0001-81", email: "rui@segunda.com.br", autoriza_parceiro: false }))])).r;
      for (const x of [um, dois]) await q.um("select public.registrar_diagnostico_cliente($1, $2, $3::jsonb)", [x.id, x.chave, JSON.stringify(matriz5x5(() => 2))]);

      await q.como(U.parceiroA);
      const lista = await q.sql("select empresa, resultado is not null as tem from public.clientes_do_link()");
      expect(lista).toHaveLength(2);
      expect(lista).toEqual(expect.arrayContaining([{ empresa: "Segunda SA", tem: true }, { empresa: "Indústria Exemplo", tem: true }]));
      expect(await q.sql("select id, empresa from public.cadastros_cliente")).toEqual([]);
      await q.falha("select * from public.clientes_do_link($1)", [P.B]);
      expect(await q.falha("select public.cadastrar_cliente_parceiro($1::jsonb)", [JSON.stringify(dados(c))])).toMatch(/permission denied/);

      await q.como(U.parceiroB);
      expect(await q.sql("select * from public.clientes_do_link()")).toEqual([]);

      await q.como(U.parcerias);
      expect((await q.sql("select empresa from public.cadastros_cliente")).length).toBe(2);
      await q.falha("select chave from public.cadastros_cliente");
    }));

  it("link liberado sem contrato funciona só para o parceiro marcado", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("insert into public.links_cliente (parceiro_id, codigo) values ($1, 'deltasem01')", [P.D]);
      await q.falha("select public.cadastrar_cliente_parceiro($1::jsonb)", [JSON.stringify(dados("deltasem01"))]);
      await q.sql("update public.links_cliente set liberado_sem_contrato = true where codigo = 'deltasem01'");
      const r = (await q.um("select public.cadastrar_cliente_parceiro($1::jsonb) as r", [JSON.stringify(dados("deltasem01"))])).r;
      expect(r.parceiro).toBe("Parceiro Delta");
    }));

  it("logo: o parceiro grava só na própria pasta", () =>
    transacao(async (q) => {
      await q.como(U.parceiroA);
      await q.um("select public.definir_logo_parceiro($1, $2)", [P.A, `${P.A}/logo.png`]);
      await q.falha("select public.definir_logo_parceiro($1, $2)", [P.A, `${P.B}/logo.png`]);
      await q.falha("select public.definir_logo_parceiro($1, $2)", [P.B, `${P.B}/logo.png`]);
      await q.sistema();
      expect((await q.um("select logo_caminho from public.parceiros where id = $1", [P.A])).logo_caminho).toBe(`${P.A}/logo.png`);
    }));
});
