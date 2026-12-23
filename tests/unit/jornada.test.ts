// Jornada do cliente em palavras de parceiro (25/12/2026): frase da lista, linha do tempo e mensagem pronta.
import { describe, expect, it } from "vitest";
import { fraseDoCliente, linhaDoCliente, mensagemPronta } from "@/components/app-parceiro/jornada";
import { linkDoContato } from "@/lib/whatsapp";
import type { Cliente } from "@/components/app-parceiro/dados";
import { diaCurto, nomeCurto } from "@/lib/formato";

const HOJE = "2026-12-25";
const c = (x: Partial<Cliente> = {}): Cliente => ({
  id: "1", tipo: "indicacao", cliente: "Metal Forte", destino: "Wise Makers", destino_codigo: "wise", sentido: "parceiro_para_grupo", pelo_link: false, visivel: true,
  etapa: "nova", cadastro_situacao: null, situacao: "andamento", indicado_em: "2026-12-01", contato_em: null, reuniao_em: null, diagnostico_em: null, proposta_em: null,
  fechado_em: null, etapa_desde: null, ultima_em: null, protecao_ate: null, retomar_em: null, comissao_valor: null, comissao_estado: null, comissao_pct: null,
  comissao_base: null, estimativa: false, aguarda_wise: false, precisa: false, ...x,
});
const ETAPAS = ["nova", "em_contato", "reuniao", "dados", "plano", "proposta", "negociacao", "nutricao", "fechada", "perdida"];

describe("linha do tempo do cliente", () => {
  it("tem no máximo um passo atual em qualquer etapa e nunca usa travessão", () => {
    for (const sentido of ["parceiro_para_grupo", "grupo_para_parceiro"] as const) for (const etapa of ETAPAS) {
      const x = c({ etapa, sentido, situacao: etapa === "fechada" ? "fechado" : etapa === "perdida" ? "encerrado" : "andamento" });
      const l = linhaDoCliente(x, HOJE);
      expect(l.filter((p) => p.estado === "atual").length, etapa).toBe(["fechada", "perdida"].includes(etapa) ? 0 : 1);
      expect(JSON.stringify([l, fraseDoCliente(x, HOJE), mensagemPronta(x, HOJE)])).not.toMatch(/[\u2013\u2014]|undefined|null null/);
      expect(l[0].estado).toBe("feito");
    }
  });
  it("reunião marcada fica como passo atual; reunião que já passou conta como feita", () => {
    const de = (reuniao_em: string) => linhaDoCliente(c({ etapa: "reuniao", reuniao_em }), HOJE).find((p) => p.chave === "reuniao")!.estado;
    expect(de("2026-12-28")).toBe("atual");
    expect(de("2026-12-20")).toBe("feito");
    expect(fraseDoCliente(c({ etapa: "reuniao", reuniao_em: "2026-12-28" }), HOJE)).toBe("Reunião 28 dez");
  });
  it("cliente que a Wise apresentou não mostra o diagnóstico da Wise", () => {
    expect(linhaDoCliente(c({ sentido: "grupo_para_parceiro", etapa: "proposta" }), HOJE).map((p) => p.chave)).not.toContain("diagnostico");
  });
  it("cliente recém-indicado espera o primeiro contato, mesmo que o funil da Wise já diga em contato", () => {
    const novo = c({ etapa: "em_contato", indicado_em: HOJE });
    expect(fraseDoCliente(novo, HOJE)).toBe("Esperando o primeiro contato");
    expect(linhaDoCliente(novo, HOJE).find((p) => p.estado === "atual")).toMatchObject({ chave: "contato", detalhe: "A Wise Makers fala com o cliente em até 2 dias úteis." });
    // Passado o prazo, a tela não repete a promessa
    expect(linhaDoCliente(c({ etapa: "em_contato" }), HOJE)[1].detalhe).toContain("Ainda não há contato registrado");
    expect(linhaDoCliente(c({ etapa: "em_contato", contato_em: "2026-12-03" }), HOJE)[1].estado).toBe("feito");
  });
  it("uma data lançada fora de ordem não aparece", () => {
    const l = linhaDoCliente(c({ etapa: "proposta", contato_em: "2026-12-20", reuniao_em: "2026-12-05" }), HOJE);
    expect(l.find((p) => p.chave === "contato")!.quando).toBeUndefined();
    expect(l.find((p) => p.chave === "reuniao")!.quando).toBe("5 dez");
  });
  it("perda guarda até onde o cliente chegou e termina ali", () => {
    const l = linhaDoCliente(c({ etapa: "perdida", contato_em: "2026-12-02", reuniao_em: "2026-12-05" }), HOJE);
    expect(l.map((p) => [p.chave, p.estado])).toEqual([["entrada", "feito"], ["contato", "feito"], ["reuniao", "feito"], ["fim", "encerrado"]]);
  });
});

describe("mensagem pronta e contato", () => {
  it("não oferece mensagem quando o cliente não autorizou, quando fechou ou quando a venda é do parceiro", () => {
    expect(mensagemPronta(c({ visivel: false }))).toBeNull();
    expect(mensagemPronta(c({ situacao: "fechado", etapa: "fechada" }))).toBeNull();
    expect(mensagemPronta(c({ sentido: "grupo_para_parceiro" }))).toBeNull();
    expect(mensagemPronta(c())).toContain("Wise Makers");
  });
  it("abre o WhatsApp com o país; sem telefone, usa o e-mail; sem nada, não mostra o botão", () => {
    expect(linkDoContato({ nome: "Mariana", telefone: "(44) 99999-0000", email: null, foto: null }, "Oi")).toContain("wa.me/5544999990000");
    expect(linkDoContato({ nome: "Mariana", telefone: null, email: "m@x.com", foto: null }, "Oi")).toContain("mailto:m@x.com");
    expect(linkDoContato(null, "Oi")).toBeFalsy();
  });
});

describe("nomes e datas curtas", () => {
  it("tira só o tipo de sociedade do fim", () => {
    expect(["Metal Forte Ltda.", "Metal Forte LTDA ME", "Gráfica Sul S/A", "Alfa S.A.", "Casa Real EIRELI - EPP"].map(nomeCurto)).toEqual(["Metal Forte", "Metal Forte", "Gráfica Sul", "Alfa", "Casa Real"]);
    expect(["Lasa", "Mesa", "Ltda", "Padaria da Nome", "Pousa"].map(nomeCurto)).toEqual(["Lasa", "Mesa", "Ltda", "Padaria da Nome", "Pousa"]);
  });
  it("hoje, ontem, no ano e em outro ano", () => {
    expect(["2026-12-25", "2026-12-24", "2026-12-12", "2025-12-12"].map((d) => diaCurto(d, HOJE))).toEqual(["hoje", "ontem", "12 dez", "12 dez 2025"]);
  });
});
