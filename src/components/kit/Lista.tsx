import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Lista agrupada, como os ajustes do celular (25/12/2026): um cartão, linhas de toque grandes e uma seta em quem abre outra tela.

export function GrupoLinhas({ titulo, children, className }: { titulo?: string; children: ReactNode; className?: string }) {
  return (
    <section className={className} aria-label={titulo}>
      {titulo && <h2 className="mb-2 px-1 text-[0.9375rem] font-semibold">{titulo}</h2>}
      <ul className="overflow-hidden rounded-[18px] border border-border bg-card [&>li+li]:border-t [&>li+li]:border-border">{children}</ul>
    </section>
  );
}

type Props = {
  titulo: ReactNode; detalhe?: ReactNode; icone?: LucideIcon; frente?: ReactNode; direita?: ReactNode;
  to?: string; href?: string; onClick?: () => void; seta?: boolean; className?: string;
};

export function Linha({ titulo, detalhe, icone: Icone, frente, direita, to, href, onClick, seta, className }: Props) {
  const abre = !!(to || href || onClick);
  const conteudo = (
    <>
      {frente ?? (Icone && (
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-foreground"><Icone className="size-[1.125rem]" aria-hidden /></span>
      ))}
      <span className="min-w-0 flex-1">
        <span className="block break-words text-[0.9375rem] font-medium leading-snug">{titulo}{href?.startsWith("http") && <span className="sr-only"> (abre em outra aba)</span>}</span>
        {detalhe && <span className="mt-0.5 block text-[0.8125rem] leading-snug text-muted-foreground">{detalhe}</span>}
      </span>
      {direita && <span className="shrink-0 text-right text-[0.9375rem]">{direita}</span>}
      {abre && (seta ?? true) && <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
    </>
  );
  const classe = cn(
    "flex min-h-[3.75rem] w-full items-center gap-3 px-4 py-3 text-left",
    abre && "transition-colors duration-100 active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [@media(hover:hover)]:hover:bg-muted/60",
    className,
  );
  return (
    <li>
      {to ? <Link to={to} className={classe}>{conteudo}</Link>
        : href ? <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className={classe}>{conteudo}</a>
        : onClick ? <button type="button" onClick={onClick} className={classe}>{conteudo}</button>
        : <div className={classe}>{conteudo}</div>}
    </li>
  );
}
