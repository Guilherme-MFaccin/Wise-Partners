// Migração 45 (29/11/2026): oferta publicada pela própria empresa, funil sem aprovação do Diretor e contato lido pela IA.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao } from "./ajuda";

beforeAll(prepararDados);

describe("Ofertas sem validação da Wise", () => {
  it("a empresa publica a oferta na hora e não consegue marcar como recusada", () =>
    transacao(async (q) => {
      await q.como(U.parceiroA);
      const o = await q.um(`insert into public.ofertas_hub (parceiro_id, titulo, descricao, condicao)
        values ($1, 'Implantação', 'Implantação do sistema', '10% no primeiro ano') returning id, estado`, [P.A]);
      expect(o.estado).toBe("publicada");
      await q.sql("update public.ofertas_hub set estado = 'pausada' where id = $1", [o.id]);
      expect((await q.um("update public.ofertas_hub set estado = 'em_validacao' where id = $1 returning estado", [o.id])).estado).toBe("publicada");
      expect((await q.um("update public.ofertas_hub set condicao = '15% no primeiro ano' where id = $1 returning estado", [o.id])).estado).toBe("publicada");
      expect(await q.falha("update public.ofertas_hub set estado = 'recusada' where id = $1", [o.id])).toMatch(/Só a Wise/);
    }));
});

describe("Funil sem aprovação do Diretor", () => {
  it("a negociação vai para fechamento sem aprovação registrada e não gera a tarefa de aprovar", () =>
    transacao(async (q) => {
      await q.sistema();
      expect((await q.um("select public.tem_aprovacao_assinatura($1) ok", [P.D])).ok).toBe(true);
      await q.como(U.parcerias);
      expect((await q.um("update public.parceiros set etapa = 'fechamento' where id = $1 returning etapa", [P.D])).etapa).toBe("fechamento");
      await q.sistema();
      expect((await q.um("select count(*)::int n from public.excecoes_abertas() where tipo = 'assinatura'")).n).toBe(0);
    }));
});

describe("Contato lido pela IA", () => {
  it("grava o contato, o próximo passo, as tarefas novas, conclui as resolvidas e muda a etapa", () =>
    transacao(async (q) => {
      await q.como(U.parcerias);
      const aberta = await q.um(`insert into public.tarefas (titulo, parceiro_id, origem) values ('Mandar a minuta', $1, 'manual') returning id`, [P.D]);
      const r = (await q.um(`select public.registrar_contato_lido($1, 'reuniao_online', now(), 'Ana (diretora)', 'Transcrição da reunião',
          $2::jsonb, '[]'::jsonb, $3::jsonb, $4::jsonb, array[$5::uuid], 'reuniao_realizada', null) r`, [
        P.D,
        JSON.stringify({ resumo: "Reunião boa.", decisoes: ["Seguir"], pendencias_wise: [], pendencias_parceiro: [], proximo_passo: null, lido_pela_ia: true }),
        JSON.stringify({ descricao: "Enviar a proposta", data: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10), responsavel_id: U.parcerias }),
        JSON.stringify([{ titulo: "Agendar a conversa " + String.fromCharCode(8212) + " com o sócio", prazo: "2026-12-03", responsavel_id: U.parcerias }, { titulo: " ", prazo: null, responsavel_id: null }]),
        aberta.id,
      ])).r;
      expect(r).toMatchObject({ tarefas_criadas: 1, tarefas_concluidas: 1, aviso: null });
      const ponto = await q.um("select tipo, participantes, resumo->>'resumo' resumo from public.pontos_contato where id = $1", [r.ponto_id]);
      expect(ponto).toMatchObject({ tipo: "reuniao_online", participantes: "Ana (diretora)", resumo: "Reunião boa." });
      expect((await q.um("select descricao from public.proximos_passos where parceiro_id = $1 and estado = 'aberto'", [P.D])).descricao).toBe("Enviar a proposta");
      const nova = await q.um("select titulo, tipo, prazo::text from public.tarefas where parceiro_id = $1 and tipo = 'contato_lido'", [P.D]);
      expect(nova).toMatchObject({ titulo: "Agendar a conversa , com o sócio", prazo: "2026-12-03" });
      expect((await q.um("select status from public.tarefas where id = $1", [aberta.id])).status).toBe("feito");
      expect((await q.um("select etapa from public.parceiros where id = $1", [P.D])).etapa).toBe("reuniao_realizada");
    }));

  it("quando a regra da etapa não deixa, o contato é gravado e volta o aviso", () =>
    transacao(async (q) => {
      await q.como(U.parcerias);
      const r = (await q.um(`select public.registrar_contato_lido($1, 'ligacao', now(), null, 'Ligação', null, '[]', null, '[]', '{}', 'onboarding', null) r`, [P.D])).r;
      expect(r.aviso).toMatch(/etapa não mudou/);
      expect((await q.um("select count(*)::int n from public.pontos_contato where id = $1", [r.ponto_id])).n).toBe(1);
      expect((await q.um("select etapa from public.parceiros where id = $1", [P.D])).etapa).not.toBe("onboarding");
    }));

  it("empresa e financeiro não registram contato; a leitura fica visível só para quem leu e para a Gestão", () =>
    transacao(async (q) => {
      await q.como(U.parceiroA);
      expect(await q.falha(`select public.registrar_contato_lido($1, 'ligacao', now(), null, 'x', null, '[]')`, [P.A])).toMatch(/não registra/);
      await q.sistema();
      const l = await q.um("insert into public.leituras_ia (parceiro_id, autor_id, modelo) values ($1, $2, 'teste') returning id", [P.A, U.consultor]);
      await q.como(U.consultor2);
      expect((await q.sql("select id from public.leituras_ia where id = $1", [l.id])).length).toBe(0);
      await q.como(U.consultor);
      expect((await q.sql("select id from public.leituras_ia where id = $1", [l.id])).length).toBe(1);
      await q.como(U.parcerias);
      expect((await q.sql("select id from public.leituras_ia where id = $1", [l.id])).length).toBe(1);
    }));
});
