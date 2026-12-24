// Migração 99 (24/12/2026): o quadro de RFP segue o processo de venda da empresa. A etiqueta principal decide, a Wise corrige quando a
// etiqueta engana, e só dá para registrar etapa que faz parte do processo.
import { beforeAll, describe, expect, it, vi } from "vitest";
import { PROCESSOS } from "../../src/components/rfp/processos";
import { colunaFornecedor, passosDoFornecedor } from "../../src/components/rfp/trilha";
import { opcoesAndamento } from "../../src/components/rfp/funil";
import { P, U, prepararDados, transacao, type Q } from "./ajuda";

// As telas importam o cliente do navegador, que aqui não existe nem é usado
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
beforeAll(prepararDados);

const etiquetar = async (q: Q, parceiro: string, nome: string, principal = true) => {
  await q.sistema();
  if (principal) await q.sql("update public.parceiro_categorias set principal = false where parceiro_id = $1", [parceiro]);
  await q.sql(`insert into public.parceiro_categorias (parceiro_id, categoria_id, principal) select $1, id, $3 from public.categorias where nome = $2
    on conflict (parceiro_id, categoria_id) do update set principal = excluded.principal`, [parceiro, nome, principal]);
};
const processo = async (q: Q, parceiro: string) => { await q.sistema(); return (await q.um("select public._processo_venda($1) p", [parceiro])).p; };
async function convidar(q: Q, parceiro: string) {
  await q.sistema();
  const ped = (await q.um(`insert into public.pedidos_rfp (cliente_nome, consultor_id, empresa_grupo_id, necessidade, estado)
    select 'Cliente X', $1, id, 'Resolver', 'publicado' from public.empresas_grupo where codigo = 'wise' returning id`, [U.consultor])).id;
  return (await q.um("insert into public.rfp_participantes (pedido_id, parceiro_id, nome, convite_em) values ($1, $2, 'A', public.hoje() - 30) returning id", [ped, parceiro])).id as string;
}

describe("Processos de venda do RFP", () => {
  it("as etapas da tela são as mesmas do banco, e a tela só oferece o que o banco aceita", () =>
    transacao(async (q) => {
      await q.sistema();
      for (const p of Object.values(PROCESSOS)) {
        const banco = (await q.um("select public.rfp_etapas_do_processo($1) e", [p.id])).e;
        expect(p.etapas.map((e) => e.chave), p.id).toEqual(banco);
        // Toda coluna menos a última diz o que leva à seguinte
        p.etapas.forEach((e, i) => expect(!!e.passa, `${p.id}.${e.chave}`).toBe(i < p.etapas.length - 1));
      }
    }));

  it("a etiqueta principal decide, sem etiqueta é a venda simples e a escolha da Wise vale mais", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql("delete from public.parceiro_categorias where parceiro_id = $1", [P.A]);
      expect(await processo(q, P.A)).toBe("geral");
      await etiquetar(q, P.A, "SST (saúde e segurança do trabalho)");
      expect(await processo(q, P.A)).toBe("caso");
      await etiquetar(q, P.A, "ERP", false);
      expect(await processo(q, P.A)).toBe("caso");
      await q.como(U.parceiroA);
      await q.sql("update public.parceiros set processo_venda = 'geral' where id = $1", [P.A]); // o parceiro não muda a própria linha: nada acontece
      expect(await processo(q, P.A)).toBe("caso");
      await q.como(U.parcerias);
      await q.sql("update public.parceiros set processo_venda = 'sistema' where id = $1", [P.A]);
      expect((await q.um("select x.processo_rfp from public.parceiros x where id = $1", [P.A])).processo_rfp).toBe("sistema");
      expect(await processo(q, P.A)).toBe("sistema");
    }));

  it("cada processo anda do convite ao contrato, na ordem das colunas", () =>
    transacao(async (q) => {
      for (const p of Object.values(PROCESSOS)) {
        await q.sistema();
        await q.sql("update public.parceiros set processo_venda = $2 where id = $1", [P.A, p.id]);
        const pt = await convidar(q, P.A);
        const ver = async () => {
          await q.como(U.parceiroA);
          const r = (await q.um("select public.rfp_do_portal() r")).r;
          expect(r.processo).toBe(p.id);
          return r.como_fornecedor.find((x: any) => x.participante_id === pt);
        };
        const coluna = async () => { const x = await ver(); return colunaFornecedor(x.minha, x.etapa); };
        expect(await coluna()).toBe("convite");
        const oferecidas = opcoesAndamento(p.id).map((o) => o.valor);
        let dia = 25;
        for (const e of p.etapas.slice(1)) {
          const marco = e.chave === "contratado" ? "escolhido" : e.chave;
          expect(oferecidas).toContain(marco);
          await q.como(U.consultor);
          await q.sql("select public.rfp_registrar_andamento($1, $2, now() - make_interval(days => $3))", [pt, marco, dia--]);
          expect(await coluna(), `${p.id}.${e.chave}`).toBe(e.chave);
        }
        const passos = passosDoFornecedor((await ver()).minha);
        expect(passos.map((x) => x.chave)).toEqual(p.etapas.map((e) => e.chave));
        expect(passos.every((x) => x.estado === "feito")).toBe(true);
      }
    }));

  it("etapa de outro processo é recusada, e visita marcada só conta depois da data", () =>
    transacao(async (q) => {
      await etiquetar(q, P.A, "Jurídico e tributário");
      const pt = await convidar(q, P.A);
      await q.como(U.consultor);
      expect(await q.falha("select public.rfp_registrar_andamento($1, 'demonstracao', now())", [pt])).toMatch(/não faz parte do processo de venda/);
      expect(await q.falha("select public.rfp_registrar_andamento($1, 'visita_agendada', now() + interval '2 days')", [pt])).toMatch(/não faz parte/);
      await q.sistema();
      await q.sql("update public.parceiros set processo_venda = 'instalacao' where id = $1", [P.A]);
      await q.como(U.consultor);
      await q.sql("select public.rfp_registrar_andamento($1, 'reuniao', now() - interval '1 day')", [pt]);
      expect(await q.falha("select public.rfp_registrar_andamento($1, 'visita_agendada', now() - interval '2 days')", [pt])).toMatch(/data futura/);
      await q.sql("select public.rfp_registrar_andamento($1, 'visita_agendada', now() + interval '2 days')", [pt]);
      await q.como(U.parceiroA);
      const m = (await q.um("select public.rfp_do_portal() r")).r.como_fornecedor.find((x: any) => x.participante_id === pt).minha;
      expect(colunaFornecedor(m, "convites")).toBe("reuniao");
      await q.como(U.parceiroB);
      expect(await q.falha("select public.rfp_registrar_andamento($1, 'visita', now())", [pt])).toMatch(/Só a Gestão/);
    }));
});
