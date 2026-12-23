import type { ReactNode } from "react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

// Escolha única em linhas grandes, para usar no lugar da lista suspensa quando são poucas opções.
export function Escolha({ rotulo, valor, aoMudar, opcoes }: {
  rotulo: string; valor: string; aoMudar: (v: string) => void; opcoes: { valor: string; titulo: string; detalhe?: ReactNode }[];
}) {
  return (
    <RadioGroup aria-label={rotulo} value={valor} onValueChange={aoMudar} className="gap-2">
      {opcoes.map((o) => (
        <label key={o.valor} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-[14px] border border-border bg-card px-4 py-3 transition-colors duration-100 active:bg-muted has-[[data-state=checked]]:border-menta-500 has-[[data-state=checked]]:bg-menta-500/[0.08]">
          <RadioGroupItem value={o.valor} aria-label={o.titulo} />
          <span className="min-w-0">
            <span className="block text-[0.9375rem] font-medium leading-snug">{o.titulo}</span>
            {o.detalhe && <span className="mt-0.5 block text-[0.8125rem] leading-snug text-muted-foreground">{o.detalhe}</span>}
          </span>
        </label>
      ))}
    </RadioGroup>
  );
}
