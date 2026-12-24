import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Superfície verde da Wise com uma foto discreta atrás (27/12/2026): a capa do curso e a faixa de lembrete.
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

// Fundo dos quadros do menu: vidro claro com um toque do verde da Wise e a foto quase transparente do lado direito
function FundoVidro({ imagem, ativo }: { imagem: string; ativo?: boolean }) {
  return (
    <span aria-hidden className={cn("absolute inset-0 -z-10 overflow-hidden rounded-[inherit] transition-colors duration-200", ativo ? "bg-[rgb(var(--wise-500)/0.2)]" : "bg-[rgb(var(--wise-500)/0.07)] group-hover:bg-[rgb(var(--wise-500)/0.13)]")}>
      <img src={`/menu/${imagem}.webp`} alt="" width={560} height={200} decoding="async"
        className={cn("size-full object-cover mix-blend-multiply [mask-image:linear-gradient(90deg,transparent_35%,black)] dark:mix-blend-screen", ativo ? "opacity-40" : "opacity-25")} />
    </span>
  );
}

// Um item do menu. compacto: só o ícone, com o nome para o leitor de tela e na dica do navegador.
// passageira: some do menu quando a pessoa termina (o Certificado). Contorno e cor de aviso, com o recado de por onde começar.
export function QuadroMenu({ to, rotulo, icone: Icone, imagem, ativo, compacto, passageira, aoTocar, className }: {
  to: string; rotulo: string; icone: LucideIcon; imagem: string; ativo?: boolean; compacto?: boolean; passageira?: boolean; aoTocar?: () => void; className?: string;
}) {
  const nome = passageira ? `${rotulo}, comece por aqui` : rotulo;
  return (
    <Link to={to} onClick={aoTocar} aria-current={ativo ? "page" : undefined} aria-label={compacto ? nome : undefined} title={compacto ? nome : undefined}
      className={cn("group pressionavel relative isolate flex min-h-[3.5rem] items-center gap-3 rounded-[16px] text-[0.9375rem] font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        compacto ? "justify-center" : "px-4", ativo && "font-semibold", passageira && "border-2 border-dashed border-warning/60 bg-warning/[0.06] hover:bg-warning/10", className)}>
      {!passageira && <FundoVidro imagem={imagem} ativo={ativo} />}
      <Icone className={cn("size-5 shrink-0", passageira ? "text-warning" : ativo ? "text-menta-400" : "text-foreground/70")} strokeWidth={ativo ? 2.4 : 2} aria-hidden />
      {!compacto && (
        <span className="min-w-0">
          <span className="block truncate">{rotulo}</span>
          {passageira && <span className="block text-xs font-medium text-warning">Comece por aqui</span>}
        </span>
      )}
    </Link>
  );
}

// Banner de largura inteira no topo da tela (27/12/2026): uma mensagem só, com a foto em cores do lado direito.
export function Banner({ foto, titulo, texto, acao, className }: { foto: string; titulo: ReactNode; texto: string; acao?: { rotulo: string; to: string }; className?: string }) {
  return (
    <section className={cn("relative isolate overflow-hidden rounded-[28px] bg-verde-wise text-puro", className)}>
      <img src={foto} alt="" decoding="async" className="absolute inset-y-0 right-0 -z-10 h-full w-full object-cover opacity-30 [mask-image:linear-gradient(90deg,transparent,black_85%)] sm:w-[64%] sm:opacity-100 sm:[mask-image:linear-gradient(90deg,transparent,black_62%)]" />
      <span aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(70%_130%_at_0%_100%,rgb(var(--wise-500)/0.28),transparent_70%)]" />
      <div className="flex min-h-[13rem] flex-col justify-center p-6 sm:min-h-[15rem] sm:max-w-[36rem] sm:p-10">
        <h2 className="text-balance font-display text-[1.75rem] font-bold leading-[1.08] tracking-[-0.026em] sm:text-[2.375rem]">{titulo}</h2>
        <p className="mt-3 max-w-[42ch] text-[0.9375rem] leading-relaxed text-puro/85 sm:text-base">{texto}</p>
        {acao && <Link to={acao.to} className="pressionavel mt-5 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full bg-puro/15 px-5 text-[0.9375rem] font-semibold backdrop-blur-md transition-colors hover:bg-puro/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-puro">{acao.rotulo}<ChevronRight className="size-4" aria-hidden /></Link>}
      </div>
    </section>
  );
}
