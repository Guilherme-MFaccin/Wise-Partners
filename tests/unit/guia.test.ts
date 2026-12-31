import { existsSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { chegamDeCem, etapaDoGuia, linkDoGuia, passouDoTempo, PROCESSOS_GUIA } from "@/lib/guia";
import { COLUNAS_BASE_ATIVA } from "@/lib/baseAtiva";
import { MODELOS_FUNIL, ORDEM_MODELOS } from "@/lib/funil";
import { PASSOS_CLIENTE } from "@/components/app-parceiro/jornada";
import { ETAPAS_RFP_ABERTAS } from "@/components/rfp/funil";
import { LISTA_PROCESSOS } from "@/components/rfp/processos";
import { SECOES_INTERNAS, secoesInternas } from "@/lib/navegacao";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

describe("Guia dos processos", () => {
  const etapas = PROCESSOS_GUIA.flatMap((p) => p.modelos.flatMap((m) => m.etapas.map((e, i) => ({ p, m, e, ultima: i === m.etapas.length - 1 }))));
  it("toda coluna de todo quadro tem a sua parte no Guia", () => {
    for (const m of ORDEM_MODELOS) for (const e of MODELOS_FUNIL[m].etapas) expect(etapaDoGuia("novos-parceiros", e.id, m)?.titulo, `${m} ${e.id}`).toBe(e.titulo);
    for (const x of PASSOS_CLIENTE) expect(etapaDoGuia("clientes-indicados", x.id)?.titulo).toBe(x.titulo);
    for (const x of ETAPAS_RFP_ABERTAS) expect(etapaDoGuia("rfp-quem-pede", x), x).toBeTruthy();
    for (const m of LISTA_PROCESSOS) for (const e of m.etapas) expect(etapaDoGuia("rfp-quem-resolve", e.chave, m.id)?.titulo, `${m.id} ${e.chave}`).toBe(e.titulo);
    for (const x of COLUNAS_BASE_ATIVA) expect(etapaDoGuia("base-ativa", x), x).toBeTruthy();
  });
  it("toda etapa que tem continuação diz a meta, o tempo, o que fazer e quem faz", () => {
    for (const { p, m, e, ultima } of etapas) {
      const nome = `${p.id} ${m.id} ${e.id}`;
      expect(e.precisa.length, nome).toBeGreaterThan(0);
      expect(e.quem && e.tempo.texto, nome).toBeTruthy();
      if (p.grupo === "Funis" && p.id !== "campanhas" && !ultima) { expect(e.segue, nome).toBeTruthy(); expect(e.sequencia.length, nome).toBeGreaterThan(0); }
      if (e.segue) expect(e.segue.pct > 0 && e.segue.pct <= 100, nome).toBe(true);
      expect([...e.sequencia].sort((a, b) => a.dia - b.dia), nome).toEqual(e.sequencia);
      if (e.mensagem) expect(e.mensagem, nome).toMatch(/^(Olá|\[nome\], aqui é)/);
    }
    for (const { p, e } of etapas) if (p.id === "rfp-quem-resolve") expect(`${e.chegou} ${e.falta} ${e.passa}`, e.id).not.toMatch(/você|sua empresa/i);
    expect(JSON.stringify(PROCESSOS_GUIA)).not.toMatch(/[\u2013\u2014]|undefined|webinário/);
    for (const p of PROCESSOS_GUIA) { expect(existsSync(`public/menu/${p.foto}.webp`), p.foto).toBe(true); for (const m of p.modelos) expect(new Set(m.etapas.map((e) => e.id)).size).toBe(m.etapas.length); }
  });
  it("o link leva à etapa, com o caminho certo", () => {
    expect(linkDoGuia("novos-parceiros", "chamado", "parceiro")).toBe("/app/guia/novos-parceiros#chamado");
    expect(linkDoGuia("novos-parceiros", "chegou", "cliente")).toBe("/app/guia/novos-parceiros?modelo=cliente#chegou");
  });
  it("a conta de cada 100 segue as metas, e o aviso de atraso segue o tempo da etapa", () => {
    const cem = chegamDeCem(PROCESSOS_GUIA.find((p) => p.id === "novos-parceiros")!.modelos[0].etapas)!;
    expect(cem.slice(0, 4)).toEqual([100, 50, 20, 14]);
    const e = etapaDoGuia("novos-parceiros", "chegou"), agora = Date.parse("2027-01-10T12:00:00Z");
    expect(passouDoTempo(e, "2027-01-05T12:00:00Z", agora)).toBe(true);
    expect(passouDoTempo(e, "2027-01-09T12:00:00Z", agora)).toBe(false);
    expect(passouDoTempo(e, null, agora)).toBe(false);
  });
  it("a Diretoria não vê Conversas nem Tarefas e começa pelas carteiras da consultoria", () => {
    const igor = secoesInternas({ papel: "admin", is_diretor: true, is_financeiro: true }), gerente = secoesInternas({ papel: "admin" });
    expect(igor.map((s) => s.id)).toEqual(["consultoria", "hub", "candidatos", "base-ativa", "catalogo", "comissoes", "resultados", "guia", "ajustes"]);
    // A consultoria integral só aparece para o consultor com carteira e para a Diretoria (migração 115)
    expect(gerente.map((s) => s.id)).toEqual(SECOES_INTERNAS.filter((s) => !s.carteira).map((s) => s.id));
    expect(igor[0].abas[0].to).toBe("/app/consultoria/consultores");
  });
});
