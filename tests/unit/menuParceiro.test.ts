import { describe, expect, it } from "vitest";
import { localizar, secoesDoApp } from "@/lib/navegacao";

const ids = (faltaAceite: boolean, formado: boolean, temClientes: boolean) => secoesDoApp({ faltaAceite, formado, temClientes }).map((s) => s.id);

// O menu do parceiro mostra só o que serve agora; Formação vem primeiro até a prova e vira o último item depois (28/12/2026)
describe("menu do parceiro por momento", () => {
  it("antes do aceite, começa nos termos e não oferece indicar", () => {
    expect(ids(true, false, false)).toEqual(["termos", "curso", "comunidade", "empresa"]);
    expect(ids(true, true, false)).not.toContain("indicar");
  });
  it("sem o certificado, começa na formação, com o recado de por onde começar", () => {
    expect(ids(false, false, false)).toEqual(["curso", "indicar", "comunidade", "rfp", "empresa"]);
    const s = secoesDoApp({ faltaAceite: false, formado: false, temClientes: false });
    expect(s.filter((x) => x.passageira).map((x) => x.rotulo)).toEqual(["Formação"]);
  });
  it("com o certificado, a formação continua no menu, como último item", () => {
    expect(ids(false, true, false)).toEqual(["indicar", "comunidade", "rfp", "empresa", "curso"]);
    const s = secoesDoApp({ faltaAceite: false, formado: true, temClientes: false });
    const achou = localizar(s, "/parceiro/curso");
    expect(s[achou!.secao].id).toBe("curso");
    expect(s.some((x) => x.passageira)).toBe(false);
  });
  it("clientes só aparece quando existe algum", () => {
    expect(ids(false, true, true)).toEqual(["indicar", "clientes", "comunidade", "rfp", "empresa", "curso"]);
    expect(ids(false, false, true)).toContain("clientes");
  });
});
