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

// O mesmo controle segmentado sem endereço (05/12/2026): troca a visão dentro de um painel, como Conversas e Empresas em Mensagens
export function Segmentado<T extends string>({ opcoes, valor, onChange, rotulo, className }: {
  opcoes: { id: T; rotulo: string }[]; valor: T; onChange: (v: T) => void; rotulo: string; className?: string;
}) {
  return (
    <div role="tablist" aria-label={rotulo} className={cn("flex gap-1 rounded-[10px] border bg-muted/40 p-1", className)}>
      {opcoes.map((o) => (
        <button key={o.id} type="button" role="tab" aria-selected={valor === o.id} onClick={() => onChange(o.id)}
          className={cn("pressionavel flex min-h-8 flex-1 items-center justify-center rounded-[8px] px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
            valor === o.id && "bg-card text-foreground shadow-sm")}>
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}
