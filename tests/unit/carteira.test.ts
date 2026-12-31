import { describe, expect, it, vi } from "vitest";
import { cobranca, deCampo, diaDaSemana, lerPlano, lerReuniao, linhas, paraCampo, pautaSugerida, quandoCurto, resumoParaMandar, textoDaReuniao, textoDoPlano, valorEscrito } from "@/lib/carteira";
import type { IndiceMetodo, Projeto, Reuniao, Tarefa } from "@/components/carteira/dados";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

const M = { pilares: [{ n: 1, nome: "Pilar um" }, { n: 2, nome: "Pilar dois" }], passos: [{ n: 1, titulo: "Passo um", objetivo: "Saber" }, { n: 2, titulo: "Passo dois", objetivo: "Medir" }], aulas: [] } as unknown as IndiceMetodo;
const R = { id: "r1", tipo: "sessao", titulo: null, quando: "2027-01-07T12:00:00Z", minutos: 180, situacao: "marcada", pauta: ["Ver a meta"], decisoes: ["Vender por telefone"], resumo: "Vimos a meta." } as unknown as Reuniao;
const t = (x: Partial<Tarefa>) => ({ id: "t", quem: "cliente", status: "a_fazer", momento: "antes", titulo: "Mandar a planilha", responsavel: null, prazo: null, para_o_cliente: null, aulas: [], reuniao_id: null, ...x }) as Tarefa;
const P = { empresa: "Empresa de teste", tipo: "consultoria", cadencia: "quinzenal", pessoas: [{ nome: "Ana Souza", cargo: "Sócia" }], contexto: "Segredo da venda", numeros: [], reunioes: [R], registros: [], diagnosticos: [], tarefas_lista: [] } as unknown as Projeto;

describe("Consultoria integral: datas", () => {
  it("o dia da semana sai da data, na hora de Brasília", () => {
    expect(diaDaSemana(R.quando)).toBe("quinta-feira");
    expect(quandoCurto(R.quando)).toBe("qui, 7 jan, 9h");
    expect(paraCampo("2027-01-08T01:30:00Z")).toBe("2027-01-07T22:30");
    expect(deCampo(paraCampo(R.quando))).toBe("2027-01-07T12:00:00.000Z");
  });
  it("valores e listas", () => {
    expect(valorEscrito(590000, "R$")).toMatch(/590\.000$/);
    expect(valorEscrito(12.5, "%")).toBe("12,5%");
    expect(valorEscrito(null, "R$")).toBe("sem medida");
    expect(linhas("- um\n\n2. dois\n3 vendedores")).toEqual(["um", "dois", "3 vendedores"]);
  });
});
describe("Consultoria integral: o que vai e volta do Claude", () => {
  it("o texto do plano leva o contexto e o método, e o do CRM não pede nota", () => {
    const x = textoDoPlano(P, M);
    for (const y of ["Empresa de teste", "Segredo da venda", "2. Passo dois: Medir", "Ana Souza"]) expect(x).toContain(y);
    expect(x).not.toMatch(/[\u2013\u2014]/);
    expect(textoDoPlano({ ...P, tipo: "crm" }, M)).toContain('"diagnostico": null');
    expect(textoDaReuniao(P, R, [t({ id: "abc", reuniao_id: "r1", momento: "reuniao", titulo: "Definir a meta" })], "Fala")).toContain("[abc] Definir a meta");
  });
  it("lê a resposta com cerca, aspas curvas e vírgula sobrando, e avisa o que está estranho", () => {
    const l = lerPlano('Claro!\n```json\n{“diagnostico”: {"pilares": {"1": {"nota": 2}, "2": {"nota": 7}}, "faltam": ["DRE"]}, "passos": [{"n": 2, "situacao": "agora"}, {"n": 99}, {"titulo": "Só deles"},],}\n```', M);
    if (l.ok === false) throw new Error(l.erro);
    expect(l.valor.passos.map((s) => s.titulo)).toEqual(["Passo dois", "Só deles"]);
    expect(l.valor.pilares).toBe(1);
    expect(l.valor.faltam).toEqual(["DRE"]);
    expect(l.valor.avisos).toHaveLength(2);
    for (const ruim of ["", "sem nada", '{"passos": [', "{}"]) expect(lerPlano(ruim, M).ok).toBe(false);
  });
  it("lê a reunião e descarta prazo inventado", () => {
    const l = lerReuniao('{"resumo": "Ok", "ficaram": ["[abc]"], "tarefas": [{"titulo": "Ligar", "quem": "alguém", "prazo": "semana que vem", "responsavel": "null"}, {"titulo": ""}], "conferir": ["O nome"]}');
    if (l.ok === false) throw new Error(l.erro);
    expect(l.valor.ficaram).toEqual(["abc"]);
    expect(l.valor.tarefas).toEqual([{ titulo: "Ligar", quem: "consultor", responsavel: "", prazo: "", para_o_cliente: "" }]);
    expect(lerReuniao('{"conferir": []}').ok).toBe(false);
  });
});
describe("Consultoria integral: o que o cliente recebe", () => {
  it("o resumo leva só o combinado: a tarefa interna do consultor fica de fora", () => {
    const x = resumoParaMandar("Empresa de teste", "Ana Souza", R, [t({ prazo: "2027-01-12", responsavel: "Ana" }), t({ quem: "consultor", titulo: "Rever a margem do dono" }), t({ quem: "consultor", titulo: "Mandar o modelo", para_o_cliente: "O modelo" })], "2027-01-21T12:00:00Z", true);
    expect(x).toMatch(/^Olá, Ana!/);
    expect(x).toContain("Mandar a planilha (Ana), até 12/01");
    expect(x).toContain("Mandar o modelo");
    expect(x).not.toContain("margem do dono");
    expect(x).toContain("quinta-feira, 21 de janeiro, às 9h");
    expect(cobranca("Ana Souza", [t({})], null)).toMatch(/^Olá, Ana!/);
  });
  it("a pauta começa pelo que ficou combinado", () => {
    expect(pautaSugerida([t({ prazo: "2027-01-05" }), t({ quem: "juntos", momento: "reuniao", reuniao_id: "r1", titulo: "Definir a meta" })], "r1", "2027-01-07"))
      .toEqual(["Conferir o combinado: Mandar a planilha", "Definir a meta", "Combinar as tarefas até a próxima reunião"]);
  });
});
