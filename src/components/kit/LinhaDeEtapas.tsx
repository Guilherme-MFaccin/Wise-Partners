import { Check, X } from "lucide-react";
import { LinhaDoTempo, type PassoTempo } from "@/components/kit/LinhaDoTempo";
import { cn } from "@/lib/utils";

// Os mesmos passos da LinhaDoTempo, deitados quando há largura. No celular, a linha fica em pé.
export function LinhaDeEtapas({ passos, rotulo }: { passos: PassoTempo[]; rotulo: string }) {
  return (
    <>
      <div className="sm:hidden"><LinhaDoTempo passos={passos} rotulo={rotulo} /></div>
      <ol aria-label={rotulo} className="hidden sm:flex">
        {passos.map((p, i) => (
          <li key={p.chave} aria-current={p.estado === "atual" ? "step" : undefined} className="relative min-w-0 flex-1 pr-3 last:pr-0">
            {i < passos.length - 1 && <span aria-hidden className={cn("absolute left-9 right-0 top-[1.0625rem] h-0.5", p.estado === "feito" ? "bg-menta-500" : "bg-border")} />}
            <span aria-hidden className={cn("relative grid size-9 place-items-center rounded-full text-sm font-semibold tabular-nums",
              p.estado === "feito" ? "bg-menta-500 text-primary-foreground" : p.estado === "encerrado" ? "bg-muted" : p.estado === "atual" ? "bg-card ring-2 ring-inset ring-menta-500" : "bg-card text-muted-foreground ring-1 ring-inset ring-border")}>
              {p.estado === "feito" ? <Check className="size-4" strokeWidth={3} /> : p.estado === "encerrado" ? <X className="size-4" strokeWidth={3} /> : i + 1}
            </span>
            <p className={cn("mt-2.5 text-[0.9375rem] leading-tight", p.estado === "depois" ? "text-muted-foreground" : "font-semibold")}>
              {p.titulo}<span className="sr-only">, {{ feito: "feito", atual: "agora", depois: "depois", encerrado: "encerrado" }[p.estado]}</span>
            </p>
            <p className="mt-0.5 text-[0.8125rem] tabular-nums text-muted-foreground">{p.quando ?? (p.estado === "atual" ? "Agora" : "")}</p>
          </li>
        ))}
      </ol>
    </>
  );
}
