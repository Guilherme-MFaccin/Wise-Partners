import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SECOES_PARCEIRO } from "@/lib/navegacao";
import { telaDe, TODAS_AS_TELAS } from "@/lib/telas";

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
      expect(t.paragrafos.length, t.nome).toBeGreaterThan(0);
      expect(t.esquema.itens.length, t.nome).toBeGreaterThan(1);
      expect(JSON.stringify([t.nome, t.banner, t.paragrafos])).not.toMatch(/[\u2013\u2014]/);
    }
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
