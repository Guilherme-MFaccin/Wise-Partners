import { describe, expect, it } from "vitest";
import { secoesDoApp } from "@/lib/navegacao";

const ids = (faltaAceite: boolean, temLink: boolean, temClientes: boolean) => secoesDoApp({ faltaAceite, temLink, temClientes }).map((s) => s.id);

// O menu do parceiro mostra só o que serve agora (26/12/2026)
describe("menu do parceiro por momento", () => {
  it("antes do aceite, começa nos termos e não oferece indicar", () => {
    expect(ids(true, false, false)).toEqual(["termos", "curso", "empresa"]);
    expect(ids(true, true, false)).not.toContain("indicar");
  });
  it("sem o link, começa no curso", () => expect(ids(false, false, false)).toEqual(["curso", "indicar", "empresa"]));
  it("com o link, começa em indicar", () => expect(ids(false, true, false)).toEqual(["indicar", "curso", "empresa"]));
  it("clientes só aparece quando existe algum", () => {
    expect(ids(false, true, true)).toEqual(["indicar", "clientes", "curso", "empresa"]);
    expect(ids(false, false, true)).toContain("clientes");
  });
});
