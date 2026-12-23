import { useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Megaphone } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useNaoLidas } from "@/hooks/useNotificacoes";
import { ListaNotificacoes } from "@/pages/Notificacoes";

// Sino do topo (28/11/2026, resposta X1): um lugar só para os avisos, num painel lateral, sem página no menu.
// Os comunicados chegam como notificação; a lista completa de comunicados fica num link no fim do painel.
export function PainelAvisos({ comunicados }: { comunicados?: string }) {
  const [aberto, setAberto] = useState(false);
  const { data: n = 0 } = useNaoLidas();
  return (
    <Sheet open={aberto} onOpenChange={setAberto}>
      <SheetTrigger asChild>
        <button type="button" className="pressionavel relative grid size-11 place-items-center rounded-full hover:bg-white/[0.06]"
          aria-label={n > 0 ? `Avisos: ${n} não lidos` : "Avisos"}>
          <Bell className="h-5 w-5" />
          {n > 0 && (
            <span className="absolute right-0 top-0.5 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-menta-500 px-1 text-[11px] font-bold text-primary-foreground">
              {n > 99 ? "99+" : n}
            </span>
          )}
        </button>
      </SheetTrigger>
      <SheetContent side="right" className="flex w-full flex-col gap-4 p-5 sm:max-w-md">
        <div>
          <SheetTitle>Avisos</SheetTitle>
          <SheetDescription>O que mudou e o que pede uma ação sua.</SheetDescription>
        </div>
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
          <ListaNotificacoes embutido aoAbrir={() => setAberto(false)} />
        </div>
        {comunicados && (
          <Link to={comunicados} onClick={() => setAberto(false)} className="flex items-center gap-2 text-sm font-medium text-menta-400 hover:underline">
            <Megaphone className="h-4 w-4" aria-hidden /> Ver todos os comunicados
          </Link>
        )}
      </SheetContent>
    </Sheet>
  );
}
