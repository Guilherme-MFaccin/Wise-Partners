// Categorias em áreas, com nome curto (migração 61, 06/12/2026): o filtro da Comunidade mostra as áreas e, dentro delas,
// as categorias pelo nome curto. Toda categoria ativa precisa de área e de um nome curto que caiba no filtro.
import { beforeAll, describe, expect, it } from "vitest";
import { U, prepararDados, transacao } from "./ajuda";

const AREAS = ["vendas", "tecnologia", "industria", "gestao", "financas", "internacional", "sustentabilidade", "ecossistema", "outros"];

describe("Categorias em áreas", () => {
  beforeAll(prepararDados);

  it("toda categoria tem área conhecida e nome curto de até 32 letras; só a categoria Outra fica em Outros", () =>
    transacao(async (q) => {
      const cats = await q.sql("select nome, area, nome_curto from public.categorias where ativa");
      expect(cats.length).toBeGreaterThan(40);
      for (const c of cats) {
        expect(AREAS, c.nome).toContain(c.area);
        expect(c.nome_curto, c.nome).toBeTruthy();
        expect(c.nome_curto.length, c.nome).toBeLessThanOrEqual(32);
        expect(c.nome_curto, c.nome).not.toMatch(/[–—]/);
      }
      expect(cats.filter((c: any) => c.area === "outros").map((c: any) => c.nome)).toEqual(["Outra categoria"]);
      const por = (n: string) => cats.find((c: any) => c.nome === n);
      expect(por("CRM / força de vendas")).toMatchObject({ area: "vendas", nome_curto: "CRM e vendas" });
      expect(por("Instalação no Paraguai")).toMatchObject({ area: "internacional" });
      expect(por("Atendimento e WhatsApp")).toMatchObject({ area: "vendas" });
    }));

  it("quem usa a vitrine lê área e nome curto; o nome curto respeita o limite", () =>
    transacao(async (q) => {
      await q.como(U.parceiroB);
      const c = await q.um("select area, nome_curto from public.categorias where nome = 'ERP'");
      expect(c).toMatchObject({ area: "tecnologia", nome_curto: "ERP" });
      await q.sistema();
      expect(await q.falha("update public.categorias set nome_curto = repeat('x', 40) where nome = 'ERP'")).toBeTruthy();
      expect(await q.falha("update public.categorias set area = 'nada' where nome = 'ERP'")).toBeTruthy();
    }));
});
