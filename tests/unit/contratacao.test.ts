import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { andamentoDaCompra, ETAPAS_COMPRA, fraseDaEmpresa, nomeDoServico, ordenarConcorrentes, passosDaCompra } from "@/components/rfp/contratacao";
import type { ParticipanteDoCliente } from "@/components/rfp/funil";

const empresa = (x: Partial<ParticipanteDoCliente>) => ({
  id: "1", nome: "Empresa", solucao: null, proposta_valor: null, proposta_resumo: null, empresa: null, logo_caminho: null, site: null,
  situacao: "convidado", convite_em: "2026-12-01", processo: "sistema", ...x,
}) as unknown as ParticipanteDoCliente;

describe("contratações, o lado de quem compra", () => {
  it("o cartão mostra só o serviço, sem o nome da própria empresa", () => {
    expect(nomeDoServico("CRM para a Papelaria Central")).toBe("CRM");
    expect(nomeDoServico("Painéis de BI para os Laticínios do Vale")).toBe("Painéis de BI");
    expect(nomeDoServico("Consultoria comercial")).toBe("Consultoria comercial");
  });
  it("a linha de passos acompanha a etapa e termina com tudo feito", () => {
    const meio = passosDaCompra({ etapa: "avaliacao", etapa_desde: "2026-12-10" });
    expect(meio.map((p) => p.estado)).toEqual(["feito", "feito", "feito", "atual", "depois", "depois"]);
    expect(passosDaCompra({ etapa: "contratado", etapa_desde: "2026-12-10" }).every((p) => p.estado === "feito")).toBe(true);
    expect(passosDaCompra({ etapa: "cancelado", etapa_desde: "2026-12-10" })).toEqual([]);
    expect(andamentoDaCompra("cancelado").frase).toBe("Contratação cancelada");
  });
  it("cada empresa tem uma frase simples, e a escolhida vem primeiro", () => {
    expect(fraseDaEmpresa(empresa({}))).toBe("Foi chamada, falta a primeira conversa");
    expect(fraseDaEmpresa(empresa({ proposta_em: "2026-12-05" } as any))).toBe("Proposta recebida");
    expect(fraseDaEmpresa(empresa({ situacao: "nao_escolhido" }))).toBe("Não foi escolhida");
    const lista = [empresa({ id: "a", situacao: "nao_escolhido" }), empresa({ id: "b" }), empresa({ id: "c", situacao: "escolhido" })];
    expect(ordenarConcorrentes(lista).map((x) => x.id)).toEqual(["c", "b", "a"]);
  });
  it("nenhum texto usa a sigla RFP nem travessão", () => {
    const texto = JSON.stringify(ETAPAS_COMPRA);
    expect(texto).not.toContain("RFP");
    expect(texto).not.toMatch(/[\u2013\u2014]/);
  });
});
