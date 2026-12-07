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
