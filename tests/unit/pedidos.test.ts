// Relatório de pedidos enviado na etapa de dados (questionário v2): leitura de colunas, datas e valores no formato
// brasileiro, e os cálculos que alimentam o plano (faturamento, ticket médio, concentração, ABC).
import { describe, expect, it } from "vitest";
import { acharColunas, calcular, lerData, lerValor, pedidosDasLinhas } from "@/lib/formulario/pedidos";

describe("leitura da planilha", () => {
  it("acha as colunas por nomes comuns de ERP, com ou sem acento", () => {
    expect(acharColunas(["Data de Emissão", "Nº", "Razão Social", "Representante", "Valor Total"]))
      .toEqual({ data: 0, pedido: 1, cliente: 2, vendedor: 3, valor: 4 });
  });

  it("lê datas e valores no formato brasileiro", () => {
    expect(lerData("05/03/2026")?.toISOString().slice(0, 10)).toBe("2026-03-05");
    expect(lerData("2026-03-05")?.toISOString().slice(0, 10)).toBe("2026-03-05");
    expect(lerData("ontem")).toBeNull();
    expect(lerValor("R$ 1.234,56")).toBe(1234.56);
    expect(lerValor("1234.5")).toBe(1234.5);
    expect(lerValor("")).toBeNull();
  });

  it("diz o que falta quando a planilha não tem data, cliente ou valor", () => {
    expect(pedidosDasLinhas([["Pedido", "Cliente"], ["1", "A"]]).faltam).toEqual(["data", "valor"]);
  });

  it("pula linhas incompletas", () => {
    const { pedidos } = pedidosDasLinhas([
      ["Data", "Cliente", "Valor"], ["01/01/2026", "A", "100,00"], ["", "B", "50"], ["02/01/2026", "", "10"],
    ]);
    expect(pedidos).toHaveLength(1);
  });
});

describe("cálculos", () => {
  const linhas = [["Data", "Pedido", "Cliente", "Vendedor", "Valor"]];
  for (let m = 1; m <= 12; m++) {
    const mm = String(m).padStart(2, "0");
    linhas.push([`10/${mm}/2026`, `A${m}`, "Cliente A", "Ana", "800,00"]);
    linhas.push([`15/${mm}/2026`, `B${m}`, "Cliente B", "Bia", "200,00"]);
  }

  it("calcula faturamento, ticket e concentração", () => {
    const c = calcular(pedidosDasLinhas(linhas).pedidos)!;
    expect(c.pedidos).toBe(24);
    expect(c.clientes).toBe(2);
    expect(c.fat_mensal_12m).toBe(1000);
    expect(c.ticket_medio).toBe(500);
    expect(c.maior_cliente_pct).toBe(80);
    expect(c.fat_mes).toHaveLength(12);
  });

  it("não calcula nada sem pedidos", () => {
    expect(calcular([])).toBeNull();
  });
});
