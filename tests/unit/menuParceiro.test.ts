import { describe, expect, it } from "vitest";
import { localizar, secoesDoApp } from "@/lib/navegacao";

const ids = (faltaAceite: boolean, temLink: boolean, temClientes: boolean) => secoesDoApp({ faltaAceite, temLink, temClientes }).map((s) => s.id);

// O menu do parceiro mostra só o que serve agora; Indicar é sempre a primeira tela e o Certificado some quando a prova termina (27/12/2026)
describe("menu do parceiro por momento", () => {
  it("antes do aceite, começa nos termos e não oferece indicar", () => {
    expect(ids(true, false, false)).toEqual(["termos", "curso", "comunidade", "empresa"]);
    expect(ids(true, true, false)).not.toContain("indicar");
  });
  it("sem o link, começa em indicar e mostra o certificado como passageiro", () => {
    expect(ids(false, false, false)).toEqual(["indicar", "curso", "comunidade", "rfp", "empresa"]);
    const s = secoesDoApp({ faltaAceite: false, temLink: false, temClientes: false });
    expect(s.filter((x) => x.passageira).map((x) => x.rotulo)).toEqual(["Certificado"]);
  });
  it("com o link, o certificado sai do menu e as aulas passam para Empresa", () => {
    expect(ids(false, true, false)).toEqual(["indicar", "comunidade", "rfp", "empresa"]);
    const s = secoesDoApp({ faltaAceite: false, temLink: true, temClientes: false });
    const achou = localizar(s, "/parceiro/curso");
    expect(s[achou!.secao].id).toBe("empresa");
  });
  it("clientes só aparece quando existe algum", () => {
    expect(ids(false, true, true)).toEqual(["indicar", "clientes", "comunidade", "rfp", "empresa"]);
    expect(ids(false, false, true)).toContain("clientes");
  });
});
