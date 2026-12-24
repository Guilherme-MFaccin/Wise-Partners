import { describe, expect, it } from "vitest";
import { localizar, secoesDoApp } from "@/lib/navegacao";

const ids = (faltaAceite: boolean, formado: boolean) => secoesDoApp({ faltaAceite, formado }).map((s) => s.id);
const comece = (faltaAceite: boolean, formado: boolean) => secoesDoApp({ faltaAceite, formado }).filter((s) => s.passageira).map((s) => s.rotulo);

// O menu do parceiro é completo e igual para todos (24/12/2026); o momento muda a ordem e o recado "Comece por aqui"
describe("menu do parceiro", () => {
  it("todos os parceiros veem as sete abas, em qualquer momento", () => {
    const todas = ["clientes", "comunidade", "curso", "empresa", "indicar", "rfp", "termos"];
    for (const aceite of [true, false]) for (const formado of [true, false]) expect(ids(aceite, formado).sort()).toEqual(todas);
  });
  it("antes do aceite, começa nos termos, e só eles dizem comece por aqui", () => {
    expect(ids(true, false)).toEqual(["termos", "curso", "indicar", "clientes", "comunidade", "rfp", "empresa"]);
    expect(comece(true, false)).toEqual(["Termos"]);
    expect(comece(true, true)).toEqual(["Termos"]);
  });
  it("depois do aceite e sem a prova, começa na formação, e os termos vão para o fim", () => {
    expect(ids(false, false)).toEqual(["curso", "indicar", "clientes", "comunidade", "rfp", "empresa", "termos"]);
    expect(comece(false, false)).toEqual(["Formação"]);
  });
  it("com tudo feito, formação e termos ficam no fim, para consultar", () => {
    expect(ids(false, true)).toEqual(["indicar", "clientes", "comunidade", "rfp", "empresa", "curso", "termos"]);
    expect(comece(false, true)).toEqual([]);
  });
  it("o endereço dos termos acende a aba Termos, não a Empresa", () => {
    const s = secoesDoApp({ faltaAceite: false, formado: true });
    expect(s[localizar(s, "/parceiro/contrato")!.secao].id).toBe("termos");
    expect(s[localizar(s, "/parceiro/parceria")!.secao].id).toBe("empresa");
  });
});
