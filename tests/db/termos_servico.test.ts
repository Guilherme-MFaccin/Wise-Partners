// Migração 63 (07/12/2026): termos de serviço no lugar do contrato. O parceiro toca em "Aceito os termos de serviço".
// Migração 69 (13/12/2026): versão 2, com a regra nova de níveis na cláusula 9.
// Migração 95 (26/12/2026): versão 4, com os dados da empresa e quanto a Wise ganha preenchidos no aceite.
// Migração 113 (31/12/2026): versão 5, com as 50 vagas, RFP só no Premium e no Elite e sem fim por falta de movimento.
import { beforeAll, describe, expect, it } from "vitest";
import { DADOS_TERMO, P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

const FRASE = "Aceito os termos de serviço";
const USUARIO_D = "00000000-0000-4000-a000-0000000000d2";

async function usuarioDe(q: Q, id: string, email: string, parceiro: string) {
  await q.sistema();
  await q.sql("insert into auth.users (id, email) values ($1, $2)", [id, email]);
  await q.sql(
    "insert into public.perfis (id, nome, email, papel, parceiro_id, is_responsavel_parceiro) values ($1, 'Diana Delta', $2, 'parceiro', $3, true)",
    [id, email, parceiro],
  );
}

describe("Termos de serviço", () => {
  it("os termos em vigor são públicos e o código confere com o texto", () =>
    transacao(async (q) => {
      await q.como(null);
      const t = (await q.um("select public.termos_vigentes() t")).t;
      expect(t).toMatchObject({ versao: 5, titulo: "Termos de serviço do Programa Wise Partners" });
      expect(t.texto).toMatch(/Aceito os termos de serviço/);
      expect(t.texto).not.toMatch(/[—–]/);
      expect(t.texto).toMatch(/Premium/);
      expect(t.texto).toMatch(/Base Ativa/);
      expect(t.texto).toMatch(/passou na prova do portal, com pelo menos 70% de acertos/);
      expect(t.texto).toMatch(/São 50 vagas no programa inteiro/);
      expect(t.texto).toMatch(/não encerra a parceria por falta de indicação/);
      await q.sistema();
      const h = (await q.um("select encode(sha256(convert_to(texto, 'UTF8')), 'hex') h from public.termos_servico where versao = 5")).h;
      expect(t.hash).toBe(h);
      // A página de cadastro mostra a mesma versão
      const cfg = await q.um("select termo_versao, termo_texto = (select texto from public.termos_servico where versao = 5) igual from public.config_landing where id = 1");
      expect(cfg).toMatchObject({ igual: true });
    }));

  it("a empresa preenche os dados, aceita e a parceria começa", () =>
    transacao(async (q) => {
      await usuarioDe(q, USUARIO_D, "diana@delta.com.py", P.D);
      await q.sql("update public.parceiros set cnpj = null, razao_social = null, cidade = 'Ciudad del Este', uf = null, nivel = null where id = $1", [P.D]);
      await q.como(USUARIO_D);
      const antes = (await q.um("select public.termos_do_parceiro() t")).t;
      expect(antes).toMatchObject({ precisa: true, nova_versao: false, tipo: "comercial", empresa: "Parceiro Delta", aceite: null });

      expect(await q.falha("select public.termos_aceitar(5, 'Li e concordo')")).toMatch(/Aceito os termos/);
      expect(await q.falha("select public.termos_aceitar(1, $1)", [FRASE])).toMatch(/mudaram/);
      await q.um("select public.termos_aceitar(5, $1, $2::jsonb)", [FRASE, DADOS_TERMO]);
      expect(await q.falha("select public.termos_aceitar(5, $1, $2::jsonb)", [FRASE, DADOS_TERMO])).toMatch(/já aceitou/);

      const depois = (await q.um("select public.termos_do_parceiro() t")).t;
      expect(depois.precisa).toBe(false);
      expect(depois.aceite).toMatchObject({ nome: "Diana Delta", email: "diana@delta.com.py", versao: 5, frase: FRASE });
      expect(depois.aceite.hash).toBe(depois.termos.hash);
      expect(depois.aceite.dados).toMatchObject({ documento: "11222333000181", uf: "PR", cargo: "Sócia", ganho: [{ tipo: "mensalidade", pct: 10, parcelas: 12 }, { tipo: "projeto", pct: 5 }] });

      await q.sistema();
      const p = await q.um("select etapa, nivel, cnpj, razao_social, data_assinatura = public.hoje() hoje from public.parceiros where id = $1", [P.D]);
      expect(p).toMatchObject({ etapa: "onboarding", nivel: "C", hoje: true, cnpj: "11222333000181", razao_social: "Delta Sistemas Ltda" });
      expect((await q.um("select count(*)::int n from public.aprovacoes where parceiro_id = $1 and tipo = 'aceite_eletronico'", [P.D])).n).toBe(1);
      expect((await q.um("select count(*)::int n from public.notificacoes where tipo = 'termos_aceitos'")).n).toBeGreaterThan(0);
    }));

  it("versão nova pede outro aceite sem bloquear, e a versão aceita não muda", () =>
    transacao(async (q) => {
      await usuarioDe(q, USUARIO_D, "diana@delta.com.py", P.D);
      await q.como(USUARIO_D);
      await q.um("select public.termos_aceitar(5, $1, $2::jsonb)", [FRASE, DADOS_TERMO]);
      await q.sistema();
      expect(await q.falha("update public.termos_servico set titulo = 'Outro' where versao = 5")).toMatch(/não pode mudar/);
      await q.sql("insert into public.termos_servico (versao, titulo, texto, vigente_desde) select 6, titulo, texto || ' Versão 6.', public.hoje() from public.termos_servico where versao = 5");
      await q.como(USUARIO_D);
      const t = (await q.um("select public.termos_do_parceiro() t")).t;
      expect(t).toMatchObject({ precisa: false, nova_versao: true });
      await q.um("select public.termos_aceitar(6, $1, $2::jsonb)", [FRASE, DADOS_TERMO]);
      expect((await q.um("select public.termos_do_parceiro() t")).t.nova_versao).toBe(false);
    }));

  it("quem já assinou não precisa; outro parceiro e o anônimo não veem o aceite", () =>
    transacao(async (q) => {
      await q.como(U.parceiroA);
      expect((await q.um("select public.termos_do_parceiro() t")).t.precisa).toBe(false);
      await usuarioDe(q, USUARIO_D, "diana@delta.com.py", P.D);
      await q.como(USUARIO_D);
      await q.um("select public.termos_aceitar(5, $1, $2::jsonb)", [FRASE, DADOS_TERMO]);
      await q.como(U.parceiroA);
      expect(await q.sql("select * from public.termos_aceites where parceiro_id = $1", [P.D])).toHaveLength(0);
      await q.como(U.parcerias);
      expect(await q.sql("select * from public.termos_aceites where parceiro_id = $1", [P.D])).toHaveLength(1);
      await q.como(null);
      expect(await q.falha("select public.termos_aceitar(5, $1, $2::jsonb)", [FRASE, DADOS_TERMO])).toMatch(/permission|permissão|denied/i);
      await q.como(U.parcerias);
      expect(await q.falha("select public.termos_aceitar(5, $1, $2::jsonb)", [FRASE, DADOS_TERMO])).toMatch(/Só a empresa parceira/);
    }));

  it("sem os dados ou sem dizer quanto a Wise ganha, não aceita", () =>
    transacao(async (q) => {
      await usuarioDe(q, USUARIO_D, "diana@delta.com.py", P.D);
      await q.como(USUARIO_D);
      const tenta = (d: object | null) => q.falha("select public.termos_aceitar(5, $1, $2::jsonb)", [FRASE, d && JSON.stringify({ ...JSON.parse(DADOS_TERMO), ...d })]);
      expect(await tenta(null)).toMatch(/Preencha os dados/);
      expect(await tenta({ documento: "11222333000180" })).toMatch(/CNPJ/);
      expect(await tenta({ nome: "Diana" })).toMatch(/nome completo/);
      expect(await tenta({ poderes: false })).toMatch(/representar/);
      expect(await tenta({ ganho: [] })).toMatch(/quanto a Wise ganha/);
      expect(await tenta({ ganho: [{ tipo: "projeto", pct: 0 }] })).toMatch(/percentual/);
      expect(await tenta({ ganho: [{ tipo: "fixo" }] })).toMatch(/valor fixo/);
      expect(await tenta({ ganho: [{ tipo: "outro", texto: "sim" }] })).toMatch(/Descreva/);
      // Empresa de outro país: o registro de lá, sem CNPJ; mensalidade enquanto o cliente pagar
      await q.um("select public.termos_aceitar(5, $1, $2::jsonb)", [FRASE, JSON.stringify({ ...JSON.parse(DADOS_TERMO), pais: "outro", documento: "80012345-6", uf: "Paraguai", ganho: [{ tipo: "mensalidade", pct: 12.5 }] })]);
      expect((await q.um("select public.termos_do_parceiro() t")).t.aceite.dados.ganho).toEqual([{ tipo: "mensalidade", pct: 12.5, parcelas: null }]);
    }));
});
