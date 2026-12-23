// Migração 63 (07/12/2026): termos de serviço no lugar do contrato. O parceiro toca em "Aceito os termos de serviço".
// Migração 69 (13/12/2026): versão 2, com a regra nova de níveis na cláusula 9.
// Migração 92 (23/12/2026): versão 3, Select e link de afiliado só com termos, curso e prova.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao, type Q } from "./ajuda";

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
      expect(t).toMatchObject({ versao: 3, titulo: "Termos de serviço do Programa Wise Partners" });
      expect(t.texto).toMatch(/Aceito os termos de serviço/);
      expect(t.texto).not.toMatch(/[—–]/);
      expect(t.texto).toMatch(/Premium/);
      expect(t.texto).toMatch(/Base Ativa/);
      expect(t.texto).toMatch(/passa na prova final do curso, com pelo menos 70% de acertos/);
      await q.sistema();
      const h = (await q.um("select encode(sha256(convert_to(texto, 'UTF8')), 'hex') h from public.termos_servico where versao = 3")).h;
      expect(t.hash).toBe(h);
      const cfg = await q.um("select termo_versao, termo_texto = (select texto from public.termos_servico where versao = 3) igual from public.config_landing where id = 1");
      expect(cfg).toMatchObject({ termo_versao: "2026-12-23", igual: true });
    }));

  it("empresa sem CNPJ aceita com um toque e a parceria começa", () =>
    transacao(async (q) => {
      await usuarioDe(q, USUARIO_D, "diana@delta.com.py", P.D);
      await q.sql("update public.parceiros set cnpj = null, razao_social = null, cidade = 'Ciudad del Este', uf = null, nivel = null where id = $1", [P.D]);
      await q.como(USUARIO_D);
      const antes = (await q.um("select public.termos_do_parceiro() t")).t;
      expect(antes).toMatchObject({ precisa: true, nova_versao: false, tipo: "comercial", empresa: "Parceiro Delta", aceite: null });

      expect(await q.falha("select public.termos_aceitar(3, 'Li e concordo')")).toMatch(/Aceito os termos/);
      expect(await q.falha("select public.termos_aceitar(1, $1)", [FRASE])).toMatch(/mudaram/);
      await q.um("select public.termos_aceitar(3, $1)", [FRASE]);
      expect(await q.falha("select public.termos_aceitar(3, $1)", [FRASE])).toMatch(/já aceitou/);

      const depois = (await q.um("select public.termos_do_parceiro() t")).t;
      expect(depois.precisa).toBe(false);
      expect(depois.aceite).toMatchObject({ nome: "Diana Delta", email: "diana@delta.com.py", versao: 3, frase: FRASE });
      expect(depois.aceite.hash).toBe(depois.termos.hash);

      await q.sistema();
      const p = await q.um("select etapa, nivel, data_assinatura = public.hoje() hoje from public.parceiros where id = $1", [P.D]);
      expect(p).toMatchObject({ etapa: "onboarding", nivel: "C", hoje: true });
      expect((await q.um("select count(*)::int n from public.aprovacoes where parceiro_id = $1 and tipo = 'aceite_eletronico'", [P.D])).n).toBe(1);
      expect((await q.um("select count(*)::int n from public.notificacoes where tipo = 'termos_aceitos'")).n).toBeGreaterThan(0);
    }));

  it("versão nova pede outro aceite sem bloquear, e a versão aceita não muda", () =>
    transacao(async (q) => {
      await usuarioDe(q, USUARIO_D, "diana@delta.com.py", P.D);
      await q.como(USUARIO_D);
      await q.um("select public.termos_aceitar(3, $1)", [FRASE]);
      await q.sistema();
      expect(await q.falha("update public.termos_servico set titulo = 'Outro' where versao = 3")).toMatch(/não pode mudar/);
      await q.sql("insert into public.termos_servico (versao, titulo, texto, vigente_desde) select 4, titulo, texto || ' Versão 4.', public.hoje() from public.termos_servico where versao = 3");
      await q.como(USUARIO_D);
      const t = (await q.um("select public.termos_do_parceiro() t")).t;
      expect(t).toMatchObject({ precisa: false, nova_versao: true });
      await q.um("select public.termos_aceitar(4, $1)", [FRASE]);
      expect((await q.um("select public.termos_do_parceiro() t")).t.nova_versao).toBe(false);
    }));

  it("quem já assinou não precisa; outro parceiro e o anônimo não veem o aceite", () =>
    transacao(async (q) => {
      await q.como(U.parceiroA);
      expect((await q.um("select public.termos_do_parceiro() t")).t.precisa).toBe(false);
      await usuarioDe(q, USUARIO_D, "diana@delta.com.py", P.D);
      await q.como(USUARIO_D);
      await q.um("select public.termos_aceitar(3, $1)", [FRASE]);
      await q.como(U.parceiroA);
      expect(await q.sql("select * from public.termos_aceites where parceiro_id = $1", [P.D])).toHaveLength(0);
      await q.como(U.parcerias);
      expect(await q.sql("select * from public.termos_aceites where parceiro_id = $1", [P.D])).toHaveLength(1);
      await q.como(null);
      expect(await q.falha("select public.termos_aceitar(3, $1)", [FRASE])).toMatch(/permission|permissão|denied/i);
      await q.como(U.parcerias);
      expect(await q.falha("select public.termos_aceitar(3, $1)", [FRASE])).toMatch(/Só a empresa parceira/);
    }));
});
