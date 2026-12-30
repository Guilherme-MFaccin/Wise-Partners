import type { ReactNode } from "react";
import { Info } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

// O "i" discreto (24/12/2026): uma explicação curta ao lado de um título, que só abre para quem quer saber. O ícone é pequeno,
// mas a área de toque tem 44 px. sobre: do que é a explicação, para quem usa leitor de tela.
export function BotaoI({ sobre, lado, children }: { sobre: string; lado?: "right"; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger aria-label={`O que é: ${sobre}`}
        className="relative grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors after:absolute after:-inset-2.5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:text-foreground">
        <Info className="size-4" aria-hidden />
      </PopoverTrigger>
      <PopoverContent aria-label={sobre} align="start" side={lado} sideOffset={8} collisionPadding={16} className="w-[min(22rem,calc(100vw-2rem))] rounded-[18px] p-5">{children}</PopoverContent>
    </Popover>
  );
}
