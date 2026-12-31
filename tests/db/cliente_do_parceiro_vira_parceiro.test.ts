// Migração 104 (27/12/2026): o cliente do parceiro aceita os termos, passa na prova e vira parceiro, sem perder a consultoria.
import { beforeAll, describe, expect, it } from "vitest";
import { DADOS_TERMO, P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

const PESSOA = "00000000-0000-4000-a000-0000000000e1";
const FRASE = "Aceito os termos de serviço";
const CNPJ = "11.222.333/0001-81"; // o mesmo de DADOS_TERMO

// Empresa indicada pelo Parceiro Alfa, com lead, conta com o nome da empresa e a pessoa que usa
async function clienteDoAlfa(q: Q) {
  await q.sistema();
  await q.sql("update public.parceiros set logo_caminho = 'comunidade/alfa.png' where id = $1", [P.A]);
  const cli = (await q.um("insert into public.clientes (razao_social) values ('Clínica Exemplo') returning id")).id;
  const lead = (await q.um(
    `insert into public.indicacoes (parceiro_id, empresa_grupo_id, cliente_id, sentido, etapa, origem, responsavel_id, data_reuniao)
     values ($1, (select id from public.empresas_grupo where codigo = 'wise'), $2, 'parceiro_para_grupo', 'reuniao', 'reuniao', $3, current_date) returning id`, [P.A, cli, U.consultor])).id as string;
  await q.como(U.consultor);
  const emp = (await q.um("select public.empresa_do_lead($1) e", [lead])).e as string;
  await q.sistema();
  await q.sql("insert into auth.users (id, email) values ($1, 'dona@clinica.com.br')", [PESSOA]);
  await q.sql(`insert into public.perfis (id, nome, pessoa_nome, email, papel, parceiro_id, is_responsavel_parceiro, ativo)
    values ($1, 'Clínica Exemplo', 'Lúcia Prado', 'dona@clinica.com.br', 'parceiro', $2, true, true)`, [PESSOA, emp]);
  return { emp, lead };
}
const acesso = async (q: Q) => { await q.como(PESSOA); return (await q.um("select public.acesso_comunidade() a")).a; };
async function aceitar(q: Q) {
  await q.como(PESSOA);
  const v = (await q.um("select public.termos_vigentes()->>'versao' v")).v;
  await q.um("select public.termos_aceitar($1, $2, $3::jsonb)", [v, FRASE, DADOS_TERMO]);
}
async function passar(q: Q) {
  await q.sistema();
  const t = await q.um("select id from public.trilhas where chave = 'como_vender'");
  const ps = await q.sql("select p.id, g.correta from public.trilha_perguntas p join public.trilha_gabarito g on g.pergunta_id = p.id where p.trilha_id = $1", [t.id]);
  await q.como(PESSOA);
  await q.um("select public.corrigir_teste($1, $2::jsonb) r", [t.id, JSON.stringify(Object.fromEntries(ps.map((x: any) => [x.id, x.correta])))]);
}

describe("O cliente do parceiro vira parceiro", () => {
  it("antes do aceite vê o convite, com os termos e o caminho até o Select", () =>
    transacao(async (q) => {
      await clienteDoAlfa(q);
      expect(await acesso(q)).toMatchObject({ cliente_hub: true, jornada: true, parceiro_programa: false, pode_ser_parceiro: true, parceiro_aberto: false });
      const t = (await q.um("select public.termos_do_parceiro() t")).t;
      expect(t).toMatchObject({ precisa: true, tipo: "comercial" });
      // O contrato é assinado por uma pessoa, e não pela conta com o nome da empresa
      expect(t.dados.nome).toBe("Lúcia Prado");
      expect((await q.um("select public.caminho_select() c")).c).toMatchObject({ aplica: true, select: false, termos: { feito: false } });
    }));

  it("com o aceite entra no programa como Aspirante, e a consultoria continua igual", () =>
    transacao(async (q) => {
      const { emp, lead } = await clienteDoAlfa(q);
      await q.como(PESSOA);
      const antes = await q.um("select public.minha_empresa_area() e, public.marca_atual() m");
      expect(antes.m.parceiro_id).toBe(P.A);
      await aceitar(q);
      expect(await acesso(q)).toMatchObject({ cliente_hub: true, jornada: true, parceiro_programa: true, pode_ser_parceiro: true, parceiro_aberto: false, nivel: null });
      const depois = await q.um("select public.minha_empresa_area() e, public.marca_atual() m");
      expect(depois.m).toEqual(antes.m);
      expect(depois.e.origem).toEqual(antes.e.origem);
      expect(depois.e.consultor).toEqual(antes.e.consultor);
      expect(await q.falha(`select public.garantir_link_cliente('${emp}')`)).toMatch(/passe na prova/);
      await q.sistema();
      expect(await q.um("select tipo_parceria t, parceiro_origem_id o, etapa e, data_assinatura is not null a from public.parceiros where id = $1", [emp]))
        .toEqual({ t: "comercial", o: P.A, e: "onboarding", a: true });
      // O lead continua do parceiro que indicou
      expect(await q.um("select parceiro_id p, empresa_id e from public.indicacoes where id = $1", [lead])).toEqual({ p: P.A, e: emp });
      await q.como(U.admin);
      expect((await q.sql("select parceiro_id from public.empresas_area_cliente()")).map((x: any) => x.parceiro_id)).toContain(emp);
      expect(await q.um("select tipo, detalhe from public.contas_para_ver_como() where perfil_id = $1", [PESSOA]))
        .toEqual({ tipo: "cliente_parceiro", detalhe: "Indicada por Parceiro Alfa, parceira Aspirante" });
    }));

  it("com a prova abre as abas de parceiro, com link próprio e certificado no nome da pessoa", () =>
    transacao(async (q) => {
      const { emp } = await clienteDoAlfa(q);
      await aceitar(q);
      await passar(q);
      expect(await acesso(q)).toMatchObject({ cliente_hub: true, jornada: true, pode_ser_parceiro: false, parceiro_aberto: true, indicar: true, nivel: "select" });
      expect((await q.um(`select public.garantir_link_cliente('${emp}') l`)).l).toMatch(/^[a-z0-9]{5,}$/);
      await q.sistema();
      expect((await q.um("select nome_pessoa n from public.certificados where parceiro_id = $1", [emp])).n).toBe("Lúcia Prado");
      // Indica outra empresa e também a própria (migração 113)
      const indicar = (nome: string, cnpj: string | null): [string, any[]] => ["select public.registrar_indicacao($1::jsonb) i", [JSON.stringify({
        empresa_grupo_id: grupo, cliente_razao_social: nome, cliente_cnpj: cnpj })]];
      const grupo = (await q.um("select id from public.empresas_grupo where codigo = 'wise'")).id;
      await q.como(PESSOA);
      expect((await q.um(...indicar("Clínica com outro nome", CNPJ))).i).toBeTruthy();
      expect((await q.um(...indicar("Farmácia Vizinha", null))).i).toBeTruthy();
    }));

  it("a empresa que não veio de um parceiro continua sem o convite", () =>
    transacao(async (q) => {
      const { emp } = await clienteDoAlfa(q);
      await q.sql("update public.parceiros set parceiro_origem_id = null where id = $1", [emp]);
      expect(await acesso(q)).toMatchObject({ cliente_hub: false, pode_ser_parceiro: false, parceiro_aberto: false });
      const v = (await q.um("select public.termos_vigentes()->>'versao' v")).v;
      expect(await q.falha("select public.termos_aceitar($1, $2, $3::jsonb)", [v, FRASE, DADOS_TERMO])).toMatch(/sem parceria/);
    }));

  it("um aceite recusado não muda o tipo da empresa", () =>
    transacao(async (q) => {
      const { emp } = await clienteDoAlfa(q);
      await q.como(PESSOA);
      const v = (await q.um("select public.termos_vigentes()->>'versao' v")).v;
      await q.falha("select public.termos_aceitar($1, $2, '{}'::jsonb)", [v, FRASE]);
      await q.sistema();
      expect((await q.um("select tipo_parceria t from public.parceiros where id = $1", [emp])).t).toBe("cliente");
    }));

  it("o fim da consultoria não fecha a conta de quem virou parceiro", () =>
    transacao(async (q) => {
      const { emp } = await clienteDoAlfa(q);
      await aceitar(q);
      await passar(q);
      await q.sistema();
      await q.sql("update public.parceiros set consultoria_ate = public.hoje() - 1 where id = $1", [emp]);
      expect(await acesso(q)).toMatchObject({ parceiro_programa: true, pode_ser_parceiro: false, parceiro_aberto: true });
      expect((await q.um("select public.parceiro_atual() p")).p).toBe(emp);
      expect((await q.um("select public.minha_consultoria() c")).c).toMatchObject({ encerrada: true, parceira: true });
    }));

  it("não existe mais desligamento de parceria", () =>
    transacao(async (q) => {
      expect(await q.sql(`select proname from pg_proc where pronamespace = 'public'::regnamespace
        and proname in ('avaliar_desligamentos', 'abrir_desligamento_inadequacao', 'decidir_desligamento', 'gerar_aviso_desligamento', 'registrar_tentativa_retomada', 'encerrar_parceria')`)).toEqual([]);
    }));
});
