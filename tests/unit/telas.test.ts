import { existsSync, readdirSync, readFileSync } from "node:fs";
import { EXPLICACOES } from "@/components/entenda";
import { describe, expect, it, vi } from "vitest";
import { SECOES_PARCEIRO } from "@/lib/navegacao";
import { telaDe, TODAS_AS_TELAS } from "@/lib/telas";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

// Toda rota das áreas logadas precisa de banner e de explicação (src/lib/telas.ts)
const app = readFileSync("src/App.tsx", "utf8");
const bloco = (de: string, ate: string) => app.slice(app.indexOf(de), app.indexOf(ate, app.indexOf(de)));

describe("Banner e explicação de cada tela", () => {
  it("toda foto existe, todo banner tem ação e nenhum texto tem travessão", () => {
    for (const t of Object.values(TODAS_AS_TELAS).flat()) {
      if (t.banner) {
        expect(existsSync(`public${t.banner.foto}`), t.banner.foto).toBe(true);
        expect(t.banner.acao, t.nome).toBeTruthy();
      }
      expect(JSON.stringify([t.nome, t.banner])).not.toMatch(/[\u2013\u2014]/);
    }
  });
  it("cada tela tem uma explicação só dela, e nenhuma explicação sobra", () => {
    const usadas = new Set<string>();
    for (const telas of Object.values(TODAS_AS_TELAS)) {
      const ids = telas.map((t) => t.explica);
      expect(ids.filter((id) => !EXPLICACOES[id])).toEqual([]);
      ids.forEach((id) => usadas.add(id));
    }
    // A mesma explicação só pode aparecer em outro público, na mesma rota
    const rotas = new Map<string, string>();
    for (const t of Object.values(TODAS_AS_TELAS).flat()) { expect(rotas.get(t.explica) ?? t.rotas[0], t.explica).toBe(t.rotas[0]); rotas.set(t.explica, t.rotas[0]); }
    expect(Object.keys(EXPLICACOES).filter((id) => !usadas.has(id))).toEqual([]);
    expect(new Set(Object.values(EXPLICACOES).map((e) => e.Corpo)).size).toBe(Object.keys(EXPLICACOES).length);
    for (const a of readdirSync("src/components/entenda")) expect(readFileSync(`src/components/entenda/${a}`, "utf8"), a).not.toMatch(/[\u2013\u2014]/);
  });
  it("nenhuma rota do App fica sem entrada", () => {
    const sem: string[] = [];
    for (const [base, publicos] of [["/parceiro", ["parceiro", "empresa"]], ["/app", ["wise"]]] as const) {
      const trecho = bloco(`path="${base}"`, "\n                </Route>");
      for (const m of trecho.matchAll(/<Route path="([^"*]+)" element=\{(.*?)\} \/>/g)) {
        if (m[1].startsWith("/") || /Navigate|Redirecionar|CursoAntigo|ParaMensagens|IndicacaoAntiga/.test(m[2])) continue;
        const caminho = `${base}/${m[1].replace(/:[a-zA-Z]+\??/g, "x1")}`;
        for (const p of publicos) if (!telaDe(p, caminho)) sem.push(`${p} ${caminho}`);
      }
    }
    expect(sem).toEqual([]);
    expect(SECOES_PARCEIRO.length).toBeGreaterThan(0);
  });
});
