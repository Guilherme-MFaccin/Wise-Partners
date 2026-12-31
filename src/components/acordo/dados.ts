import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

// O acordo da consultoria, o convite da pesquisa, a escolha da Comunidade e o fim da consultoria (migração 113). Tudo por função do banco.
const texto = z.object({ versao: z.number(), titulo: z.string(), resumo: z.string(), texto: z.string(), aprovada: z.boolean().optional() });
const acordo = z.object({
  precisa: z.boolean(), administra: z.boolean(), quem_responde: z.string().nullish(), quem_indicou: z.string().nullable(), aceito_em: z.string().nullable(), aceito_por: z.string().nullable(),
  pesquisa: z.object({ aceitou: z.boolean(), em: z.string() }).nullable(), textos: z.object({ consultoria: texto, pesquisa: texto }),
});
export type AcordoDoCliente = z.infer<typeof acordo>;
const comunidade = z.object({ aparece: z.boolean(), respondido: z.boolean(), administra: z.boolean(), demonstracao: z.boolean(), publicada: z.boolean(), id: z.string() });

const media = z.object({ faturamento: z.coerce.number().nullable(), por_vendedor: z.coerce.number().nullable() }).nullable();
const consultoria = z.object({
  empresa: z.string(), ate: z.string().nullable(), dias: z.number().nullable(), encerrada: z.boolean(), perto: z.boolean(), parceira: z.boolean(),
  gerente: z.object({ nome: z.string().nullable(), telefone: z.string().nullable() }),
  resumo: z.object({
    antes: media, depois: media, variacao: z.coerce.number().nullable(), tarefas: z.object({ total: z.number(), feitas: z.number() }),
    objetivos: z.array(z.object({ titulo: z.string(), pct: z.coerce.number().nullable(), situacao: z.string().nullable() })),
  }).nullable(),
});
export type MinhaConsultoria = z.infer<typeof consultoria>;

async function chamar(nome: string, args?: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(nome as never, args as never);
  if (error) throw error;
  return data as unknown;
}

// Enquanto a conta espera o aceite de outra pessoa, confere de novo a cada minuto
export const useAcordo = (ativo = true) => useQuery({ queryKey: ["acordo-consultoria"], enabled: ativo, staleTime: 5 * 60_000,
  refetchInterval: (q) => (q.state.data?.precisa && !q.state.data.administra ? 60_000 : false), queryFn: async () => acordo.nullable().parse(await chamar("acordo_do_cliente")) });
export const useMinhaComunidade = (ativo = true) => useQuery({ queryKey: ["minha-comunidade"], enabled: ativo, staleTime: 5 * 60_000, queryFn: async () => comunidade.nullable().parse(await chamar("minha_comunidade")) });
export const useMinhaConsultoria = (ativo = true) => useQuery({ queryKey: ["minha-consultoria"], enabled: ativo, staleTime: 5 * 60_000, queryFn: async () => consultoria.nullable().parse(await chamar("minha_consultoria")) });

/** consultoria: true aceita o acordo. pesquisa: true ou false é a resposta da pessoa; sem ela, nada muda */
export function useResponderAcordo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: { consultoria?: true; pesquisa?: boolean }) => chamar("acordo_responder", { p_consultoria: p.consultoria ?? null, p_pesquisa: p.pesquisa ?? null }),
    onSuccess: (d) => { qc.setQueryData(["acordo-consultoria"], acordo.nullable().parse(d)); },
  });
}
export function useEscolherComunidade() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (aparece: boolean) => chamar("comunidade_escolher", { p_aparece: aparece }),
    onSuccess: (d) => { qc.setQueryData(["minha-comunidade"], comunidade.nullable().parse(d)); qc.invalidateQueries({ queryKey: ["catalogo"] }); },
  });
}
