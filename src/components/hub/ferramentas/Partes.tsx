import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChevronLeft, Lock, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { useRotasHub } from "@/lib/hub/rotas";
import { cn } from "@/lib/utils";

// Peças comuns das Ferramentas: volta para a lista, estados (sem permissão, parcial, esqueleto) e a data curta das listas.

export function dataCurta(d: string) {
  return format(parseISO(d), "d MMM yyyy", { locale: ptBR });
}

export function VoltarFerramentas() {
  const rotas = useRotasHub();
  return (
    <Link to={rotas.ferramentas}
      className="-ml-1 mb-3 inline-flex min-h-11 items-center gap-1 rounded-md px-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <ChevronLeft className="h-4 w-4" aria-hidden /> Ferramentas
    </Link>
  );
}

export function Cartao({ children, className, ...props }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLElement>) {
  return <section className={cn("sombra-cartao rounded-[14px] border border-white/10 bg-card p-4 sm:p-5", className)} {...props}>{children}</section>;
}

export function SemPermissao({ texto }: { texto: string }) {
  return (
    <div role="status" className="flex items-start gap-3 rounded-[14px] border border-white/10 bg-card p-5 text-sm">
      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <div>
        <p className="font-semibold">Sem permissão</p>
        <p className="mt-1 text-muted-foreground">{texto}</p>
      </div>
    </div>
  );
}

// Dado incompleto: a tela segue, com o aviso do que faltou
export function AvisoParcial({ children, aoTentar }: { children: ReactNode; aoTentar?: () => void }) {
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[14px] border border-warning/30 bg-warning/10 px-4 py-3 text-sm">
      <TriangleAlert className="h-4 w-4 shrink-0 text-warning" aria-hidden />
      <span className="min-w-0 flex-1">{children}</span>
      {aoTentar && (
        <button type="button" onClick={aoTentar}
          className="pressionavel rounded-[10px] px-2 py-1 font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Tentar de novo
        </button>
      )}
    </div>
  );
}

export function EsqueletoCartoes({ quantos = 3 }: { quantos?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
      {Array.from({ length: quantos }, (_, i) => (
        <div key={i} className="rounded-[14px] border border-white/10 bg-card p-4 sm:p-5">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="mt-3 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-4/5" />
          <Skeleton className="mt-5 h-3 w-1/3" />
        </div>
      ))}
    </div>
  );
}
