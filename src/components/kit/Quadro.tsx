import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// A foto de cada item do menu (public/menu). Quem não está aqui tem uma foto com o próprio nome
const FOTO: Record<string, string> = { formacao: "curso", catalogo: "comunidade", oportunidades: "indicar", parceria: "termos", hub: "clientes" };

// Fundo dos quadros do menu: vidro claro com um toque da cor da casa (verde da Wise, ou a do parceiro na área do cliente dele) e a foto quase transparente do lado direito
function FundoVidro({ imagem, ativo }: { imagem: string; ativo?: boolean }) {
  return (
    <span aria-hidden className={cn("absolute inset-0 -z-10 overflow-hidden rounded-[inherit] transition-colors duration-200", ativo ? "bg-[rgb(var(--faixa-brilho)/0.2)]" : "bg-[rgb(var(--faixa-brilho)/0.07)] group-hover:bg-[rgb(var(--faixa-brilho)/0.13)]")}>
      <img src={`/menu/${FOTO[imagem] ?? imagem}.webp`} alt="" width={560} height={200} decoding="async"
        className={cn("size-full object-cover mix-blend-multiply [mask-image:linear-gradient(90deg,transparent_35%,black)] dark:mix-blend-screen", ativo ? "opacity-40" : "opacity-25")} />
    </span>
  );
}

// Um item do menu. compacto: só o ícone, com o nome para o leitor de tela e na dica do navegador.
// passageira: por onde começar, os Termos até o aceite e a Formação até a prova. O quadro é igual aos outros; muda só a linha de baixo, que diz por onde começar.
export function QuadroMenu({ to, rotulo, icone: Icone, imagem, ativo, compacto, passageira, extra, aoTocar, className }: {
  to: string; rotulo: string; icone: LucideIcon; imagem: string; ativo?: boolean; compacto?: boolean; passageira?: boolean; extra?: ReactNode; aoTocar?: () => void; className?: string;
}) {
  const nome = passageira ? `${rotulo}, comece por aqui` : rotulo;
  return (
    <Link to={to} onClick={aoTocar} aria-current={ativo ? "page" : undefined} aria-label={compacto ? nome : undefined} title={compacto ? nome : undefined}
      className={cn("group pressionavel relative isolate flex min-h-[3.5rem] items-center gap-3 rounded-[16px] text-[0.9375rem] font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        compacto ? "justify-center" : "px-4", ativo && "font-semibold", className)}>
      <FundoVidro imagem={imagem} ativo={ativo} />
      <Icone className={cn("size-5 shrink-0", ativo ? "text-menta-400" : "text-foreground/70")} strokeWidth={ativo ? 2.4 : 2} aria-hidden />
      {!compacto && (
        <span className="min-w-0">
          <span className="block truncate max-[359px]:whitespace-normal max-[359px]:leading-tight">{rotulo}</span>
          {passageira && <span className="block text-xs font-medium text-muted-foreground">Comece por aqui</span>}
        </span>
      )}
      {extra && <span className={compacto ? "absolute right-1 top-1" : "ml-auto shrink-0"}>{extra}</span>}
    </Link>
  );
}

// O fundo dos banners: a cor escura da casa com a foto em cores do lado direito, que se desfaz antes do texto. Na área do cliente de um
// parceiro, a cor é a do parceiro (--faixa-*, src/lib/marca.ts); no resto do portal, o verde da Wise. Quem usa põe `relative isolate`.
export function FundoBanner({ foto }: { foto: string }) {
  return (
    <span aria-hidden className="absolute inset-0 -z-10 overflow-hidden rounded-[inherit] bg-[rgb(var(--faixa-fundo))]">
      <img src={foto} alt="" decoding="async" className="absolute inset-y-0 right-0 h-full w-full object-cover opacity-30 [mask-image:linear-gradient(90deg,transparent,black_85%)] sm:w-[64%] sm:opacity-100 sm:[mask-image:linear-gradient(90deg,transparent,black_62%)]" />
      <span className="absolute inset-0 bg-[radial-gradient(70%_130%_at_0%_100%,rgb(var(--faixa-brilho)/0.28),transparent_70%),radial-gradient(38%_90%_at_52%_0%,rgb(var(--faixa-brilho-2)/0.16),transparent_70%)]" />
    </span>
  );
}

// Banner de largura inteira no topo da tela (27/12/2026): uma mensagem só, com a foto em cores do lado direito.
export function Banner({ foto, titulo, texto, acao, id, className, children }: {
  foto: string; titulo: ReactNode; texto: string; acao?: { rotulo: string; to: string }; id?: string; className?: string; children?: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={cn("relative isolate overflow-hidden rounded-[28px] text-puro", className)}>
      <FundoBanner foto={foto} />
      <div className="flex min-h-[13rem] flex-col justify-center p-6 sm:min-h-[15rem] sm:max-w-[36rem] sm:p-10">
        <h2 id={id} tabIndex={id ? -1 : undefined} className="text-balance font-display text-[1.75rem] font-bold leading-[1.08] outline-none tracking-[-0.026em] sm:text-[2.375rem]">{titulo}</h2>
        <p className="mt-3 max-w-[42ch] text-[0.9375rem] leading-relaxed text-puro/85 sm:text-base">{texto}</p>
        {acao && <Link to={acao.to} className="pressionavel mt-5 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full bg-puro/15 px-5 text-[0.9375rem] font-semibold backdrop-blur-md transition-colors hover:bg-puro/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-puro">{acao.rotulo}<ChevronRight className="size-4" aria-hidden /></Link>}
        {children}
      </div>
    </section>
  );
}
