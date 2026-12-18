// Um link ativo de parceiro, só para abrir a página do cliente no Ver como (a página é a mesma para todos os links).
// O editor das páginas saiu do portal em 28/11/2026: os textos são mudados pelo Claude, no código.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ok } from "@/lib/erros";

export function useLinkExemplo() {
  return useQuery({
    queryKey: ["paginas", "link-exemplo"],
    queryFn: async () => {
      // Desde 18/12/2026 o link mostra o nome do parceiro (apelido); o código antigo continua valendo
      const r = ok<any>(await supabase.from("links_cliente").select("codigo, apelido").eq("ativo", true).limit(1)) as { codigo: string; apelido: string | null }[];
      return r[0] ? (r[0].apelido ?? r[0].codigo) : null;
    },
  });
}
