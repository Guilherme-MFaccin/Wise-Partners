// Regras do Diagnóstico 360 em autopreenchimento (questionário v2, 18/12/2026): retrato, Não sei fora das médias,
// faturamento, meta em escada, 3 pontos e o plano calculado por regras (sem travessão e sem número inventado).
import { describe, expect, it } from "vitest";
import config from "../../supabase/questionarios/v2.json";
import {
  exportarRoteiro, faturamentoMensal, frasesRespondidas, metaEscada, planoPorRegras360, retrato, tresPontos, vendedores,
  type Questionario, type Respostas,
} from "@shared/diagnostico360";

const cfg = config as unknown as Questionario;
const PILARES = ["identidade", "demanda", "conversao", "expansao", "governanca"];
const ANGULOS = ["estrategia", "processo", "dados", "tecnologia", "pessoas"];

function matriz(nota: (p: string, a: string) => number): Respostas {
  const r: Respostas = {};
  for (const p of PILARES) for (const a of ANGULOS) r[`matriz.${p}.${a}`] = { v: nota(p, a) };
  return r;
}

const base: Respostas = {
  ...matriz((p, a) => (p === "expansao" ? 1 : p === "identidade" && a === "dados" ? 0 : 3)),
  e2_fat: { v: 180000 }, e2_meta_tipo: { v: "valor" }, e2_meta: { v: 2800000 },
  time: { v: [{ nome: "Ana", funcao: "interno" }, { nome: "Bia", funcao: "externo" }, { nome: "Caio", funcao: "gestor" }] },
};

describe("retrato", () => {
  it("conta Não sei como respondida, mas deixa fora da média", () => {
    const ret = retrato(cfg, base);
    expect(ret.respondidas).toBe(25);
    expect(ret.naoSei).toBe(1);
    const ident = ret.pilares.find((p) => p.chave === "identidade")!;
    expect(ident.media).toBe(3);
    expect(ident.notas.dados).toBe(0);
  });

  it("aponta o pilar mais fraco", () => {
    expect(retrato(cfg, base).maisFraco).toBe("expansao");
  });

  it("conta só as frases respondidas", () => {
    const parcial = { ...base };
    delete parcial["matriz.governanca.pessoas"];
    expect(frasesRespondidas(cfg, parcial)).toBe(24);
    expect(frasesRespondidas(cfg, base)).toBe(25);
  });
});

describe("números da empresa", () => {
  it("usa o faturamento informado e cai na faixa quando não há", () => {
    expect(faturamentoMensal(base, "100k_200k")).toEqual({ valor: 180000, origem: "informado" });
    expect(faturamentoMensal({}, "100k_200k").origem).toBe("faixa");
  });

  it("não conta gestor como vendedor", () => {
    expect(vendedores(base)).toBe(2);
  });
});

describe("meta em escada", () => {
  it("soma 12 meses e chega à meta do ano quando ela é alcançável", () => {
    const m = metaEscada(base, "100k_200k", 11)!;
    expect(m.escada).toHaveLength(12);
    expect(m.total_escada).toBe(m.escada.reduce((s, x) => s + x.valor, 0));
    expect(m.crescimento_mes).toBeLessThanOrEqual(0.04);
    expect(m.escada[0].mes).toBe("dez");
  });

  it("não existe sem faturamento", () => {
    expect(metaEscada({}, null)).toBeNull();
  });
});

describe("3 pontos e plano por regras", () => {
  it("põe o pilar mais fraco primeiro, sem repetir pilar", () => {
    const pts = tresPontos(cfg, base, "100k_200k");
    expect(pts).toHaveLength(3);
    expect(pts[0].pilar).toBe("expansao");
    expect(new Set(pts.map((p) => p.pilar)).size).toBe(3);
  });

  it("monta o plano sem travessão e com os números das respostas", () => {
    const plano = planoPorRegras360(cfg, base, { faixa: "100k_200k", empresa: "Empresa Teste", parceiro: "Parceiro", hoje: "2026-12-18" });
    const texto = JSON.stringify(plano);
    expect(texto).not.toMatch(/[\u2013\u2014]/);
    // 31/12/2026: sem reavaliação, e o plano não se apresenta mais como de 90 dias
    expect(texto).not.toMatch(/reavalia|plano de ação de 90 dias|os 90 dias/i);
    expect(plano.acompanhamento).toEqual([]);
    expect(plano.tres_pontos).toHaveLength(3);
    expect(plano.meta_escada?.base_mensal).toBe(180000);
  });
});

describe("exportação no formato do roteiro", () => {
  it("aceita respostas antigas com texto onde o formato pede lista", () => {
    const r: Respostas = { g5: { v: "nenhuma" }, g12: { v: "Só treinamentos pontuais de produto" }, e2_fat: { v: 180000, o: "informado" } };
    const texto = exportarRoteiro(cfg, r, { empresa: "Ferragens Teste", parceiro: "Parceiro Teste", faixa: null });
    expect(texto).toContain("Empresa: Ferragens Teste");
    expect(texto).toContain("Só treinamentos pontuais de produto");
    expect(texto).toContain("Matriz 5x5");
    expect(texto).not.toMatch(/[\u2013\u2014]/);
  });
});
