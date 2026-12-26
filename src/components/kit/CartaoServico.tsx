import { Link } from "react-router-dom";
import { ChevronRight, Plus } from "lucide-react";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { cn } from "@/lib/utils";

export type LogoNome = { id: string; nome: string; logo: string | null };

// Os logos de quem está no mesmo assunto, lado a lado. Passou do limite, o último vira a conta do que sobrou.
export function LogosJuntos({ empresas, limite = 4 }: { empresas: LogoNome[]; limite?: number }) {
  const cabe = empresas.length > limite ? limite - 1 : limite;
  const vistas = empresas.slice(0, cabe);
  const resto = empresas.length - vistas.length;
  return (
    <span className="flex flex-wrap gap-2">
      {vistas.map((e) => <AvatarEmpresa key={e.id} nome={e.nome} caminho={e.logo} tamanho="lg" className="rounded-[16px] !border-border p-1" />)}
      {resto > 0 && <span aria-hidden className="grid size-14 place-items-center rounded-[16px] border border-border bg-muted text-base font-semibold tabular-nums">+{resto}</span>}
    </span>
  );
}

// Um serviço que a empresa está contratando (26/12/2026): o nome do serviço, quem concorre e uma frase do momento. O cartão inteiro abre a página.
export function CartaoServico({ to, nome, empresas, vazio, frase, destaque, className }: {
  to: string; nome: string; empresas: LogoNome[]; vazio: string; frase: string; destaque?: boolean; className?: string;
}) {
  return (
    <Link to={to} className={cn("group pressionavel sombra-cartao flex min-h-[13.5rem] flex-col rounded-[24px] border border-border bg-card p-5 transition-colors hover:border-foreground/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:p-6", className)}>
      <span className="text-balance break-words font-display text-2xl font-bold leading-tight tracking-[-0.022em]">{nome}</span>
      <span className="mt-4 block">
        {empresas.length > 0 ? <LogosJuntos empresas={empresas} /> : <span className="text-[0.9375rem] leading-relaxed text-muted-foreground">{vazio}</span>}
      </span>
      {empresas.length > 0 && <span className="sr-only">Empresas: {empresas.map((e) => e.nome).join(", ")}.</span>}
      <span className="mt-auto flex items-center justify-between gap-3 pt-5">
        <span className={cn("text-[0.9375rem]", destaque ? "font-semibold text-menta-400" : "text-muted-foreground")}>{frase}</span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
      </span>
    </Link>
  );
}

// O lugar vazio ao lado dos cartões: cabe mais um
export function CartaoMais({ to, titulo, texto, className }: { to: string; titulo: string; texto: string; className?: string }) {
  return (
    <Link to={to} className={cn("pressionavel flex min-h-[13.5rem] flex-col justify-between rounded-[24px] border-2 border-dashed border-foreground/20 p-5 transition-colors hover:border-foreground/40 hover:bg-foreground/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:p-6", className)}>
      <span className="grid size-14 place-items-center rounded-[16px] bg-primary text-primary-foreground"><Plus className="size-6" strokeWidth={2.4} aria-hidden /></span>
      <span className="mt-5 block">
        <span className="block text-lg font-semibold leading-tight tracking-[-0.014em]">{titulo}</span>
        <span className="mt-1 block text-[0.9375rem] leading-relaxed text-muted-foreground">{texto}</span>
      </span>
    </Link>
  );
}
