import { createContext, useContext, type ComponentPropsWithoutRef, type ComponentType, type CSSProperties, type ReactNode } from "react";
import { UserRound, type LucideIcon } from "lucide-react";
import { DialogTitle } from "@/components/ui/dialog";
import type { Publico } from "@/lib/telas";
import { cn } from "@/lib/utils";

// Peças das explicações de tela (01/2027). Cada tela tem a própria cena e a própria forma de contar: estas peças dão só o acabamento comum
// (cor por token, letra, contraste). A composição fica em cada explicação, para uma nunca ter a cara da outra.
export type Explicacao = {
  /** p: um assunto só. m: cena e texto. g: comparação ou cena larga */
  largura: "p" | "m" | "g";
  Corpo: ComponentType<{ publico: Publico }>;
};

export const NomeDaTela = createContext("");

export const ENTRA = "animate-in fade-in slide-in-from-bottom-2 fill-mode-backwards duration-500 ease-saida";
export const DO_LADO = "animate-in fade-in slide-in-from-left-3 fill-mode-backwards duration-500 ease-saida";
export const depois = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });

// Sobre o verde escuro: o destaque em letra e o destaque cheio, que acompanham a marca do parceiro
export const BRILHO = "text-[rgb(var(--faixa-brilho))]";
export const CHEIO = "bg-[rgb(var(--faixa-brilho))] text-[rgb(var(--faixa-fundo))]";
export const NOITE = "bg-[rgb(var(--faixa-fundo))] text-puro";
const TONS = {
  noite: NOITE, menta: "bg-primary text-primary-foreground", brisa: "bg-menta-500/15 text-foreground", claro: "bg-muted text-foreground",
  papel: "bg-background text-foreground [background-image:radial-gradient(hsl(var(--foreground)/0.13)_1px,transparent_1px)] [background-size:14px_14px]",
} as const;

/** O lugar da cena. rotulo: quando o desenho só ilustra o texto, a frase que o leitor de tela ouve no lugar dele */
export function Palco({ tom, rotulo, className, children }: { tom: keyof typeof TONS; rotulo?: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn("relative isolate overflow-hidden", TONS[tom], className)}>
      {rotulo ? <div role="img" aria-label={rotulo} className="contents">{children}</div> : children}
    </div>
  );
}

/** Cena de um lado e texto do outro; no celular, a cena vem antes */
export function Lado({ cena, direita, colunas = "md:grid-cols-2", children }: { cena: ReactNode; direita?: boolean; colunas?: string; children: ReactNode }) {
  return (
    <div className={cn("grid", colunas)}>
      <div className={cn("grid min-w-0 [&>*]:h-full", direita && "md:order-2")}>{cena}</div>
      <Texto className={cn("self-center", !direita && "md:pt-14")}>{children}</Texto>
    </div>
  );
}
export const Texto = ({ className, children }: { className?: string; children: ReactNode }) => <div className={cn("min-w-0 p-6 sm:p-8", className)}>{children}</div>;

/** A frase que resume a tela. O nome da tela vai junto só para o leitor de tela, porque quem vê acabou de tocar no botão dela */
export function T({ className, children }: { className?: string; children: ReactNode }) {
  const nome = useContext(NomeDaTela);
  return <DialogTitle className={cn("text-balance font-display text-[1.75rem] font-bold leading-[1.1] tracking-[-0.026em]", className)}><span className="sr-only">{nome}: </span>{children}</DialogTitle>;
}
export const P = ({ className, ...r }: ComponentPropsWithoutRef<"p">) => <p className={cn("mt-3 max-w-[62ch] text-[0.9375rem] leading-relaxed text-muted-foreground", className)} {...r} />;
export const S = ({ className, ...r }: ComponentPropsWithoutRef<"h3">) => <h3 className={cn("text-[0.9375rem] font-semibold leading-snug", className)} {...r} />;
export const F = ({ children }: { children: ReactNode }) => <strong className="font-semibold text-foreground">{children}</strong>;

export const Cartao = ({ className, style, children }: { className?: string; style?: CSSProperties; children: ReactNode }) =>
  <div style={style} className={cn("rounded-[14px] bg-card p-3 text-foreground shadow-[var(--sombra-flutuante)] ring-1 ring-border", className)}>{children}</div>;
export const Pilula = ({ className, children }: { className?: string; children: ReactNode }) =>
  <span className={cn("inline-flex min-h-6 items-center gap-1.5 whitespace-nowrap rounded-full bg-foreground/[0.08] px-2.5 text-xs font-medium", className)}>{children}</span>;
export const Riscos = ({ w, className, cor = "bg-foreground/15" }: { w: string[]; className?: string; cor?: string }) =>
  <span aria-hidden className={cn("block space-y-1.5", className)}>{w.map((x, i) => <span key={i} className={cn("block h-1.5 rounded-full", cor)} style={{ width: x }} />)}</span>;
export const Pessoa = ({ icone: Icone = UserRound, className }: { icone?: LucideIcon; className?: string }) =>
  <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-full bg-card text-foreground shadow-[var(--sombra-cartao)] ring-1 ring-border", className)}><Icone className="size-[45%]" /></span>;
