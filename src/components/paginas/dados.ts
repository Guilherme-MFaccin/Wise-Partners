// Um link ativo de parceiro, só para abrir a página do cliente no Ver como (a página é a mesma para todos os links).
// O editor das páginas saiu do portal em 28/11/2026: os textos são mudados pelo Claude, no código.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ok } from "@/lib/erros";

export function useLinkExemplo() {
  return useQuery({
    queryKey: ["paginas", "link-exemplo"],
    queryFn: async () => {
      const r = ok<any>(await supabase.from("links_cliente").select("codigo").eq("ativo", true).limit(1)) as { codigo: string }[];
      return r[0]?.codigo ?? null;
    },
  });
}
