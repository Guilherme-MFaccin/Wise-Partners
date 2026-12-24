import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Superfície verde da Wise com uma foto discreta atrás (27/12/2026): os quadros do menu e as faixas do topo das telas.
// A foto fica em public/menu, em tons de cinza; o verde vem do token, então o texto claro tem contraste nos dois temas.
export function FundoWise({ imagem, forte }: { imagem?: string; forte?: boolean }) {
  return (
    <span aria-hidden className="absolute inset-0 -z-10 overflow-hidden rounded-[inherit] bg-verde-wise">
      {imagem && <img src={`/menu/${imagem}.webp`} alt="" width={560} height={200} decoding="async"
        className={cn("size-full object-cover mix-blend-luminosity transition-opacity duration-300 motion-reduce:transition-none", forte ? "opacity-60" : "opacity-45")} />}
      <span className="absolute inset-0 bg-[linear-gradient(90deg,rgb(var(--verde-wise)/0.92)_20%,rgb(var(--verde-wise)/0.2))]" />
    </span>
  );
}

// Um item do menu. compacto: só o ícone, com o nome para o leitor de tela e na dica do navegador.
export function QuadroMenu({ to, rotulo, icone: Icone, imagem, ativo, compacto, aoTocar, className }: {
  to: string; rotulo: string; icone: LucideIcon; imagem: string; ativo?: boolean; compacto?: boolean; aoTocar?: () => void; className?: string;
}) {
  return (
    <Link to={to} onClick={aoTocar} aria-current={ativo ? "page" : undefined} aria-label={compacto ? rotulo : undefined} title={compacto ? rotulo : undefined}
      className={cn("group pressionavel relative isolate flex min-h-[3.75rem] items-center gap-3 rounded-[16px] text-[0.9375rem] font-semibold text-puro focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        compacto ? "justify-center" : "px-4", className)}>
      <FundoWise imagem={imagem} forte={ativo} />
      {ativo && <span aria-hidden className="absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_2px_rgb(var(--wise-500))]" />}
      <Icone className={cn("size-5 shrink-0", ativo ? "text-[rgb(var(--wise-500))]" : "text-puro/80")} strokeWidth={ativo ? 2.4 : 2} aria-hidden />
      {!compacto && <span className="min-w-0 truncate">{rotulo}</span>}
    </Link>
  );
}

// Faixa baixa no topo da tela, com uma coisa para a pessoa não esquecer. Leva a uma tela quando tem `to`.
export function Faixa({ imagem, to, children, className }: { imagem?: string; to?: string; children: ReactNode; className?: string }) {
  const classe = cn("relative isolate flex min-h-14 w-full items-center gap-3 rounded-[18px] px-4 py-2 text-puro sm:w-fit sm:min-w-[26rem] sm:px-5", className);
  const conteudo = <><FundoWise imagem={imagem} forte />{children}{to && <ChevronRight className="ml-auto size-5 shrink-0 text-puro/80" aria-hidden />}</>;
  return to ? <Link to={to} className={cn(classe, "pressionavel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background")}>{conteudo}</Link>
    : <div className={classe}>{conteudo}</div>;
}
