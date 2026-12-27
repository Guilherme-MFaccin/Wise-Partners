import { describe, expect, it } from "vitest";
import { MODELOS_FUNIL, ORDEM_MODELOS, colunaNoModelo, mover, type ColunaFunil } from "@/lib/funil";

describe("Funil de cadastros", () => {
  it("cada coluna diz o que chegou, o que falta e o que faz passar; a última encerra", () => {
    for (const m of ORDEM_MODELOS) {
      const { etapas } = MODELOS_FUNIL[m];
      etapas.forEach((e, i) => {
        expect(e.chegou && e.falta).toBeTruthy();
        expect(!!e.passa).toBe(i < etapas.length - 1);
        expect(!!e.fim).toBe(i === etapas.length - 1);
      });
      // Depois da primeira coluna que anda sozinha, todas andam sozinhas
      const i = etapas.findIndex((e) => e.fixa);
      expect(etapas.slice(i).every((e) => e.fixa)).toBe(true);
      expect(etapas[i].id).toBe("acesso");
    }
    expect(JSON.stringify(MODELOS_FUNIL)).not.toMatch(/[\u2013\u2014]/);
  });
  it("nenhuma empresa some do quadro: a coluna que o modelo não tem cai na anterior", () => {
    expect(colunaNoModelo("cliente", "decisao")).toBe("chamado");
    expect(colunaNoModelo("parceiro", "entrou")).toBe("acesso");
    expect(colunaNoModelo("comunidade", "indicou")).toBe("entrou");
    const todas: ColunaFunil[] = ["chegou", "chamado", "reuniao", "conversou", "decisao", "acesso", "entrou", "termos", "prova", "indicou", "ativa", "pagina"];
    for (const m of ORDEM_MODELOS) for (const c of todas) expect(MODELOS_FUNIL[m].etapas.some((e) => e.id === colunaNoModelo(m, c))).toBe(true);
  });
  it("antes do acesso a Wise move; depois, só o fato move", () => {
    expect(mover({ tipo: "empresa", modelo: "parceiro", coluna: "chegou" }, "decisao")).toEqual({ faz: "etapa", etapa: "proposta_decisor" });
    expect(mover({ tipo: "cadastro", modelo: "parceiro", coluna: "chegou" }, "reuniao")).toEqual({ faz: "situacao", situacao: "reuniao_marcada" });
    expect(mover({ tipo: "cadastro", modelo: "parceiro", coluna: "reuniao" }, "conversou")).toEqual({ faz: "aprovar" });
    expect(mover({ tipo: "empresa", modelo: "parceiro", coluna: "decisao" }, "acesso")).toEqual({ faz: "aprovar" });
    expect(mover({ tipo: "empresa", modelo: "parceiro", coluna: "decisao" }, "prova").faz).toBe("nada");
    expect(mover({ tipo: "empresa", modelo: "parceiro", coluna: "termos" }, "chegou").faz).toBe("nada");
  });
});
