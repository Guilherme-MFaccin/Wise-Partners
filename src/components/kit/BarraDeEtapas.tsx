import { cn } from "@/lib/utils";

// Muitas etapas em pouco espaço (28/12/2026): a etapa de agora em destaque e a barra dividida em partes iguais. No computador, cada
// parte tem o nome embaixo; no celular ficam a barra e a etapa de agora, e o leitor de tela lê a lista inteira.
export function BarraDeEtapas({ rotulo, etapas, atual }: { rotulo: string; etapas: { id: string; titulo: string; marco: string; frase: string }[]; atual: string }) {
  const n = etapas.findIndex((e) => e.id === atual);
  const agora = etapas[n];
  if (!agora) return null;
  const terminou = n === etapas.length - 1;
  return (
    <div>
      <p className="text-sm font-medium tabular-nums text-muted-foreground">Etapa {n + 1} de {etapas.length}</p>
      <p className="mt-1 font-display text-[1.75rem] font-bold leading-[1.1] tracking-[-0.024em] sm:text-[2rem]">{agora.titulo}</p>
      <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted-foreground">{agora.frase}.</p>
      <ol aria-label={rotulo} className="mt-5 flex gap-1 sm:gap-1.5">
        {etapas.map((e, i) => {
          const feita = i < n || terminou;
          return (
            <li key={e.id} aria-current={i === n ? "step" : undefined} className="min-w-0 flex-1">
              <span aria-hidden className={cn("block h-2 rounded-full", feita ? "bg-menta-500" : i === n ? "bg-menta-500/35 ring-2 ring-inset ring-menta-500" : "bg-foreground/10")} />
              <span className={cn("sr-only text-pretty text-[0.8125rem] leading-snug lg:not-sr-only lg:mt-2.5 lg:block lg:pr-1", i === n ? "font-semibold" : "text-muted-foreground")}>
                {e.marco}
                <span className="sr-only">, {feita ? "feita" : i === n ? "agora" : "depois"}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
