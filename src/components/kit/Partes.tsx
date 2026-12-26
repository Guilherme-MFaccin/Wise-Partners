import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Partes de uma página longa, em quadros largos: cada uma diz o nome e a pergunta que responde. Troca o conteúdo abaixo, sem sair da página.
// Use de 2 a 4 partes. Para trocar só a forma de ver a mesma lista, use Segmentado.
export function Partes<T extends string>({ opcoes, valor, onChange, rotulo, className }: {
  opcoes: { id: T; rotulo: string; texto: string; icone: LucideIcon }[]; valor: T; onChange: (v: T) => void; rotulo: string; className?: string;
}) {
  return (
    <div role="group" aria-label={rotulo} className={cn("grid auto-cols-fr grid-flow-col gap-2 sm:gap-3", className)}>
      {opcoes.map((o) => {
        const ativa = o.id === valor;
        return (
          <button key={o.id} type="button" aria-pressed={ativa} onClick={() => onChange(o.id)}
            className={cn("pressionavel flex min-h-[4.5rem] min-w-0 flex-col items-center justify-center gap-1.5 rounded-[18px] border px-2 py-3 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:flex-row sm:justify-start sm:gap-4 sm:px-5 sm:py-4 sm:text-left",
              ativa ? "border-transparent bg-primary text-primary-foreground" : "sombra-cartao border-border bg-card hover:bg-muted/60")}>
            <o.icone className={cn("size-5 shrink-0 sm:size-6", !ativa && "text-menta-400")} aria-hidden />
            <span className="min-w-0">
              <span className="block text-sm font-semibold sm:text-base">{o.rotulo}</span>
              <span className={cn("mt-0.5 hidden text-[0.8125rem] leading-snug md:block", ativa ? "text-primary-foreground" : "text-muted-foreground")}>{o.texto}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
