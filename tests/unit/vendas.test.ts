// Planilha de vendas da empresa (01/2027): os desenhos que a leitura aceita.
import { describe, expect, it } from "vitest";
import { lerMes, lerVendas } from "@/lib/hub/vendas";

const HOJE = "2026-12-27";

describe("planilha de vendas", () => {
  it("lê o mês escrito de várias formas", () => {
    for (const x of ["03/2026", "3/26", "mar/26", "Março de 2026", "março 2026", "2026-03", "15/03/2026", new Date(Date.UTC(2026, 2, 31))]) expect(lerMes(x)).toBe("2026-03-01");
    for (const x of ["março", "", null, "13/2026", "Total", "abc 2026"]) expect(lerMes(x)).toBeNull();
  });

  it("uma linha por venda: soma por mês e vendedor e conta os pedidos", () => {
    const r = lerVendas([["Relatório de vendas"], ["Data", "Pedido", "Vendedor", "Valor total"], ["01/10/2026", "10", "Ana", "R$ 1.200,50"], ["02/10/2026", "10", "ana ", "100"], ["03/10/2026", "11", "Ana", "200"],
      ["05/11/2026", "12", "Bruno", 300], ["", "", "Total", "1800"], ["05/01/2027", "13", "Bruno", "9"]], HOJE);
    expect(r).toEqual({ erro: null, ignoradas: 2, linhas: [
      { mes: "2026-10-01", vendedor: "Ana", valor: 1500.5, vendas: 2, propostas: null }, { mes: "2026-11-01", vendedor: "Bruno", valor: 300, vendas: 1, propostas: null }] });
  });

  it("uma linha por mês, com vendas e propostas, e sem vendedor", () => {
    const r = lerVendas([["Mês", "Faturamento", "Vendas", "Orçamentos"], ["10/2026", "10.000,00", "5", "20"], ["11/2026", "12.000,00", "", "18"]], HOJE);
    expect(r.linhas).toEqual([{ mes: "2026-10-01", vendedor: "", valor: 10000, vendas: 5, propostas: 20 }, { mes: "2026-11-01", vendedor: "", valor: 12000, vendas: null, propostas: 18 }]);
    // Sem a coluna de vendas, o número de vendas fica em branco, e não 1
    expect(lerVendas([["Mês", "Faturamento"], ["10/2026", "10"], ["11/2026", "20"]], HOJE).linhas[0].vendas).toBeNull();
  });

  it("tabela de vendedores por mês, nos dois sentidos", () => {
    const esperado = [{ mes: "2026-10-01", vendedor: "Ana", valor: 100 }, { mes: "2026-10-01", vendedor: "Bruno", valor: 50 }, { mes: "2026-11-01", vendedor: "Ana", valor: 120 }];
    const so = (l: { mes: string; vendedor: string; valor: number }[]) => l.map(({ mes, vendedor, valor }) => ({ mes, vendedor, valor }));
    expect(so(lerVendas([["Vendedor", "out/26", "nov/26"], ["Ana", 100, 120], ["Bruno", 50, ""], ["Total", 150, 120]], HOJE).linhas)).toEqual(esperado);
    expect(so(lerVendas([["", "Ana", "Bruno", "Total"], ["out/26", 100, 50, 150], ["nov/26", 120, "", 120]], HOJE).linhas)).toEqual(esperado);
  });

  it("explica quando não dá para ler", () => {
    expect(lerVendas([["Produto", "Cor"], ["A", "B"]], HOJE).erro).toContain("Não achamos as colunas");
    expect(lerVendas([], HOJE).erro).toContain("vazia");
  });
});
