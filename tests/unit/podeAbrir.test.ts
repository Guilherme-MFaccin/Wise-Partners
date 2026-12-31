import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SECOES_INTERNAS, inicioInterno, podeAbrir, secoesInternas } from "@/lib/navegacao";

const gestao = { papel: "admin" }, diretoria = { papel: "admin", is_diretor: true }, time = { papel: "consultor" }, financeiro = { papel: "consultor", is_financeiro: true };
const SO_GESTAO = ["/app/parceiros", "/app/parceiros/1?aba=contatos", "/app/usuarios", "/app/resultados", "/app/candidatos/funil", "/app/candidatos/campanhas", "/app/base", "/app/base-ativa",
  "/app/base-ativa/1", "/app/tarefas", "/app/mensagens?g=1", "/app/conversas", "/app/preparar", "/app/contrato/minuta", "/app/comunicados", "/app/catalogo/membros", "/app/vitrine"];
const DO_TIME = ["/app/oportunidades/wise", "/app/oportunidades/o/1?aba=cliente", "/app/rfp", "/app/rfp/1", "/app/comunidade", "/app/comunidade/1", "/app/hub/empresas", "/app/hub/empresas/1",
  "/app/hub/roteiro", "/app/formacao/aulas/x", "/app/guia", "/app/guia/rfp"];

describe("podeAbrir: o endereço segue o menu", () => {
  it("a Gestão e a Diretoria abrem tudo (as conversas da Diretoria têm a própria regra)", () => {
    for (const p of [gestao, diretoria]) for (const x of [...SO_GESTAO, ...DO_TIME, "/app/comissoes"]) expect(podeAbrir(p, x), x).toBe(true);
  });
  it("o Time do grupo abre Funis, Comunidade, Consultoria e Guia, e nada da Gestão", () => {
    for (const x of DO_TIME) expect(podeAbrir(time, x), x).toBe(true);
    for (const x of [...SO_GESTAO, "/app/comissoes"]) expect(podeAbrir(time, x), x).toBe(false);
  });
  it("o Financeiro abre só Comissões", () => {
    expect(podeAbrir(financeiro, "/app/comissoes?aba=todas")).toBe(true);
    for (const x of [...SO_GESTAO, ...DO_TIME]) expect(podeAbrir(financeiro, x), x).toBe(false);
  });
  it("conta, avisos e a primeira tela abrem para todos, sem volta infinita", () => {
    for (const p of [gestao, diretoria, time, financeiro]) for (const x of ["/app", "/app/", "/app/conta", "/app/notificacoes", inicioInterno(p)]) expect(podeAbrir(p, x), x).toBe(true);
    expect(podeAbrir(null, "/app")).toBe(false);
  });
  it("a consultoria integral abre para o consultor com carteira e para a Diretoria; Consultores, só para a Diretoria", () => {
    const x = "/app/consultoria/clientes/1?ver=plano", consultor = { papel: "consultor", atende_consultoria: true };
    for (const p of [diretoria, consultor, { ...gestao, atende_consultoria: true }]) { expect(podeAbrir(p, x)).toBe(true); expect(podeAbrir(p, "/app/consultoria/metodo/aula/a")).toBe(true); }
    for (const p of [gestao, time, financeiro]) expect(podeAbrir(p, x)).toBe(false);
    expect(podeAbrir(diretoria, "/app/consultoria/consultores")).toBe(true);
    expect(secoesInternas(consultor)[0].abas.some((a) => a.to.endsWith("/consultores"))).toBe(false);
    expect(inicioInterno(consultor)).toBe("/app/consultoria");
    // 31/12/2026: a consultoria abre o portal de quem a tem; quem só cuida das parcerias começa pela Consultoria de parceiros
    expect(inicioInterno(diretoria)).toBe("/app/consultoria/consultores"); expect(inicioInterno({ ...gestao, atende_consultoria: true })).toBe("/app/consultoria");
    expect(podeAbrir(diretoria, "/app/consultoria")).toBe(true);
  });
  it("toda aba do menu de cada pessoa abre", () => {
    for (const p of [gestao, time, financeiro]) for (const s of secoesInternas(p)) for (const a of s.abas) expect(podeAbrir(p, a.to), a.to).toBe(true);
    expect(SECOES_INTERNAS.length).toBeGreaterThan(0);
  });
  it("a guarda envolve a área inteira", () => {
    expect(readFileSync("src/App.tsx", "utf8")).toContain('path="/app" element={<Protegida publico="interno"><SoDoMenu><AppLayout /></SoDoMenu></Protegida>}');
  });
});
