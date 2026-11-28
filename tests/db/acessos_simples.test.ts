// Tipos de acesso mais simples (28/11/2026): marcação Financeiro, tipos do Ver como e avisos das regras que saíram.
import { beforeAll, describe, expect, it } from "vitest";
import { U, prepararDados, transacao } from "./ajuda";

beforeAll(prepararDados);

describe("Acessos simples", () => {
  it("a marcação Financeiro dá a visão de financeiro a quem é do Time do grupo, e só o administrador muda", () =>
    transacao(async (q) => {
      await q.como(U.consultor);
      expect((await q.um("select public.is_financeiro() f")).f).toBe(false);
      expect(await q.falha(`update public.perfis set is_financeiro = true where id = '${U.consultor}'`)).toMatch(/administradores/);
      await q.sistema();
      await q.sql(`update public.perfis set is_financeiro = true where id = '${U.consultor}'`);
      await q.como(U.consultor);
      expect((await q.um("select public.is_financeiro() f")).f).toBe(true);
      await q.como(U.parcerias);
      expect((await q.um(`select tipo from public.contas_para_ver_como() where perfil_id = '${U.consultor}'`)).tipo).toBe("financeiro");
    }));

  it("avisos das regras que saíram não são criados, e o que é só informativo não vai por e-mail", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql(`insert into public.notificacoes (usuario_id, tipo, titulo) values ('${U.parcerias}', 'regua_atrasada', 'Régua'), ('${U.parcerias}', 'pesquisa_satisfacao', 'Pesquisa')`);
      expect(await q.sql(`select tipo from public.notificacoes where usuario_id = '${U.parcerias}' and tipo in ('regua_atrasada', 'pesquisa_satisfacao')`)).toEqual([]);
      await q.sql(`insert into public.notificacoes (usuario_id, tipo, titulo) values ('${U.parcerias}', 'comunicado', 'Novidade'), ('${U.parcerias}', 'sla_vencido', 'Prazo')`);
      const r = await q.sql(`select tipo, enviar_email from public.notificacoes where usuario_id = '${U.parcerias}' and tipo in ('comunicado', 'sla_vencido') order by tipo`);
      expect(r).toEqual([{ tipo: "comunicado", enviar_email: false }, { tipo: "sla_vencido", enviar_email: true }]);
    }));
});
