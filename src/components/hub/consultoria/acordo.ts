import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { ok, toastErro } from "@/lib/erros";

// O acordo e o convite da pesquisa na reunião de diagnóstico (migração 113). A resposta pode já ter vindo da página do link ou do portal.
const nulo = z.string().nullable();
const Resposta = z.object({ aceitou: z.boolean().nullable(), meio: z.enum(["pagina", "portal", "reuniao"]).nullable(), fase: nulo, nome: nulo, em: nulo, por: nulo });
const Texto = z.object({ versao: z.number(), titulo: z.string(), resumo: z.string(), texto: z.string(), aprovada: z.boolean().optional(), parecer: nulo.optional() });
export const EsquemaAcordo = z.object({ consultoria: Resposta, pesquisa: Resposta, textos: z.object({ consultoria: Texto, pesquisa: Texto }), concluido_em: nulo });
export type AcordoDoLead = z.infer<typeof EsquemaAcordo>;
export type RespostaAcordo = z.infer<typeof Resposta>;
export type TipoAcordo = "consultoria" | "pesquisa";

const chave = (id: string) => ["consultoria", "acordo", id];
export function useAcordoDoLead(id: string) {
  return useQuery({ queryKey: chave(id), queryFn: async () => EsquemaAcordo.parse(ok(await supabase.rpc("acordo_do_lead" as any, { p_indicacao: id } as any))) });
}

export function useAcordoNaReuniao(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { tipo: TipoAcordo; aceitou: boolean; nome: string }) =>
      EsquemaAcordo.parse(ok(await supabase.rpc("acordo_na_reuniao" as any, { p_indicacao: id, p_tipo: v.tipo, p_aceitou: v.aceitou, p_nome: v.nome } as any))),
    onSuccess: (d) => { qc.setQueryData(chave(id), d); qc.invalidateQueries({ queryKey: ["vagas-painel"] }); },
    onError: toastErro,
  });
}

export function useConcluirDiagnostico(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => { ok(await supabase.rpc("diagnostico_concluir" as any, { p_indicacao: id } as any)); },
    onSuccess: () => { for (const k of ["consultoria", "vagas-painel", "vagas-publico", "oportunidade", "oportunidades"]) qc.invalidateQueries({ queryKey: [k] }); },
    onError: toastErro,
  });
}
