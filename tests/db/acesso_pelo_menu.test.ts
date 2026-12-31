// Migração 114 (31/12/2026): Financeiro e Time do grupo leem só o que as telas do menu deles usam, e a unidade espera o aceite da conta principal.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, concluirDiagnostico, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);
const n = async (q: Q, t: string, onde = "true") => (await q.um(`select count(*)::int n from public.${t} where ${onde}`)).n as number;
const DONA = "00000000-0000-4000-a000-0000000000e1", COLEGA = "00000000-0000-4000-a000-0000000000e2";

async function semear(q: Q) {
  await q.sistema();
  await q.sql("insert into public.pontos_contato (parceiro_id, tipo, texto, autor_id) values ($1, 'ligacao', 'Nota da gestão', $2), ($1, 'ligacao', 'Nota do consultor', $3)", [P.B, U.parcerias, U.consultor]);
  await q.sql("insert into public.tarefas (titulo, prazo, responsavel_id) values ('Da gestão', public.hoje(), $1), ('Do consultor', public.hoje(), $2)", [U.parcerias, U.consultor]);
  const c = (await q.um("insert into public.contatos (nome, telefone) values ('Contato do Beta', '44999990000') returning id")).id;
  await q.sql("insert into public.parceiro_contatos (parceiro_id, contato_id) values ($1, $2)", [P.B, c]);
  return c as string;
}
async function indicar(q: Q) {
  await q.sistema();
  const wise = (await q.um("select id from public.empresas_grupo where codigo = 'wise'")).id;
  await q.como(U.parcerias);
  return (await q.um("select public.registrar_indicacao($1::jsonb) id", [JSON.stringify({ sentido: "parceiro_para_grupo", parceiro_id: P.A, empresa_grupo_id: wise,
    cliente_razao_social: "Clínica Exemplo", origem: "reuniao", responsavel_id: U.consultor })])).id as string;
}
async function naConsultoria(q: Q) {
  const lead = await indicar(q);
  await q.como(U.consultor);
  const emp = (await q.um("select public.empresa_do_lead($1) e", [lead])).e as string;
  await q.sistema();
  for (const [id, adm] of [[DONA, true], [COLEGA, false]] as const) {
    await q.sql("insert into auth.users (id, email) values ($1, $2)", [id, `${id}@empresa.com.br`]);
    await q.sql("insert into public.perfis (id, nome, pessoa_nome, email, papel, parceiro_id, is_responsavel_parceiro) values ($1, 'Empresa', $4, $2, 'parceiro', $3, $5)", [id, `${id}@empresa.com.br`, emp, adm ? "Lia Prado" : "Caio Reis", adm]);
  }
  return { lead, emp };
}

describe("Financeiro lê só o que Comissões usa", () => {
  // As duas formas da conta: o papel antigo e a marcação em alguém do Time (a que o convite cria hoje)
  for (const forma of ["papel financeiro", "Time com a marcação"]) {
    it(`${forma}: empresas, indicações e clientes com comissão, e mais nada`, () => transacao(async (q) => {
      await semear(q);
      const quem = forma === "papel financeiro" ? U.financeiro : U.consultor;
      if (quem === U.consultor) await q.sql("update public.perfis set is_financeiro = true where id = $1", [quem]);
      const esperado = await q.um("select count(*)::int c, count(distinct parceiro_id)::int p, count(distinct indicacao_id)::int i from public.comissoes");
      expect(esperado.c).toBeGreaterThan(0);
      await q.como(quem);
      expect([await n(q, "comissoes"), await n(q, "parceiros"), await n(q, "indicacoes")]).toEqual([esperado.c, esperado.p, esperado.i]);
      expect(await n(q, "clientes")).toBeGreaterThan(0);
      expect(await n(q, "perfis", "papel = 'parceiro'")).toBe(0);
      expect(await n(q, "perfis", "papel <> 'parceiro'")).toBeGreaterThan(1);
      for (const t of ["pontos_contato", "contatos", "parceiro_contatos", "tarefas", "parceiros_interno", "pedidos_rfp", "planos_empresa", "documentos_internos", "contratos_gerados", "contrapartidas", "ciclos_base_ativa",
        "whatsapp_mensagens", "tarefas_empresa", "vendas_empresa", "acordos_respostas"]) expect(await n(q, t), t).toBe(0);
      for (const f of ["base_parceiros()", "base_ativa_quadro()", "clientes_da_wise()", "empresas_da_consultoria()", "painel_v2()"]) expect(await q.falha(`select public.${f}`), f).toMatch(/Sem permissão/);
      expect((await q.sql("select * from public.funil_entrada()"))).toHaveLength(0);
      // O trabalho dela continua
      const c = await q.um("select id from public.comissoes where estado = 'a_pagar' and beneficiario = 'parceiro' limit 1");
      await q.sql("select public.atualizar_estado_comissao($1, 'nf_recebida')", [c.id]);
      expect((await q.um("select estado from public.comissoes where id = $1", [c.id])).estado).toBe("nf_recebida");
    }));
  }
});

describe("Time do grupo lê só o que o menu dele usa", () => {
  it("anotações e tarefas: as dele; contatos e pessoas: só da consultoria ou de um RFP", () => transacao(async (q) => {
    const contato = await semear(q);
    for (const u of [U.consultor, U.comercial]) {
      await q.como(u);
      expect(await n(q, "parceiros")).toBeGreaterThan(3);
      for (const t of ["parceiros_interno", "documentos_internos", "contratos_gerados", "contrapartidas", "ciclos_base_ativa", "aprovacoes", "scorecards", "termos_aceites", "contratos_aceites", "trilha_perguntas"]) expect(await n(q, t), t).toBe(0);
      expect(await q.sql("select id from public.contatos where id = $1", [contato])).toHaveLength(0);
      expect(await n(q, "perfis", "papel = 'parceiro'")).toBe(0);
      for (const f of ["base_parceiros()", "base_ativa_quadro()", "base_ativa_perto()", "painel_v2()"]) expect(await q.falha(`select public.${f}`), f).toMatch(/Sem permissão/);
      expect(await q.sql("select * from public.funil_entrada()")).toHaveLength(0);
    }
    await q.como(U.consultor);
    expect((await q.sql("select texto from public.pontos_contato")).map((x) => x.texto)).toEqual(["Nota do consultor"]);
    expect((await q.sql("select titulo from public.tarefas where titulo in ('Da gestão', 'Do consultor')")).map((x) => x.titulo)).toEqual(["Do consultor"]);
    // Entrou em um RFP: o contato passa a servir ao trabalho dele
    await q.como(U.parcerias);
    const emp = (await q.um("select id from public.empresas_grupo where codigo = 'wise'")).id;
    const ped = (await q.um("insert into public.pedidos_rfp (cliente_nome, consultor_id, empresa_grupo_id, necessidade, cliente_parceiro_id) values ('Beta', $1, $2, 'ERP', $3) returning id", [U.consultor, emp, P.B])).id;
    await q.como(U.consultor);
    expect(await q.sql("select id from public.pedidos_rfp where id = $1", [ped])).toHaveLength(1);
    expect(await q.sql("select id from public.contatos where id = $1", [contato])).toHaveLength(1);
  }));

  it("a consultoria do Time continua inteira: indicação, empresa, pessoas, diagnóstico e tarefas da indicação", () => transacao(async (q) => {
    const { lead, emp } = await naConsultoria(q);
    await concluirDiagnostico(q, lead);
    await q.como(U.consultor);
    expect(await q.sql("select id from public.indicacoes where id = $1", [lead])).toHaveLength(1);
    expect(await n(q, "perfis", `parceiro_id = '${emp}'`)).toBe(2);
    expect((await q.um("select public.cliente_da_wise($1) r", [lead])).r).toBeTruthy();
    await q.sistema();
    const todas = await n(q, "tarefas", `indicacao_id = '${lead}'`);
    await q.como(U.consultor);
    expect(await n(q, "tarefas", `indicacao_id = '${lead}'`)).toBe(todas);
  }));

  it("a Gestão lê tudo como antes", () => transacao(async (q) => {
    const contato = await semear(q);
    for (const u of [U.admin, U.parcerias]) {
      await q.como(u);
      expect(await n(q, "pontos_contato")).toBeGreaterThanOrEqual(2);
      expect(await n(q, "parceiros_interno")).toBeGreaterThan(0);
      expect(await n(q, "aprovacoes")).toBeGreaterThan(0);
      expect(await q.sql("select id from public.contatos where id = $1", [contato])).toHaveLength(1);
      expect((await q.um("select public.base_parceiros() b")).b).toBeTruthy();
    }
  }));
});

describe("A unidade espera o aceite da conta principal", () => {
  it("diz quem responde, não deixa a unidade responder e abre para todos depois do aceite", () => transacao(async (q) => {
    await naConsultoria(q);
    const ver = async (u: string) => { await q.como(u); return (await q.um("select public.acordo_do_cliente() a")).a; };
    expect(await ver(COLEGA)).toMatchObject({ precisa: true, administra: false, quem_responde: "Lia Prado" });
    expect(await q.falha("select public.acordo_responder(true, false)")).toMatch(/administrador da conta/);
    expect(await ver(DONA)).toMatchObject({ precisa: true, administra: true });
    await q.sql("select public.acordo_responder(true, false)");
    expect(await ver(COLEGA)).toMatchObject({ precisa: false, administra: false });
  }));
  it("sem conta principal ativa, não inventa um nome", () => transacao(async (q) => {
    await naConsultoria(q);
    await q.sistema();
    await q.sql("update public.perfis set ativo = false where id = $1", [DONA]);
    await q.como(COLEGA);
    expect((await q.um("select public.acordo_do_cliente() a")).a.quem_responde).toBeNull();
  }));
});
