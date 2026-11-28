// Ajustes de 28/11/2026: minicurso publicado com aulas e prova, aulas para qualquer empresa logada, resultados só para a Gestão.
import { beforeAll, describe, expect, it } from "vitest";
import { U, prepararDados, transacao } from "./ajuda";

beforeAll(prepararDados);

describe("Minicurso, aulas e resultados", () => {
  it("o minicurso Como vender a Wise Makers está publicado, com seis aulas em texto e cinco perguntas com gabarito", () =>
    transacao(async (q) => {
      await q.sistema();
      const t = await q.um("select id, publicada, nota_minima from public.trilhas where chave = 'como_vender'");
      expect(t).toMatchObject({ publicada: true, nota_minima: 70 });
      expect((await q.um("select count(*)::int n from public.trilha_modulos where trilha_id = $1 and tipo = 'texto' and length(texto) > 200", [t.id])).n).toBe(6);
      expect((await q.um("select count(*)::int n from public.trilha_perguntas p join public.trilha_gabarito g on g.pergunta_id = p.id where p.trilha_id = $1", [t.id])).n).toBe(5);
      const textos = (await q.sql("select texto from public.trilha_modulos where trilha_id = $1", [t.id])).map((r: any) => r.texto).join(" ");
      expect(/[–—]/.test(textos)).toBe(false);
    }));

  it("as aulas aparecem para empresas e para o time; resultados só para a Gestão", () =>
    transacao(async (q) => {
      await q.como(U.parceiroB);
      expect((await q.sql("select titulo from public.aulas_wise()")).length).toBe(6);
      await q.como(null);
      expect(await q.falha("select * from public.aulas_wise()")).toBeTruthy();
      await q.como(U.consultor);
      expect(await q.falha("select public.resultados_periodo(current_date - 30, current_date)")).toMatch(/Sem permissão/);
      await q.como(U.parcerias);
      const r = (await q.um("select public.resultados_periodo(current_date - 30, current_date) r")).r;
      expect(Object.keys(r.numeros).sort()).toEqual(["cadastros", "clientes_fechados", "comissoes_a_pagar", "comissoes_pagas", "indicacoes", "novos_parceiros", "parceiros_ativos"]);
      expect(r.serie).toHaveLength(6);
    }));
});
