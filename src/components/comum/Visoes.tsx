import { NavLink } from "react-router-dom";
import { cn } from "@/lib/utils";

// Duas visões de uma mesma aba (28/11/2026): Ofertas e pedidos, Empresas e clientes do grupo, Canal e custos.
// Controle segmentado com links: cada visão tem o seu endereço, e o voltar do navegador funciona.
export function Visoes({ itens, rotulo }: { itens: { to: string; rotulo: string }[]; rotulo: string }) {
  return (
    <nav aria-label={rotulo} className="mb-5 inline-flex max-w-full gap-1 overflow-x-auto rounded-[10px] border border-white/10 bg-card p-1 [scrollbar-width:none]">
      {itens.map((v) => (
        <NavLink key={v.to} to={v.to} end
          className={({ isActive }) => cn("pressionavel flex min-h-9 shrink-0 items-center rounded-[8px] px-3 text-sm font-medium text-muted-foreground hover:text-foreground",
            isActive && "bg-white/10 text-foreground")}>
          {v.rotulo}
        </NavLink>
      ))}
    </nav>
  );
}
