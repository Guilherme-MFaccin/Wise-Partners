import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

// Ver como (26/11/2026): abre o portal como aquela conta, numa aba nova. Quem entra passa pela função ver-como, que registra cada uso;
// contas da Gestão não podem ser vistas. A aba é aberta antes de esperar a resposta, senão o navegador a bloqueia.
export function useVerComo() {
  const [abrindo, setAbrindo] = useState<string | null>(null);
  async function abrir(perfilId: string) {
    const aba = window.open("about:blank", "_blank");
    if (!aba) return void toast.error("O navegador bloqueou a aba nova. Libere as janelas deste site e tente de novo.");
    setAbrindo(perfilId);
    try {
      const { data: r, error } = await supabase.functions.invoke("ver-como", { body: { perfil_id: perfilId } });
      if (error) {
        const corpo = await (error as { context?: Response }).context?.json?.().catch(() => null);
        throw new Error(corpo?.erro ?? error.message);
      }
      aba.opener = null;
      aba.location.href = `${window.location.origin}/ver-como#t=${encodeURIComponent((r as { token_hash: string }).token_hash)}`;
    } catch (e) {
      aba.close();
      toast.error(e instanceof Error ? e.message : "Não foi possível abrir a visualização.");
    } finally { setAbrindo(null); }
  }
  return { abrir, abrindo };
}
