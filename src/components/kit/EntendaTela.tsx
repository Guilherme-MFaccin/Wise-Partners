import { lazy, Suspense } from "react";
import { Info } from "lucide-react";
import { Dialog, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Folha } from "@/components/kit/Folha";
import type { Publico, Tela } from "@/lib/telas";
import { cn } from "@/lib/utils";

// A explicação de uma tela (01/2027): o "i" no mesmo canto de todas as telas. O que se repete é só o botão e a folha que ele abre; o que vai
// dentro (cena, texto, forma e largura) é de cada tela, em src/components/entenda. sobreFoto: o botão fica em cima do banner.
const carregar = () => import("@/components/entenda");
const Corpo = lazy(carregar);

export function EntendaTela({ tela, publico, sobreFoto, className }: { tela: Tela; publico: Publico; sobreFoto?: boolean; className?: string }) {
  return (
    <Dialog>
      <DialogTrigger onPointerEnter={() => void carregar().catch(() => {})} className={cn("pressionavel z-[2] inline-flex size-11 items-center justify-center gap-2 rounded-full text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 lg:w-auto lg:px-4",
        sobreFoto ? "bg-[rgb(var(--faixa-fundo)/0.55)] text-puro backdrop-blur-md hover:bg-[rgb(var(--faixa-fundo)/0.75)] focus-visible:ring-puro" : "border border-border bg-card hover:bg-muted focus-visible:ring-ring", className)}>
        <Info className="size-5 shrink-0" aria-hidden /><span className="max-lg:sr-only">Entenda esta tela</span>
      </DialogTrigger>
      <Folha className="gap-0 p-0 max-sm:pb-0 sm:max-w-2xl sm:has-[[data-largura=g]]:max-w-4xl sm:has-[[data-largura=p]]:max-w-lg [&>button]:z-10 [&>button]:!bg-card [&>button]:!text-foreground [&>button]:!opacity-100">
        <DialogDescription className="sr-only">O que é esta tela e o que fazer nela</DialogDescription>
        <Suspense fallback={<div className="min-h-[24rem]"><DialogTitle className="sr-only">{tela.nome}</DialogTitle><span role="status" className="sr-only">Carregando a explicação</span></div>}>
          <Corpo tela={tela} publico={publico} />
        </Suspense>
      </Folha>
    </Dialog>
  );
}
