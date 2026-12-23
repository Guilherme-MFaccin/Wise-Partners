import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// Termos de serviço (07/12/2026, migração 63): substituem o contrato. O parceiro lê e toca em "Aceito os termos de serviço".

export const FRASE_TERMOS = "Aceito os termos de serviço";

export type Termos = { versao: number; titulo: string; texto: string; hash: string; vigente_desde: string };
export type AceiteTermos = {
  id: string; nome: string; email: string; versao: number; hash: string; aceito_em: string; ip: string | null; frase: string;
  texto: string; titulo: string;
};
export type TermosDoParceiro = {
  empresa: string;
  tipo: "comercial" | "institucional";
  termos: Termos | null;
  precisa: boolean;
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
    mutationFn: async (versao: number) => {
      const { data, error } = await supabase.rpc("termos_aceitar" as any, { p_versao: versao, p_frase: FRASE_TERMOS });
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
};
