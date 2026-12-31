// Conteúdo editável das páginas públicas: padrão do código + o que o portal salvou, marcadores e textos sem travessão.
import { describe, expect, it } from "vitest";
import {
  BLOCOS_CLIENTE, BLOCOS_PARCEIROS, META_CLIENTE, PADRAO_CLIENTE, PADRAO_CLIENTE_PAGO, PADRAO_CRM_ERP, PADRAO_CRM_ERP_PAGO, PADRAO_PARCEIROS,
  PADRAO_PARCEIROS_PAGO, compactarConteudo, montarConteudo, perfilReuniao, preencher, reais, resolverDados, temTravessao, variaveisParceiro, variaveisVagas,
} from "@/lib/paginas";

describe("paginas", () => {
  it("conteúdo vazio usa o padrão e o salvo substitui só o que mudou", () => {
    expect(montarConteudo(PADRAO_PARCEIROS, {})).toEqual(PADRAO_PARCEIROS);
    expect(montarConteudo(PADRAO_PARCEIROS, null)).toEqual(PADRAO_PARCEIROS);
    const c = montarConteudo(PADRAO_PARCEIROS, { secoes: { topo: { titulo: "Novo", texto: "  " }, resultados: { visivel: false } }, perguntas: [{ pergunta: "P?", resposta: "R." }] });
    expect(c.secoes.topo.titulo).toBe("Novo");
    expect(c.secoes.topo.texto).toBe(PADRAO_PARCEIROS.secoes.topo.texto);
    expect(c.secoes.resultados.visivel).toBe(false);
    expect(c.perguntas).toEqual([{ pergunta: "P?", resposta: "R." }]);
  });

  it("compactar grava só a diferença e volta ao mesmo conteúdo", () => {
    expect(compactarConteudo(PADRAO_CLIENTE, PADRAO_CLIENTE)).toEqual({});
    const editado = structuredClone(PADRAO_CLIENTE);
    editado.secoes.topo.titulo = "Outro título";
    editado.secoes.evento.visivel = false;
    editado.secoes.gratis.itens = [{ titulo: "Linha única", texto: "" }];
    const salvo = compactarConteudo(PADRAO_CLIENTE, editado);
    expect(salvo).toEqual({ secoes: { topo: { titulo: "Outro título" }, evento: { visivel: false }, gratis: { itens: [{ titulo: "Linha única", texto: "" }] } } });
    expect(montarConteudo(PADRAO_CLIENTE, salvo)).toEqual(editado);
  });

  it("gera o texto do perfil da reunião a partir da configuração", () => {
    expect(perfilReuniao({ min_vendedores: 2, faturamento_min: "300k_500k" })).toBe("a partir de 2 vendedores e R$\u00a0300 mil de faturamento por mês");
    // Faixa antiga, fora da lista atual: fica só o número de vendedores
    expect(perfilReuniao({ min_vendedores: 3, faturamento_min: "250k_500k" })).toBe("a partir de 3 vendedores");
    expect(perfilReuniao({ min_vendedores: 1, faturamento_min: null })).toBe("a partir de 1 vendedor");
    expect(perfilReuniao({ min_vendedores: 5, faturamento_min: "1m_5m" })).toBe("a partir de 5 vendedores e R$ 1 milhão de faturamento por mês");
  });

  it("troca os marcadores pelos valores e mantém os desconhecidos", () => {
    const { vars } = resolverDados({ valores: { diagnostico: 2000, hub: 3000, total: 5000 }, icp: null, cases: { itens: [], quantidade: 8, media: 35 } });
    expect(preencher("Vale {valor_total}, média {media_cases} em {qtd_cases}. {outro}", vars)).toBe("Vale R$ 5.000, média +35% em 8. {outro}");
    expect(reais(2500.5)).toBe("R$ 2.500,50");
  });

  it("nenhum texto padrão tem travessão, cita parceiro pelo nome ou promete a marca do parceiro", () => {
    for (const p of [PADRAO_PARCEIROS, PADRAO_CLIENTE]) {
      expect(temTravessao(p)).toBe(false);
      const t = JSON.stringify(p);
      expect(t).not.toMatch(/sua marca|com a marca|logo da|CRM e ERP|seu software|seu sistema|time de implantação/i);
    }
  });

  it("o editor descreve todos os blocos da página do cliente", () => {
    expect(META_CLIENTE.map((m) => m.chave)).toEqual([...BLOCOS_CLIENTE]);
  });
});

// 31/12/2026: grátis só nas vagas do programa, com 6 meses de portal
describe("promessas das páginas", () => {
  const TODAS = { PADRAO_CLIENTE, PADRAO_CLIENTE_PAGO, PADRAO_PARCEIROS, PADRAO_PARCEIROS_PAGO, PADRAO_CRM_ERP, PADRAO_CRM_ERP_PAGO };
  const PAGAS = { PADRAO_CLIENTE_PAGO, PADRAO_PARCEIROS_PAGO, PADRAO_CRM_ERP_PAGO };

  it.each(Object.entries(TODAS))("%s não promete o que não dá para cumprir nem fixa o número de vagas", (_, p) => {
    const t = JSON.stringify(p);
    expect(t).not.toMatch(/para sempre|pra sempre|fica(m)? com você|90 dias|3 meses de acesso|de graça|desligamento|reavalia|autoriza(r|ção)|avisando com 30 dias/i);
    expect(t).not.toMatch(/\b50\b/);
    expect(temTravessao(p)).toBe(false);
  });

  it.each(Object.entries(PAGAS))("%s não oferece nada gratuito ao cliente", (_, p) => {
    const t = JSON.stringify({ ...p, secoes: Object.fromEntries(Object.entries(p.secoes).filter(([, b]) => b.visivel)) });
    expect(t).not.toMatch(/gratuit|\{primeiras_empresas\}/i);
    expect(t).toMatch(/passa o valor/);
  });

  it("o total de vagas entra pelos marcadores, e nenhum marcador sobra na página", () => {
    expect(variaveisVagas({ total: 37 }).primeiras_empresas).toBe("37 primeiras empresas");
    expect(variaveisVagas(null).primeiras_empresas).toBe("primeiras empresas");
    const { vars } = resolverDados(null);
    for (const p of Object.values(TODAS)) {
      expect(JSON.stringify(montarConteudo<string>(p as any, null, { ...vars, ...variaveisVagas({ total: 37 }), ...variaveisParceiro("Parceiro") }))).not.toMatch(/\{[a-z_]+\}/);
    }
  });
});

describe("página do portal (entrada única)", () => {
  it("os blocos da página de parceiros existem, têm título e nenhum texto tem travessão", () => {
    expect(Object.keys(PADRAO_PARCEIROS.secoes).sort()).toEqual([...BLOCOS_PARCEIROS].sort());
    for (const b of ["para_quem", "como_funciona", "grupo", "catalogo", "jornada", "resultados"] as const) expect(PADRAO_PARCEIROS.secoes[b].titulo).not.toBe("");
    expect(temTravessao(PADRAO_PARCEIROS)).toBe(false);
    expect(compactarConteudo(PADRAO_PARCEIROS, PADRAO_PARCEIROS)).toEqual({});
  });
});

describe("navegação da área logada", () => {
  it("quem não é parceiro vê Tarefas e Meu plano (quando tem), RFP (quando tem), Comunidade e Indicar", async () => {
    const { SECOES_PARCEIRO, ORDEM_MEMBRO, SECOES_EMPRESA_HUB } = await import("@/lib/navegacao");
    const doMembro = SECOES_PARCEIRO.filter((s) => s.abas.some((a) => a.membro || a.livre)).map((s) => s.id);
    expect(doMembro.sort()).toEqual([...ORDEM_MEMBRO].sort());
    // 16/12/2026: com plano, Tarefas e Meu plano vêm primeiro; sem plano, as duas somem e o RFP e a Comunidade abrem a lista
    expect(ORDEM_MEMBRO.slice(0, 5)).toEqual(["tarefas", "plano", "contratacoes", "rfp", "catalogo"]);
    // 16/12/2026: a empresa que veio pelo link do parceiro vê Início, Tarefas, Formação, Meu plano, Levantamento e Minha empresa;
    // 21/12/2026: Equipe (só a conta principal) entra antes de Minha empresa; 26/12/2026: Formação foi para o fim, porque o conteúdo já está nas tarefas
    expect(SECOES_EMPRESA_HUB.slice(0, 7)).toEqual(["inicio", "tarefas", "plano", "resultados", "diagnostico", "equipe", "empresa"]);
    const rotulos = SECOES_PARCEIRO.map((s) => s.rotulo);
    expect(rotulos).not.toContain("Diagnóstico");
    const indicar = SECOES_PARCEIRO.flatMap((s) => s.abas).filter((a) => a.indicar).map((a) => a.to);
    expect(indicar).toEqual(["/parceiro/indicar", "/parceiro/clientes"]);
  });

  // 27/12/2026: o cliente do parceiro também pode ser parceiro. A consultoria nunca sai do menu, e nenhuma seção ou aba se repete
  it("cliente do parceiro: Tornar-se parceiro até a prova, e as abas de parceiro depois dela", async () => {
    const { SECOES_PARCEIRO, SECOES_EMPRESA_HUB, comParceria, localizar } = await import("@/lib/navegacao");
    const { noMenu } = await import("@/lib/telas");
    const consultoria = SECOES_PARCEIRO.filter((s) => SECOES_EMPRESA_HUB.includes(s.id)).sort((a, b) => SECOES_EMPRESA_HUB.indexOf(a.id) - SECOES_EMPRESA_HUB.indexOf(b.id));
    const ids = (o: { pode: boolean; aberto: boolean }) => comParceria(consultoria, o).map((s) => s.id);
    const base = ["inicio", "tarefas", "plano", "resultados", "diagnostico", "equipe", "empresa"];
    // 31/12/2026: a consultoria inteira primeiro; o programa de parcerias vem depois, em um grupo só
    expect(ids({ pode: true, aberto: false })).toEqual([...base, "ser-parceiro", "contratacoes", "rfp", "formacao"]);
    const grupo = comParceria(consultoria, { pode: false, aberto: true }).filter((s) => s.grupo).map((s) => s.id);
    expect(grupo).toEqual(["indicar", "clientes", "comissoes", "comunidade", "contratacoes", "rfp", "minha-parceria"]);
    expect(ids({ pode: false, aberto: true })).toEqual([...base, "indicar", "clientes", "comissoes", "comunidade", "contratacoes", "rfp", "minha-parceria", "formacao"]);
    expect(ids({ pode: false, aberto: false })).toEqual([...base, "contratacoes", "rfp", "formacao"]);
    for (const o of [{ pode: true, aberto: false }, { pode: false, aberto: true }]) {
      const secoes = comParceria(consultoria, o);
      const abas = secoes.flatMap((s) => s.abas.map((a) => a.to));
      expect(new Set(abas).size).toBe(abas.length);
      expect(new Set(secoes.map((s) => s.rotulo)).size).toBe(secoes.length);
      for (const s of secoes) expect(noMenu("empresa", s.id, s.abas), s.id).toBeTruthy();
      const onde = localizar(secoes, "/parceiro/curso");
      expect(secoes[onde!.secao].id).toBe(o.aberto ? "minha-parceria" : "ser-parceiro");
    }
  });
});
