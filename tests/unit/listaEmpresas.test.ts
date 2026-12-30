import { describe, expect, it } from "vitest";
import { faltasDe, listaEmTexto, tipoNaLista, type EmpresaLista } from "@/lib/listaEmpresas";

const e: EmpresaLista = {
  id: "1", nome_fantasia: "A", cidade: null, uf: null, tipo_parceria: "comercial", cliente_grupo: false, nivel: "C", select_desde: null, data_assinatura: "2026-12-01",
  etapa: "ativo", responsavel_id: "g", ultimo_contato: "2026-12-20", logo_caminho: "x", pagina: true,
};
describe("Lista da Comunidade", () => {
  it("aponta só o que falta de verdade", () => {
    expect(faltasDe(e, "2026-12-27")).toEqual([]);
    expect(faltasDe({ ...e, responsavel_id: null, logo_caminho: null, pagina: false, ultimo_contato: null }, "2026-12-27")).toEqual(["responsavel", "logo", "pagina", "contato"]);
    expect(faltasDe({ ...e, data_assinatura: null, pagina: false }, "2026-12-27")).toEqual([]);
    expect(faltasDe({ ...e, data_assinatura: null, parceiro_origem_id: "p", pagina: false }, "2026-12-27")).toEqual(["pagina"]);
    expect(faltasDe({ ...e, etapa: "sem_interesse", responsavel_id: null }, "2026-12-27")).toEqual([]);
  });
  it("cada empresa em um tipo só", () => {
    expect(tipoNaLista(e)).toBe("parceiro");
    expect(tipoNaLista({ ...e, data_assinatura: null })).toBe("conversa");
    expect(tipoNaLista({ ...e, data_assinatura: null, cliente_grupo: true })).toBe("cliente");
    expect(tipoNaLista({ ...e, tipo_parceria: "institucional" })).toBe("instituicao");
    expect(tipoNaLista({ ...e, tipo_parceria: "cliente" })).toBe("consultoria");
  });
  it("copia em colunas", () => expect(listaEmTexto([["Empresa", "Cidade"], ["A\nB", ""]])).toBe("Empresa\tCidade\nA B\t"));
});
