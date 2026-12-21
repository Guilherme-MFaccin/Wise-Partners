// Migração 90 (22/12/2026): cada conta da empresa com a sua sequência de tarefas, a liderança vendo o quadro de cada uma,
// e as contas de empresa cliente nascendo com a logo da empresa.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao, type Q } from "./ajuda";

beforeAll(prepararDados);

const PRINCIPAL = "00000000-0000-4000-a000-0000000000f1";
const MARIALVA = "00000000-0000-4000-a000-0000000000f2";
const SARANDI = "00000000-0000-4000-a000-0000000000f3";

async function conta(q: Q, id: string, nome: string, lider: boolean) {
  await q.sistema();
  await q.sql("insert into auth.users (id, email) values ($1, $2)", [id, `${id.slice(-2)}@clinica.com.br`]);
  await q.sql(
    "insert into public.perfis (id, nome, email, papel, parceiro_id, is_responsavel_parceiro, created_at) values ($1, $2, $3, 'parceiro', $4, $5, now() + ($6 || ' seconds')::interval)",
    [id, nome, `${id.slice(-2)}@clinica.com.br`, P.D, lider, id.slice(-1)],
  );
}

async function preparar(q: Q) {
  await conta(q, PRINCIPAL, "Odonto Excellence", true);
  await conta(q, MARIALVA, "Marialva Odonto Excellence", false);
  await conta(q, SARANDI, "Sarandi Odonto Excellence", false);
  await q.sistema();
  const pl = (await q.um(
    "insert into public.planos_empresa (parceiro_id, origem, situacao, conteudo, publicado_em) values ($1, 'consultoria', 'publicado', '{}'::jsonb, now()) returning id",
    [P.D],
  )).id as string;
  const nova = async (titulo: string, cargo: string, prazo: string) =>
    (await q.um(
      "insert into public.tarefas_empresa (plano_id, parceiro_id, titulo, responsavel_cargo, prazo, ordem) values ($1, $2, $3, $4, $5, 1) returning id",
      [pl, P.D, titulo, cargo, prazo],
    )).id as string;
  await nova("Treinar a recepção", "Gestoras e recepção", "2020-01-10");
  await nova("Revisar o funil da unidade", "Comercial de cada unidade", "2099-01-10");
  await nova("Definir a meta do grupo", "Sócios", "2099-02-10");
  return pl;
}

describe("Contas por unidade", () => {
  it("a Wise distribui as tarefas: as de gestoras viram uma cópia por unidade e o resto fica com a principal", () =>
    transacao(async (q) => {
      const pl = await preparar(q);
      await q.como(MARIALVA);
      expect(await q.falha("select public.distribuir_tarefas_por_conta($1, 'gestoras')", [pl])).toMatch(/time da Wise/);
      await q.como(U.parcerias);
      const r = (await q.um("select public.distribuir_tarefas_por_conta($1, $2) r", [pl, "^(gestoras|comercial de cada unidade)"])).r;
      expect(r).toEqual({ "Odonto Excellence": 1, "Marialva Odonto Excellence": 2, "Sarandi Odonto Excellence": 2 });
      await q.sistema();
      expect(await q.sql("select id from public.tarefas_empresa where plano_id = $1 and responsavel_perfil_id is null", [pl])).toHaveLength(0);
    }));

  it("a conta de unidade vê e muda só as próprias tarefas, e o que cria fica com ela", () =>
    transacao(async (q) => {
      const pl = await preparar(q);
      await q.como(U.parcerias);
      await q.sql("select public.distribuir_tarefas_por_conta($1, 'gestoras')", [pl]);
      await q.sistema();
      const deSarandi = (await q.um("select id from public.tarefas_empresa where responsavel_perfil_id = $1 limit 1", [SARANDI])).id;
      const daPrincipal = (await q.um("select id from public.tarefas_empresa where responsavel_perfil_id = $1 limit 1", [PRINCIPAL])).id;

      await q.como(MARIALVA);
      expect(await q.falha("update public.tarefas_empresa set status = 'fazendo' where id = $1", [deSarandi])).toMatch(/outra conta/);
      const minha = (await q.um("select id from public.tarefas_empresa where responsavel_perfil_id = $1 limit 1", [MARIALVA])).id;
      await q.sql("update public.tarefas_empresa set status = 'feito', responsavel_perfil_id = $2 where id = $1", [minha, SARANDI]);
      const criada = (await q.um("insert into public.tarefas_empresa (parceiro_id, titulo) values ($1, 'Ligar para os pacientes sumidos') returning id", [P.D])).id;
      const resumo = (await q.um("select public.resumo_area_empresa() r")).r.tarefas;
      expect(resumo.total).toBe(2);

      await q.sistema();
      expect((await q.um("select responsavel_perfil_id r, concluida_por c from public.tarefas_empresa where id = $1", [minha]))).toEqual({ r: MARIALVA, c: MARIALVA });
      expect((await q.um("select responsavel_perfil_id r from public.tarefas_empresa where id = $1", [criada])).r).toBe(MARIALVA);

      // A principal muda o dono de qualquer tarefa, mas só para uma conta da mesma empresa
      await q.como(PRINCIPAL);
      await q.sql("update public.tarefas_empresa set responsavel_perfil_id = $2 where id = $1", [daPrincipal, SARANDI]);
      expect(await q.falha("update public.tarefas_empresa set responsavel_perfil_id = $2 where id = $1", [daPrincipal, U.parceiroA])).toMatch(/não é desta empresa/);
      expect((await q.um("select public.resumo_area_empresa() r")).r.tarefas.total).toBe(5);
    }));

  it("a liderança vê o andamento das tarefas de cada conta, com atrasos e a próxima", () =>
    transacao(async (q) => {
      const pl = await preparar(q);
      await q.como(U.parcerias);
      await q.sql("select public.distribuir_tarefas_por_conta($1, 'gestoras|comercial')", [pl]);
      await q.como(PRINCIPAL);
      const contas = (await q.um("select public.contas_da_empresa() c")).c;
      expect(contas.map((c: any) => c.nome)).toEqual(["Odonto Excellence", "Marialva Odonto Excellence", "Sarandi Odonto Excellence"]);
      const e = (await q.um("select public.equipe_empresa() e")).e;
      expect(e.plano).toMatchObject({ total: 5, atrasadas: 2, sem_conta: 0 });
      const sarandi = e.pessoas.find((p: any) => p.id === SARANDI);
      expect(sarandi.tarefas).toMatchObject({ total: 2, a_fazer: 2, atrasadas: 1, feitas: 0 });
      expect(sarandi.tarefas.proxima.titulo).toBe("Treinar a recepção");
    }));

  it("as contas de empresa cliente nascem com a logo da empresa e recebem a logo que chega depois", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("update public.parceiros set tipo_parceria = 'cliente' where id = $1", [P.D]);
      await conta(q, MARIALVA, "Marialva Odonto Excellence", false);
      await q.sistema();
      expect((await q.um("select foto_caminho f from public.perfis where id = $1", [MARIALVA])).f).toBeNull();
      await q.sql("update public.parceiros set logo_caminho = 'empresas/d/logo.png' where id = $1", [P.D]);
      expect((await q.um("select foto_caminho f from public.perfis where id = $1", [MARIALVA])).f).toBe("empresas/d/logo.png");
      await q.sql("update public.parceiros set icone_caminho = 'empresas/d/icone.png' where id = $1", [P.D]);
      expect((await q.um("select foto_caminho f from public.perfis where id = $1", [MARIALVA])).f).toBe("empresas/d/icone.png");
      await conta(q, SARANDI, "Sarandi Odonto Excellence", false);
      await q.sistema();
      expect((await q.um("select foto_caminho f from public.perfis where id = $1", [SARANDI])).f).toBe("empresas/d/icone.png");
    }));

  it("só o time interno define a validade do acesso", () =>
    transacao(async (q) => {
      await preparar(q);
      await q.como(PRINCIPAL);
      expect(await q.falha("select public.definir_validade_acesso($1, '2099-06-30')", [SARANDI])).toMatch(/time da Wise/);
      await q.como(U.parcerias);
      expect(await q.falha("select public.definir_validade_acesso($1, '2020-06-30')", [SARANDI])).toMatch(/hoje ou depois/);
      await q.sql("select public.definir_validade_acesso($1, '2099-06-30')", [SARANDI]);
      await q.sistema();
      expect((await q.um("select acesso_ate::text a from public.perfis where id = $1", [SARANDI])).a).toBe("2099-06-30");
    }));
});
