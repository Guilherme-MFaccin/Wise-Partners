// Migração 56 (05/12/2026): Recebidas em Oportunidades e parceiros com mais interação em Resultados.
import { beforeAll, describe, expect, it } from "vitest";
import { P, U, prepararDados, transacao } from "./ajuda";

beforeAll(prepararDados);

const cadastro = (pid: string, cnpj: string, quando = "now()") => `insert into public.cadastros_cliente (parceiro_id, nome, email, whatsapp, empresa, cnpj, cargo,
  faturamento_faixa, vendedores, segmento, desafio, privacidade_versao, icp, caminho, chave, created_at)
  values ('${pid}', 'Rui', 'rui@x.com', '44999990000', 'Cliente ${cnpj}', '${cnpj}', 'Diretor', '250k_500k', 5, 'Indústria', 'Vender mais', 'v1', true, 'agenda', 'k', ${quando})`;

async function indicacao(q: any, parceiro: string, sentido: string, razao: string) {
  await q.sistema();
  const emp = await q.um("select id from public.empresas_grupo where codigo = 'wise'");
  const cli = await q.um("insert into public.clientes (razao_social, contato_nome, consentimento) values ($1, 'Ana', true) returning id", [razao]);
  await q.sql("insert into public.indicacoes (sentido, parceiro_id, empresa_grupo_id, cliente_id, origem) values ($1, $2, $3, $4, 'reuniao')", [sentido, parceiro, emp.id, cli.id]);
}

describe("Recebidas", () => {
  it("junta os cadastros pelo link e as indicações do parceiro para o grupo; a indicação do grupo para o parceiro fica fora", () =>
    transacao(async (q) => {
      await q.sistema();
      await q.sql(cadastro(P.A, "11222333000181"));
      await indicacao(q, P.B, "parceiro_para_grupo", "Recebida SA");
      await indicacao(q, P.B, "grupo_para_parceiro", "Enviada SA");
      await q.como(U.parcerias);
      const r = await q.sql("select tipo, parceiro_id, empresa, contato, aberta from public.oportunidades_recebidas where empresa in ('Cliente 11222333000181', 'Recebida SA', 'Enviada SA') order by tipo");
      expect(r).toEqual([
        { tipo: "indicacao", parceiro_id: P.B, empresa: "Recebida SA", contato: "Ana", aberta: true },
        { tipo: "link", parceiro_id: P.A, empresa: "Cliente 11222333000181", contato: "Rui", aberta: true },
      ]);
      // O parceiro não vê os cadastros pelo link de ninguém (a RLS de cada tabela vale na visão)
      await q.como(U.parceiroB);
      expect((await q.sql("select 1 from public.oportunidades_recebidas where tipo = 'link'")).length).toBe(0);
    }));
});

describe("Parceiros com mais interação", () => {
  it("soma os pesos na janela, separa quem esfriou e só a Gestão consulta", () =>
    transacao(async (q) => {
      // Os dados fictícios comuns já têm interação: o teste mede o que muda
      await q.como(U.parcerias);
      const consulta = "select grupo, parceiro_id, pontos, pontos_antes, indicacoes_recebidas, cadastros_link, reunioes, dias_whatsapp from public.resultados_interacao(90, 50) where parceiro_id = any($1)";
      const antes = await q.sql(consulta, [[P.A, P.B, P.C]]);
      const base = (id: string, k: string) => Number(antes.find((x: any) => x.parceiro_id === id)?.[k] ?? 0);
      await q.sistema();
      // A: uma indicação recebida (8) e um cadastro pelo link (6) agora
      await indicacao(q, P.A, "parceiro_para_grupo", "Agora SA");
      await q.sql(cadastro(P.A, "99888777000166"));
      // B: muito contato há 100 dias e nada agora
      await q.sql("insert into public.pontos_contato (parceiro_id, tipo, data) select $1, 'reuniao_online', now() - interval '100 days' from generate_series(1, 3)", [P.B]);
      // C: dias com mensagem da empresa no WhatsApp (o que a Wise mandou não conta)
      await q.sql("insert into public.whatsapp_grupos (jid, nome, ativo, parceiro_id) values ('901@g.us', 'C | Wise Partners', true, $1)", [P.C]);
      await q.sql(`insert into public.whatsapp_mensagens (id, grupo_jid, autor, de_mim, texto, enviada_em) values
        ('901@g.us:1', '901@g.us', 'C', false, 'oi', now() - interval '1 day'),
        ('901@g.us:2', '901@g.us', 'C', false, 'oi de novo', now() - interval '1 day' + interval '1 minute'),
        ('901@g.us:3', '901@g.us', 'C', false, 'oi', now() - interval '3 days'),
        ('901@g.us:4', '901@g.us', 'Eu', true, 'oi', now() - interval '5 days')`);
      await q.como(U.consultor);
      expect(await q.falha("select * from public.resultados_interacao()")).toBeTruthy();
      await q.como(U.parcerias);
      const r = await q.sql(consulta, [[P.A, P.B, P.C]]);
      const de = (id: string) => r.find((x: any) => x.parceiro_id === id);
      expect(de(P.A)).toMatchObject({
        grupo: "mais", pontos: base(P.A, "pontos") + 14,
        indicacoes_recebidas: base(P.A, "indicacoes_recebidas") + 1, cadastros_link: base(P.A, "cadastros_link") + 1,
      });
      expect(de(P.C)).toMatchObject({ grupo: "mais", pontos: base(P.C, "pontos") + 2, dias_whatsapp: base(P.C, "dias_whatsapp") + 2 });
      expect(de(P.B)?.pontos_antes).toBe(base(P.B, "pontos_antes") + 15);
      if (base(P.B, "pontos") === 0) expect(de(P.B)?.grupo).toBe("esfriando");
      // Quem não é da Gestão não consulta, e a lista vem em ordem de pontos
      const mais = r.filter((x: any) => x.grupo === "mais").map((x: any) => x.pontos);
      expect(mais).toEqual([...mais].sort((a: number, b: number) => b - a));
    }));
});
