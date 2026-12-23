import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";

// Atalhos redondos do Início, até quatro, na mesma linha.
export function Atalhos({ children }: { children: ReactNode }) {
  return <ul className="flex gap-1" aria-label="Atalhos">{children}</ul>;
}

export function Atalho({ icone: Icone, rotulo, to, href }: { icone: LucideIcon; rotulo: string; to?: string; href?: string }) {
  const classe = "pressionavel flex flex-col items-center gap-2 rounded-[14px] px-1 py-2 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const dentro = (
    <>
      <span className="grid size-14 place-items-center rounded-full border border-border bg-card"><Icone className="size-[1.375rem]" aria-hidden /></span>
      <span className="text-[0.8125rem] font-medium leading-tight">{rotulo}{href?.startsWith("http") && <span className="sr-only"> (abre em outra aba)</span>}</span>
    </>
  );
  return (
    <li className="min-w-0 flex-1">
      {to ? <Link to={to} className={classe}>{dentro}</Link>
        : <a href={href} target={href?.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className={classe}>{dentro}</a>}
    </li>
  );
}
