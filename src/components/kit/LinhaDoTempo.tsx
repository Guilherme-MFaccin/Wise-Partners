import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

// Linha do tempo vertical: o que já aconteceu, o que acontece agora e o que vem depois.
export type PassoTempo = { chave: string; titulo: string; detalhe?: string; quando?: string; estado: "feito" | "atual" | "depois" | "encerrado" };

const FALA = { feito: "feito", atual: "agora", depois: "depois", encerrado: "encerrado" };

export function LinhaDoTempo({ passos, rotulo }: { passos: PassoTempo[]; rotulo: string }) {
  return (
    <ol aria-label={rotulo}>
      {passos.map((p, i) => (
        <li key={p.chave} className="relative flex gap-3.5 pb-6 last:pb-0" aria-current={p.estado === "atual" ? "step" : undefined}>
          {i < passos.length - 1 && (
            <span aria-hidden className={cn("absolute left-[0.6875rem] top-6 h-[calc(100%-1.5rem)] w-0.5", p.estado === "feito" ? "bg-menta-500" : "bg-border")} />
          )}
          <span aria-hidden className={cn("relative grid size-6 shrink-0 place-items-center rounded-full",
            p.estado === "feito" ? "bg-menta-500 text-primary-foreground" : p.estado === "encerrado" ? "bg-muted text-foreground"
              : p.estado === "atual" ? "border-2 border-menta-500 bg-card" : "border-2 border-border bg-card")}>
            {p.estado === "feito" && <Check className="size-3.5" strokeWidth={3} />}
            {p.estado === "encerrado" && <X className="size-3.5" strokeWidth={3} />}
            {p.estado === "atual" && <span className="size-2 rounded-full bg-menta-500" />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <p className={cn("text-[0.9375rem] leading-6", p.estado === "depois" ? "text-muted-foreground" : "font-semibold")}>
                {p.titulo}<span className="sr-only">, {FALA[p.estado]}</span>
              </p>
              {p.quando && <p className="shrink-0 text-[0.8125rem] tabular-nums text-muted-foreground">{p.quando}</p>}
            </div>
            {p.detalhe && <p className="mt-0.5 text-sm leading-snug text-muted-foreground">{p.detalhe}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
