import { useEffect, useState } from "react";
import { Eye, Loader2 } from "lucide-react";
import { MODO_VER_COMO } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";

// Faixa fixa na aba de Ver como: deixa claro de quem é a visão e que as ações valem como dessa pessoa.
// No celular fica logo acima da barra do menu, sem tapar nada. Encerrar sai só desta aba; quem abriu continua com o próprio acesso na outra aba.
export function FaixaVerComo() {
  const { perfil, session, sair } = useAuth();
  const [saindo, setSaindo] = useState(false);
  const [encerrada, setEncerrada] = useState(false);
  const ativa = MODO_VER_COMO && (!!session || encerrada);
  // Espaço para a faixa não cobrir o conteúdo, o menu da lateral nem os botões que ficam presos embaixo
  useEffect(() => {
    if (!ativa) return;
    const raiz = document.documentElement.style;
    raiz.setProperty("--faixa-ver-como", "3.5rem");
    document.body.style.paddingBottom = "3.5rem";
    return () => { raiz.removeProperty("--faixa-ver-como"); document.body.style.paddingBottom = ""; };
  }, [ativa]);
  if (!ativa) return null;
  async function encerrar() {
    setSaindo(true);
    await sair();
    setEncerrada(true);
    window.close();
  }
  return (
    <>
      <div role="region" aria-label="Visualização como outra pessoa"
        className="fixed inset-x-0 bottom-[var(--barra-app,0px)] z-40 flex min-h-14 items-center gap-x-3 border-t border-warning/40 bg-neutro-900 px-4 py-1.5 text-sm print:hidden">
        <Eye className="h-4 w-4 shrink-0 text-warning" aria-hidden />
        <p className="min-w-0 flex-1">
          {encerrada ? "Visualização encerrada. Pode fechar esta aba." : <><span className="block truncate sm:inline">Vendo como <strong>{perfil?.nome ?? "a conta escolhida"}</strong></span><span className="block text-xs text-muted-foreground sm:inline sm:text-sm"><span className="hidden sm:inline">. </span>O que você fizer aqui vale como dela.</span></>}
        </p>
        {!encerrada && (
          <Button size="sm" variant="outline" className="min-h-11 shrink-0 border-warning/50" onClick={encerrar} disabled={saindo}>
            {saindo && <Loader2 className="animate-spin" />}<span>Encerrar<span className="sr-only sm:not-sr-only"> visualização</span></span>
          </Button>
        )}
      </div>
    </>
  );
}
