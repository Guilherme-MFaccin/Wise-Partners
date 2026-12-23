import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Copy, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { ok } from "@/lib/erros";
import { Button } from "@/components/ui/button";
import { ErroCarga } from "@/components/comum/Estados";

// O link de afiliado da empresa, com o botão de copiar (Início, Indicar e o fim do curso). Desde 23/12/2026 o banco só entrega
// o link ao parceiro comercial que já é Select; quem ainda não é vê o caminho (CaminhoSelect) no lugar deste cartão.
export function LinkAfiliado({ titulo = "Seu link de afiliado", texto = "Leva o cliente para a página do diagnóstico gratuito da Wise Makers." }: {
  titulo?: string; texto?: string;
}) {
  const { perfil } = useAuth();
  const pid = perfil?.parceiro_id ?? null;
  const [copiado, setCopiado] = useState(false);
  const linkQ = useQuery({
    enabled: !!pid, queryKey: ["portal-link-cliente", pid], retry: false,
    queryFn: async () => ok<any>(await supabase.rpc("garantir_link_cliente", { p_parceiro: pid })) as string,
  });

  async function copiar() {
    if (!linkQ.data) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/c/${linkQ.data}`);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      toast.error("Não foi possível copiar agora. Tente de novo.");
    }
  }

  return (
    <section className="rounded-[18px] border border-menta-500/30 bg-card p-5 sm:p-6" aria-labelledby="t-link-afiliado">
      <h2 id="t-link-afiliado" className="text-lg font-semibold">{titulo}</h2>
      <p className="mt-1 max-w-[62ch] text-sm text-muted-foreground">{texto}</p>
      {linkQ.error ? (
        <div className="mt-4"><ErroCarga erro={linkQ.error} aoTentar={() => linkQ.refetch()} /></div>
      ) : (
        <Button size="lg" className="mt-4 w-full sm:w-auto" onClick={copiar} disabled={!linkQ.data}>
          {linkQ.isLoading ? <Loader2 className="animate-spin" aria-hidden /> : copiado ? <Check aria-hidden /> : <Copy aria-hidden />}
          <span aria-live="polite">{copiado ? "Link copiado" : "Copiar link de afiliado"}</span>
        </Button>
      )}
      <p className="mt-3 text-xs text-muted-foreground">Acompanhe quem entrou em <Link to="/parceiro/indicacoes" className="text-menta-400 underline underline-offset-4">Minhas indicações</Link>.</p>
    </section>
  );
}
