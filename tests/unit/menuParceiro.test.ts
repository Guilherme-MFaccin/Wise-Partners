import { describe, expect, it } from "vitest";
import { emBlocos, localizar, secoesDoApp } from "@/lib/navegacao";

const ids = (faltaAceite: boolean, formado: boolean) => secoesDoApp({ faltaAceite, formado }).map((s) => s.id);
const comece = (faltaAceite: boolean, formado: boolean) => secoesDoApp({ faltaAceite, formado }).filter((s) => s.passageira).map((s) => s.rotulo);

// O menu do parceiro é completo e igual para todos (24/12/2026); o momento muda a ordem e o recado "Comece por aqui"
describe("menu do parceiro", () => {
  it("todos os parceiros veem as nove abas, em qualquer momento", () => {
    const todas = ["clientes", "comissoes", "comunidade", "contratacoes", "curso", "empresa", "indicar", "rfp", "termos"];
    for (const aceite of [true, false]) for (const formado of [true, false]) expect(ids(aceite, formado).sort()).toEqual(todas);
  });
  it("antes do aceite, começa nos termos, e só eles dizem comece por aqui", () => {
    expect(ids(true, false)).toEqual(["termos", "curso", "indicar", "clientes", "comissoes", "comunidade", "contratacoes", "rfp", "empresa"]);
    expect(comece(true, false)).toEqual(["Termos"]);
    expect(comece(true, true)).toEqual(["Termos"]);
  });
  it("depois do aceite e sem a prova, começa na formação, e os termos vão para o fim", () => {
    expect(ids(false, false)).toEqual(["curso", "indicar", "clientes", "comissoes", "comunidade", "contratacoes", "rfp", "empresa", "termos"]);
    expect(comece(false, false)).toEqual(["Formação"]);
  });
  it("com tudo feito, formação e termos ficam no fim, para consultar", () => {
    expect(ids(false, true)).toEqual(["indicar", "clientes", "comissoes", "comunidade", "contratacoes", "rfp", "empresa", "curso", "termos"]);
    expect(comece(false, true)).toEqual([]);
  });
  it("quem já é cliente da Wise e tem plano vê Tarefas e Meu plano; os demais não", () => {
    const comPlano = secoesDoApp({ faltaAceite: false, formado: true, temPlano: true }).map((s) => s.id);
    expect(comPlano).toEqual(["tarefas", "plano", "indicar", "clientes", "comissoes", "comunidade", "contratacoes", "rfp", "curso", "termos", "empresa"]);
    // 31/12/2026: em consultoria com a Wise, ela abre o menu e o programa de parcerias vira o grupo Wise Partners. Sem consultoria, nada de grupo
    const integral = secoesDoApp({ faltaAceite: false, formado: true, integral: true });
    expect(integral[0]).toMatchObject({ id: "consultoria" }); expect(integral[0].grupo).toBeUndefined();
    expect(emBlocos(integral).map((b) => b.grupo)).toEqual([undefined, "Wise Partners", undefined]);
    expect(secoesDoApp({ faltaAceite: false, formado: true }).some((s) => s.grupo)).toBe(false);
    // 01/2027: Resultados só para a conta principal; Objetivos e Cronograma são abas de Meu plano
    const lider = secoesDoApp({ faltaAceite: false, formado: true, temPlano: true, lidera: true });
    expect(lider.map((s) => s.id)).toContain("resultados");
    expect(lider.find((s) => s.id === "plano")!.abas.map((a) => a.rotulo)).toEqual(["O plano", "Objetivos", "Cronograma"]);
    expect(localizar(lider, "/parceiro/resultados/relatorio")!.aba.rotulo).toBe("Relatório do projeto");
  });
  it("quem compra e quem vende têm telas separadas, e Pedidos saiu da Comunidade", () => {
    const s = secoesDoApp({ faltaAceite: false, formado: true });
    expect(s[localizar(s, "/parceiro/contratacoes/abc")!.secao].id).toBe("contratacoes");
    expect(s[localizar(s, "/parceiro/rfp/abc")!.secao].id).toBe("rfp");
    expect(s.find((x) => x.id === "comunidade")!.abas.map((a) => a.to)).toEqual(["/parceiro/catalogo"]);
    expect(s[localizar(s, "/parceiro/pedidos")!.secao].id).toBe("empresa");
    expect(JSON.stringify(s.map((x) => [x.rotulo, x.descricao, x.abas.map((a) => a.rotulo)]))).not.toContain("Método Wise");
  });
  it("o endereço dos termos acende a aba Termos, não a Empresa", () => {
    const s = secoesDoApp({ faltaAceite: false, formado: true });
    expect(s[localizar(s, "/parceiro/contrato")!.secao].id).toBe("termos");
    expect(s[localizar(s, "/parceiro/parceria")!.secao].id).toBe("empresa");
  });
});
