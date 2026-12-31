import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { moeda, numeroBr } from "@/lib/formato";
import { cnpjValido, somenteDigitos } from "@/lib/landing";

// Termos de serviço (07/12/2026, migração 63): substituem o contrato. O parceiro lê e toca em "Aceito os termos de serviço".

export const FRASE_TERMOS = "Aceito os termos de serviço";

// Quanto a Wise ganha quando apresenta um cliente à empresa (27/12/2026, migração 95). A empresa escolhe uma ou mais formas.
export type TipoGanho = "mensalidade" | "primeira" | "projeto" | "fixo" | "outro";
export type Ganho = { tipo: TipoGanho; pct?: number; parcelas?: number | null; valor?: number; texto?: string };
export type DadosTermo = {
  pais: "BR" | "outro"; razao_social: string | null; documento: string | null; endereco: string | null; cidade: string | null; uf: string | null;
  nome: string | null; cargo: string | null; ganho: Ganho[];
};

export function fraseGanho(g: Ganho): string {
  const pct = `${numeroBr(g.pct ?? 0)}%`;
  if (g.tipo === "mensalidade") return `${pct} de cada mensalidade, ${!g.parcelas ? "enquanto o cliente pagar" : g.parcelas === 1 ? "por 1 parcela" : `por ${g.parcelas} parcelas`}`;
  if (g.tipo === "primeira") return `${pct} da primeira mensalidade, uma vez`;
  if (g.tipo === "projeto") return `${pct} do valor do projeto ou da venda única`;
  if (g.tipo === "fixo") return `${moeda(g.valor)} por cliente fechado`;
  return g.texto ?? "";
}

export type CampoTermo = "razao_social" | "documento" | "endereco" | "cidade" | "uf" | "nome" | "cargo" | "poderes" | "ganho" | `ganho-${TipoGanho}`;

/** O que falta para aceitar. O banco confere de novo (_conferir_dados_termo). */
export function errosDoTermo(d: DadosTermo, comercial: boolean, poderes: boolean): Partial<Record<CampoTermo, string>> {
  const e: Partial<Record<CampoTermo, string>> = {};
  const br = d.pais === "BR";
  const vazio = (v: string | null) => !v?.trim();
  if (vazio(d.razao_social)) e.razao_social = "Escreva o nome que está no registro da empresa.";
  if (br ? !cnpjValido(somenteDigitos(d.documento ?? "")) : vazio(d.documento)) e.documento = br ? "Confira o CNPJ." : "Escreva o registro da empresa no país dela.";
  if (vazio(d.endereco)) e.endereco = "Escreva a rua, o número e o bairro.";
  if (vazio(d.cidade)) e.cidade = "Escreva a cidade.";
  if (vazio(d.uf)) e.uf = br ? "Escolha o estado." : "Escreva o país.";
  if (!/\S+\s+\S+/.test(d.nome ?? "")) e.nome = "Escreva o nome completo.";
  if (vazio(d.cargo)) e.cargo = "Escreva o cargo.";
  if (!poderes) e.poderes = "Marque para continuar.";
  if (comercial) {
    if (!d.ganho.length) e.ganho = "Escolha pelo menos uma forma.";
    for (const g of d.ganho) {
      if (["mensalidade", "primeira", "projeto"].includes(g.tipo) && !(g.pct! > 0 && g.pct! <= 100)) e[`ganho-${g.tipo}`] = "Informe um percentual entre 0 e 100.";
      else if (g.tipo === "mensalidade" && g.parcelas !== null && !(g.parcelas! >= 1 && g.parcelas! <= 120)) e["ganho-mensalidade"] = "Informe de 1 a 120 parcelas.";
      else if (g.tipo === "fixo" && !(g.valor! > 0)) e["ganho-fixo"] = "Informe o valor.";
      else if (g.tipo === "outro" && (g.texto?.trim().length ?? 0) < 10) e["ganho-outro"] = "Descreva em uma frase.";
    }
  }
  return e;
}

export type Termos = { versao: number; titulo: string; texto: string; hash: string; vigente_desde: string };
export type AceiteTermos = {
  id: string; nome: string; email: string; versao: number; hash: string; aceito_em: string; ip: string | null; frase: string;
  texto: string; titulo: string; dados?: Partial<DadosTermo> | null;
};
export type TermosDoParceiro = {
  empresa: string;
  tipo: "comercial" | "institucional";
  termos: Termos | null;
  precisa: boolean;
  dados: DadosTermo;
  nova_versao: boolean;
  data_assinatura: string | null;
  aceite: AceiteTermos | null;
  contrato_antigo: { aceito_em: string; caminho_pdf: string; nome: string } | null;
};

export const CHAVE_TERMOS = ["termos-parceiro"];

export function useTermosParceiro(ativo = true) {
  return useQuery({
    queryKey: CHAVE_TERMOS,
    enabled: ativo,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("termos_do_parceiro" as any);
      if (error) throw error;
      return data as unknown as TermosDoParceiro;
    },
  });
}

// Os termos em vigor, sem login (página pública e Gestão)
export function useTermosVigentes() {
  return useQuery({
    queryKey: ["termos-vigentes"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("termos_vigentes" as any);
      if (error) throw error;
      if (!data) throw new Error("Os termos de serviço ainda não foram publicados.");
      return data as unknown as Termos;
    },
  });
}

export function useAceitarTermos() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ versao, dados }: { versao: number; dados: DadosTermo }) => {
      const { data, error } = await supabase.rpc("termos_aceitar" as any, { p_versao: versao, p_frase: FRASE_TERMOS, p_dados: { ...dados, poderes: true } });
      if (error) throw error;
      return data as unknown as string;
    },
    // O aceite muda a parceria inteira (data de início, nível, etapa): recarrega tudo
    onSuccess: () => qc.invalidateQueries(),
  });
}

// Resumo de cada versão, para ler antes do texto completo (25/12/2026). Uma versão sem resumo mostra direto o texto inteiro, para o
// resumo nunca descrever termos que já mudaram. `soComercial`: não vale para entidades, que entram sem níveis e sem comissão.
export const RESUMO_TERMOS: Record<number, { titulo: string; texto: string; soComercial?: boolean }[]> = {
  3: [
    { titulo: "Não custa nada", texto: "Sem mensalidade, sem taxa, sem exclusividade e sem meta de indicação." },
    { titulo: "Você indica, a Wise vende", texto: "A Wise fala com o cliente em até 2 dias úteis e cuida da venda e da entrega. Você acompanha tudo aqui." },
    { titulo: "Quanto você ganha", texto: "Wise Makers: 6% do projeto de 1 ou 2 meses e 40% da primeira mensalidade do contrato contínuo. Tríade: 40% da primeira parcela. Swallow: 6% do projeto. Uma vez por cliente novo, depois que o pagamento dele compensar e com a sua nota fiscal.", soComercial: true },
    { titulo: "O cliente fica protegido como seu", texto: "Por 180 dias desde a última conversa registrada, vale quem indicou primeiro." },
    { titulo: "A Wise também indica você", texto: "Nesse caso a venda é sua. Você conta aqui como ela está em até 5 dias úteis." },
    { titulo: "O seu link", texto: "É liberado depois do curso Como vender a Wise Makers e da prova final, com 70% de acertos.", soComercial: true },
    { titulo: "Sair é simples", texto: "Aviso de 30 dias, sem multa. As comissões já geradas continuam sendo pagas." },
  ],
  4: [
    { titulo: "Não custa nada", texto: "Sem mensalidade, sem taxa, sem exclusividade e sem meta." },
    { titulo: "Você indica, a Wise vende e entrega", texto: "A Wise fala com o cliente em até 2 dias úteis. Você acompanha tudo aqui." },
    { titulo: "Quanto você ganha", texto: "Wise Makers: 6% do projeto de 1 ou 2 meses e 40% da primeira mensalidade do contrato contínuo. Tríade: 40% da primeira parcela. Swallow: 6% do projeto. Uma vez por cliente novo, depois que ele paga e com a sua nota fiscal.", soComercial: true },
    { titulo: "O cliente fica protegido como seu", texto: "Por 180 dias desde a última conversa registrada, vale quem indicou primeiro." },
    { titulo: "A Wise também indica você", texto: "Do nível Premium em diante. A venda é sua, e você paga à Wise o que preencher aqui embaixo.", soComercial: true },
    { titulo: "Sair é simples", texto: "Aviso de 30 dias, sem multa. As comissões já geradas continuam sendo pagas." },
  ],
  5: [
    { titulo: "Não custa nada", texto: "Sem mensalidade, sem taxa, sem exclusividade e sem meta. Você pode indicar até a sua própria empresa." },
    { titulo: "Você indica, a Wise vende e entrega", texto: "A Wise fala com o cliente em até 2 dias úteis. Você acompanha tudo aqui, do diagnóstico aos resultados." },
    { titulo: "O que o seu cliente recebe", texto: "Diagnóstico, plano de ação e 6 meses de portal, sem custo enquanto houver vaga. São 50 vagas de consultoria no programa inteiro. Depois delas, o diagnóstico é pago.", soComercial: true },
    { titulo: "Quanto você ganha", texto: "Wise Makers: 6% do diagnóstico pago e do projeto de 1 ou 2 meses, e 40% da primeira mensalidade do contrato contínuo. Tríade: 40% da primeira parcela. Swallow: 6% do projeto. Uma vez por cliente novo, depois que ele paga e com a sua nota fiscal.", soComercial: true },
    { titulo: "O cliente fica protegido como seu", texto: "Por 180 dias desde a última conversa registrada, vale quem indicou primeiro." },
    { titulo: "A Wise também indica você", texto: "Do nível Premium em diante, inclusive nas concorrências (RFP). A venda é sua, e você paga à Wise o que preencher aqui embaixo.", soComercial: true },
    { titulo: "A conta fica aberta", texto: "A Wise não encerra a parceria por falta de indicação. Se quiser sair, avise por escrito, sem multa. As comissões já geradas continuam sendo pagas." },
  ],
};

// Os níveis em uma olhada, com o que fazer para chegar em cada um. São os mesmos do texto completo (item 2 da versão 4).
export const NIVEIS_TERMOS: Record<number, { nome: string; faz: string; ganha: string }[]> = {
  4: [
    { nome: "Aspirante", faz: "Aceite estes termos", ganha: "Passa contatos de clientes e entra na Comunidade" },
    { nome: "Select", faz: "Passe na prova, com 70% de acertos", ganha: "Recebe o seu link e a sua página para mandar aos clientes" },
    { nome: "Premium", faz: "Um cliente seu faz a primeira reunião com a Wise", ganha: "A Wise passa a indicar você aos clientes dela" },
    { nome: "Elite", faz: "5 clientes seus fecham com a Wise, e você tem 50 empresas no perfil", ganha: "Recebe o programa Base Ativa" },
  ],
  5: [
    { nome: "Aspirante", faz: "Aceite estes termos", ganha: "Passa contatos de clientes e entra na Comunidade" },
    { nome: "Select", faz: "Passe na prova, com 70% de acertos", ganha: "Recebe o seu link e a sua página para mandar aos clientes" },
    { nome: "Premium", faz: "Um cliente seu faz o diagnóstico com a Wise", ganha: "A Wise passa a indicar você aos clientes dela, e você entra nas concorrências (RFP)" },
    { nome: "Elite", faz: "5 clientes seus contratam a consultoria acompanhada, e você tem 50 empresas no perfil", ganha: "Recebe o programa Base Ativa" },
  ],
};
