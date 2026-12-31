import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { ok } from "@/lib/erros";

// Os textos do acordo da consultoria e do convite da pesquisa, para as páginas sem login (acordo_textos, migração 113)
const texto = z.object({ versao: z.number(), titulo: z.string(), resumo: z.string(), texto: z.string(), aprovada: z.boolean().optional() });
export const EsquemaAcordoTextos = z.object({ consultoria: texto, pesquisa: texto });

export function useAcordoTextos(ativo = true) {
  return useQuery({
    queryKey: ["acordo-textos"], enabled: ativo, staleTime: 10 * 60_000, retry: 1,
    queryFn: async () => EsquemaAcordoTextos.parse(ok(await supabase.rpc("acordo_textos" as any))),
  });
}
