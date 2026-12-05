import { cn } from "@/lib/utils";

// Filtro em pílulas (05/12/2026): uma escolha por vez, com contador opcional. Mesmo desenho dos filtros de Mensagens.
export function Chips<T extends string>({ opcoes, valor, onChange, rotulo }: {
  opcoes: { id: T; rotulo: string; n?: number }[]; valor: T; onChange: (v: T) => void; rotulo: string;
}) {
  return (
    <div role="tablist" aria-label={rotulo} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
      {opcoes.map((o) => (
        <button key={o.id} type="button" role="tab" aria-selected={valor === o.id} onClick={() => onChange(o.id)}
          className={cn("pressionavel flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[0.8125rem] font-medium transition-colors",
            valor === o.id ? "border-transparent bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}>
          {o.rotulo}
          {o.n != null && <span className={cn("tabular-nums", valor === o.id ? "opacity-70" : "opacity-60")}>{o.n}</span>}
        </button>
      ))}
    </div>
  );
}
