import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { toastErro } from "@/lib/erros";

// Base de parceiros (migração 113): recência, frequência e valor de cada parceiro. O segmento, a regra e o que fazer vêm prontos do banco
// (tabela segmentos_base): a tela só mostra.
const segmento = z.object({
  codigo: z.string(), ordem: z.number(), nome: z.string(), regra: z.string(), plano: z.string(), mensagem: z.string(), cadencia_dias: z.number().nullable(), total: z.number(),
});
export type Segmento = z.infer<typeof segmento>;
const linha = z.object({
  id: z.string(), nome: z.string(), logo: z.string().nullable(), nivel: z.string().nullable(), etapa: z.string().nullable(), segmento: z.string(), dias: z.number().nullable(), ultimo: z.string().nullable(),
  indicacoes: z.number(), valor: z.coerce.number(), termos: z.boolean(), pagina: z.enum(["fora", "sem_pagina", "falta_aceite", "aceita"]), tarefa_prazo: z.string().nullable(), passos: z.string().nullable(),
});
export type LinhaBase = z.infer<typeof linha>;
const base = z.object({ total: z.number(), sem_data: z.number(), falta_termos: z.number(), falta_pagina: z.number(), segmentos: z.array(segmento), parceiros: z.array(linha) });

export const useBaseParceiros = () => useQuery({
  queryKey: ["base-parceiros"],
  queryFn: async () => {
    const { data, error } = await supabase.rpc("base_parceiros" as never);
    if (error) throw error;
    return base.parse(data);
  },
});

/** Marca uma conversa por parceiro, na ordem dos segmentos, com um limite por dia. Vira tarefa com data */
export function useMarcarConversas() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { inicio: string; porDia: number; segmento: string | null }) => {
      const { data, error } = await supabase.rpc("base_planejar" as never, { p_inicio: p.inicio, p_por_dia: p.porDia, p_segmentos: p.segmento ? [p.segmento] : null } as never);
      if (error) throw error;
      return z.number().parse(data);
    },
    onSuccess: (n) => {
      toast.success(n === 1 ? "1 conversa marcada. Ela está em Tarefas." : `${n} conversas marcadas. Elas estão em Tarefas.`);
      qc.invalidateQueries({ queryKey: ["base-parceiros"] });
      qc.invalidateQueries({ queryKey: ["tarefas"] });
    },
    onError: toastErro,
  });
}

export const diasSemConversa = (d: number | null) => d === null ? "Sem conversa registrada" : d <= 0 ? "Conversa hoje" : d === 1 ? "Conversa ontem" : `Conversa há ${d} dias`;
