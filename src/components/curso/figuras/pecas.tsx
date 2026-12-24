import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Peças das figuras da prova. A figura reflete a alternativa marcada do mesmo jeito para todas: nunca diz se está certa.
export type PropsFigura = { escolhida: string | null };

export const ENTRA = "animate-in fade-in zoom-in-95 duration-300 ease-saida";

// Fundo do que está marcado: menta leve sobre o cartão, para não ficar acinzentado no palco
export const MARCADA = "bg-card shadow-[inset_0_0_0_10rem_rgb(var(--m-500,0_225_147)/0.12)]";

// Troca o texto comprido da alternativa por uma versão curta; sem regra que combine, usa o texto inteiro
export function curto(t: string | null, regras: [RegExp, string][] = []) {
  if (!t) return null;
  return regras.find(([r]) => r.test(t))?.[1] ?? t;
}
// O começo da alternativa, até o ponto em que ela passa a explicar o motivo
export function comeco(t: string | null, ate: RegExp) {
  return t ? t.split(ate)[0].trim() : null;
}

export function Palco({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("relative isolate flex min-h-[14rem] items-center justify-center overflow-hidden rounded-[18px] bg-muted p-4 text-foreground figura:min-h-[15rem] figura:p-6", className)}>{children}</div>;
}

// O lugar da resposta: tracejado com interrogação até a pessoa marcar uma alternativa
export function Vaga({ texto, escuro, className }: { texto: string | null; escuro?: boolean; className?: string }) {
  return (
    <div className={cn("flex min-h-12 items-center justify-center rounded-[12px] border-2 px-1.5 figura:px-2.5 py-2 text-center text-[0.8125rem] font-semibold leading-snug transition-colors duration-200",
      escuro ? "text-puro" : "text-foreground",
      texto ? (escuro ? "border-puro/70 bg-puro/15" : cn("border-menta-500", MARCADA)) : cn("border-dashed", escuro ? "border-puro/45" : "border-foreground/30 bg-card/60"), className)}>
      {texto ? <span key={texto} className={cn("line-clamp-6 text-pretty", ENTRA)}>{texto}</span> : <span className={cn("font-display text-xl font-bold leading-none", escuro ? "text-puro/75" : "text-muted-foreground")}>?</span>}
    </div>
  );
}

export function Bola({ icone: Icone, className, menor }: { icone: LucideIcon; className?: string; menor?: boolean }) {
  return <span className={cn("grid shrink-0 place-items-center rounded-full bg-card shadow-[var(--sombra-cartao)] ring-1 ring-border", menor ? "size-9" : "size-12", className)}><Icone className={menor ? "size-4" : "size-5"} strokeWidth={2} /></span>;
}

// Linhas cinza no lugar de um texto que não importa para a pergunta
export function Riscos({ larguras, className }: { larguras: string[]; className?: string }) {
  return <div className={cn("space-y-1.5", className)}>{larguras.map((w, i) => <div key={i} className="h-1.5 rounded-full bg-foreground/15" style={{ width: w }} />)}</div>;
}
