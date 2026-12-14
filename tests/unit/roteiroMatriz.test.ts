// Roteiro do Diagnóstico 360 versão 3: Matriz dividida por pilar, nota do cliente com "não sei" e progresso por bloco.
import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { validarRoteiro } from "@/components/hub/consultoria/dados";
import { calcularProgresso, notasDoPilar } from "@/components/hub/consultoria/progresso";

const PILARES = ["identidade", "demanda", "conversao", "expansao", "governanca"];
const CRITERIOS = ["estrategia", "processo", "dados", "tecnologia", "pessoas"];
const bloco = (id: string, extra: Record<string, unknown> = {}) => ({ id, titulo: `Bloco ${id}`, tipo: "perguntas", perguntas: [{ id: `${id}.1`, texto: "Pergunta", essencial: true }], ...extra });
const matriz = (pilar?: string) => ({ id: `m.${pilar ?? "todas"}`, titulo: "Matriz", minutos: 3, tipo: "matriz", ...(pilar ? { pilar } : {}) });
const roteiro = (blocos: unknown[]) => JSON.stringify({ versao: "t", titulo: "Teste", blocos });

describe("validarRoteiro com a Matriz por pilar", () => {
  it("aceita um bloco de Matriz por pilar", () => {
    const r = validarRoteiro(roteiro([bloco("1"), ...PILARES.map((p) => matriz(p))]));
    expect(r.ok).toBe(true);
  });
  it("continua aceitando um bloco único com as 25 afirmações", () => {
    expect(validarRoteiro(roteiro([bloco("1"), matriz()])).ok).toBe(true);
  });
  it("recusa pilar repetido, pilar faltando e bloco único com pilar", () => {
    const repetido = validarRoteiro(roteiro([...PILARES.slice(0, 4).map((p) => matriz(p)), { ...matriz("identidade"), id: "x" }]));
    expect(repetido.ok).toBe(false);
    if (!repetido.ok) expect(repetido.erros.join(" ")).toMatch(/mesmo pilar/);
    const faltando = validarRoteiro(roteiro(PILARES.slice(0, 3).map((p) => matriz(p))));
    expect(faltando.ok).toBe(false);
    expect(validarRoteiro(roteiro([matriz("demanda")])).ok).toBe(false);
  });
  it("recusa pilar que não existe", () => {
    expect(validarRoteiro(roteiro([matriz("vendas")])).ok).toBe(false);
  });
});

describe("progresso com a Matriz por pilar", () => {
  const r = validarRoteiro(roteiro([bloco("1"), ...PILARES.map((p) => matriz(p))]));
  if (!r.ok) throw new Error("roteiro de teste inválido");
  const notasDe = (pilares: string[], nota = 3) => Object.fromEntries(pilares.flatMap((p) => CRITERIOS.map((c) => [`${p}.${c}`, nota])));

  it("fecha o bloco do pilar com as 5 notas oficiais dele", () => {
    const pr = calcularProgresso(r.roteiro, { respostas: { "1.1": "ok" }, matriz: notasDe(["identidade", "demanda"]), dados: {} });
    expect(pr.essenciais).toBe(6);
    expect(pr.essenciaisFeitos).toBe(3);
    expect(pr.faltando.filter((f) => /^Matriz 5x5: .+ \(0 de 5\)$/.test(f.texto))).toHaveLength(3);
  });
  it("não conta nota fora de 1 a 5 como oficial", () => {
    expect(notasDoPilar({ "identidade.estrategia": 0, "identidade.processo": 4 }, "identidade")).toBe(1);
  });
});

// O roteiro v3 que vai para a produção passa na mesma validação da tela da Gestão
describe.runIf(!!process.env.ROTEIRO_V3)("roteiro v3", () => {
  it("é válido", async () => {
    const { readFileSync } = await import("node:fs");
    const r = validarRoteiro(readFileSync(process.env.ROTEIRO_V3!, "utf8"));
    expect(r.ok ? [] : r.erros).toEqual([]);
  });
});
