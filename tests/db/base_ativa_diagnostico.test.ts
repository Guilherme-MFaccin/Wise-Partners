// Migração 46 (30/11/2026): Base Ativa com proposta feita e reunião de diagnóstico como tarefa na data marcada.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao } from "./ajuda";

beforeAll(prepararDados);

const CLIENTE = (pid: string) => `insert into public.cadastros_cliente (parceiro_id, nome, email, whatsapp, empresa, cnpj, cargo, faturamento_faixa, vendedores,
  segmento, desafio, privacidade_versao, icp, caminho, chave) values ('${pid}', 'Rui', 'r@x.com', '44999990000', 'Metal Sul', '11222333000181', 'Diretor',
  '250k_500k', 5, 'Indústria', 'Vender', 'v1', true, 'agenda', 'k') returning id`;

describe("Base Ativa com proposta feita", () => {
  it("a Gestão registra a proposta sem contrato, passa para a fila e a empresa não entra duas vezes", () =>
    transacao(async (q) => {
      await q.como(U.parcerias);
      const c = await q.um("insert into public.ciclos_base_ativa (parceiro_id, estado, observacao) values ($1, 'proposta', 'Interessado, falta contrato') returning id, estado", [P.D]);
      expect(c.estado).toBe("proposta");
      expect(await q.falha("insert into public.ciclos_base_ativa (parceiro_id, estado) values ($1, 'fila')", [P.D])).toMatch(/ciclo_ativo_por_parceiro|duplicate/);
      expect((await q.sql("select ciclo_id from public.v_fila_base_ativa where parceiro_id = $1", [P.D])).length).toBe(0);
      await q.sql("update public.ciclos_base_ativa set estado = 'fila', entrou_fila_em = '2026-01-01' where id = $1", [c.id]);
      const f = await q.um("select entrou_fila_em::text d from public.ciclos_base_ativa where id = $1", [c.id]);
      expect(f.d).toBe((await q.um("select public.hoje()::text d")).d);
      await q.como(U.consultor);
      expect(await q.falha("insert into public.ciclos_base_ativa (parceiro_id, estado) values ($1, 'proposta')", [P.B])).toBeTruthy();
    }));
});

describe("Reunião de diagnóstico em Tarefas", () => {
  it("marcar cria a tarefa na data, remarcar muda a data, reunião feita fecha e descartar cancela", () =>
    transacao(async (q) => {
      await q.sistema();
      const id = (await q.um(CLIENTE(P.A))).id;
      const tarefa = () => q.um("select titulo, prazo::text, status, responsavel_id from public.tarefas where tipo = 'reuniao_diagnostico' and link = $1", [`/app/diagnosticos?id=${id}`]);
      await q.sql("update public.cadastros_cliente set reuniao_em = '2026-12-10 14:00-03', status = 'reuniao_agendada', consultor_id = $2 where id = $1", [id, U.consultor]);
      expect(await tarefa()).toMatchObject({ titulo: "Reunião de diagnóstico: Metal Sul", prazo: "2026-12-10", status: "a_fazer", responsavel_id: U.consultor });
      await q.sql("update public.cadastros_cliente set reuniao_em = '2026-12-12 09:00-03' where id = $1", [id]);
      expect((await tarefa()).prazo).toBe("2026-12-12");
      await q.sql("update public.cadastros_cliente set status = 'reuniao_feita' where id = $1", [id]);
      expect((await tarefa()).status).toBe("feito");
      const outro = (await q.um(CLIENTE(P.B))).id;
      await q.sql("update public.cadastros_cliente set reuniao_em = '2026-12-11 10:00-03', status = 'reuniao_agendada' where id = $1", [outro]);
      await q.sql("update public.cadastros_cliente set status = 'descartado' where id = $1", [outro]);
      expect((await q.um("select status from public.tarefas where link = $1", [`/app/diagnosticos?id=${outro}`])).status).toBe("cancelada");
    }));
});

describe("Resultados por jornada", () => {
  it("só a Gestão vê; cada indicador traz atual, anterior e 12 meses; o funil do diagnóstico nunca cresce de uma etapa para a outra", () =>
    transacao(async (q) => {
      await q.como(U.consultor);
      expect(await q.falha("select public.resultados_painel(current_date - 30, current_date)")).toMatch(/Sem permissão/);
      await q.sistema();
      await q.sql(CLIENTE(P.A));
      await q.como(U.parcerias);
      const r = (await q.um("select public.resultados_painel(current_date - 30, current_date) r")).r;
      expect(Object.keys(r.indicadores).sort()).toEqual(["candidatos", "clientes_fechados", "comissoes_pagas", "diagnosticos", "empresas", "indicacoes_grupo", "novos_parceiros"]);
      for (const v of Object.values(r.indicadores) as any[]) expect(v.serie).toHaveLength(12);
      expect(r.indicadores.diagnosticos.atual).toBeGreaterThanOrEqual(1);
      const f = r.funil_indicacao.map((e: any) => Number(e.valor));
      for (let i = 1; i < f.length; i++) expect(f[i]).toBeLessThanOrEqual(f[i - 1]);
      expect(r.funil_parceiros).toHaveLength(5);
      expect(await q.falha("select public.resultados_painel(current_date, current_date - 1)")).toMatch(/Período inválido/);
    }));
});
