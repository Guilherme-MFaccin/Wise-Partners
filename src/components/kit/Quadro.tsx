import { useId, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ChevronRight, type LucideIcon } from "lucide-react";
import { BotaoI } from "@/components/kit/BotaoI";
import { cn } from "@/lib/utils";

// A foto de cada item do menu (public/menu). Quem não está aqui tem uma foto com o próprio nome
const FOTO: Record<string, string> = { formacao: "curso", catalogo: "comunidade", oportunidades: "indicar", parceria: "termos", "ser-parceiro": "indicar", "minha-parceria": "termos", hub: "empresa", consultoria: "diagnostico", "base-ativa": "plano", guia: "curso" };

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
// sobre: o que é aquela parte do portal, no "i" do quadro (recolhido, vai na dica do navegador). O "i" fica fora do link, no mesmo canto em todos.
// passageira: por onde começar, os Termos até o aceite e a Formação até a prova. O quadro é igual aos outros; muda só a linha de baixo, que diz por onde começar.
export function QuadroMenu({ to, rotulo, icone: Icone, imagem, ativo, compacto, passageira, extra, sobre, aoTocar, className }: {
  to: string; rotulo: string; icone: LucideIcon; imagem: string; ativo?: boolean; compacto?: boolean; passageira?: boolean; extra?: ReactNode; sobre?: string; aoTocar?: () => void; className?: string;
}) {
  const nome = passageira ? `${rotulo}, comece por aqui` : rotulo;
  const quadro = (
    <Link to={to} onClick={aoTocar} aria-current={ativo ? "page" : undefined} aria-label={compacto ? nome : undefined} title={compacto ? (sobre ? `${nome}. ${sobre}` : nome) : undefined}
      className={cn("group pressionavel relative isolate flex min-h-[3.5rem] items-center gap-3 rounded-[16px] text-[0.9375rem] font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        compacto ? "justify-center" : "px-4", sobre && !compacto && "pr-9", ativo && "font-semibold", className)}>
      <FundoVidro imagem={imagem} ativo={ativo} />
      <Icone className={cn("size-5 shrink-0", ativo ? "text-menta-400" : "text-foreground/70")} strokeWidth={ativo ? 2.4 : 2} aria-hidden />
      {!compacto && (
        <span className="min-w-0">
          <span className="line-clamp-2 text-balance leading-tight">{rotulo}</span>
          {passageira && <span className="block text-xs font-medium text-muted-foreground">Comece por aqui</span>}
        </span>
      )}
      {extra && <span className={compacto ? "absolute right-1 top-1" : "ml-auto shrink-0"}>{extra}</span>}
    </Link>
  );
  if (!sobre || compacto) return quadro;
  return (
    <div className="relative">
      {quadro}
      <span className="absolute right-1.5 top-1.5"><BotaoI sobre={rotulo} lado="right"><p className="font-semibold">{rotulo}</p><p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted-foreground">{sobre}</p></BotaoI></span>
    </div>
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

// Desce até uma parte da tela aberta e leva o foco junto
export function irPara(id: string) {
  const alvo = document.getElementById(id);
  if (!alvo) return;
  const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  alvo.scrollIntoView({ block: "start", behavior: calmo ? "auto" : "smooth" });
  alvo.focus({ preventScroll: true });
}

export const classeBotaoBanner = "pressionavel inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full bg-puro/15 px-5 text-[0.9375rem] font-semibold backdrop-blur-md transition-colors hover:bg-puro/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-puro";

// O banner que abre toda tela (27/12/2026; acima do título e de tudo desde 01/2027): uma mensagem só e uma ação, com a foto em cores do lado
// direito. O texto de cada tela está em src/lib/telas.ts e quem desenha é o layout (TopoDaTela). acao.to com "#" desce até a parte da tela.
// destaque: o botão no verde cheio, para o passo que abre todos os outros (os termos).
// baixo: nas telas de trabalho do time da Wise, para o conteúdo aparecer sem rolar.
export function Banner({ foto, titulo, texto, acao, id, baixo, destaque, className, children }: {
  foto: string; titulo: ReactNode; texto: ReactNode; acao?: { rotulo: string; to: string }; id?: string; baixo?: boolean; destaque?: boolean; className?: string; children?: ReactNode;
}) {
  const proprio = useId();
  const nome = id ?? proprio;
  const classeAcao = cn(classeBotaoBanner, "mt-5", destaque && "min-h-12 bg-primary px-6 text-base text-primary-foreground hover:bg-primary/90");
  const conteudoAcao = acao && <>{acao.rotulo}{acao.to.startsWith("#") ? <ArrowDown className="size-4" aria-hidden /> : <ChevronRight className="size-4" aria-hidden />}</>;
  return (
    <section aria-labelledby={nome} className={cn("relative isolate overflow-hidden rounded-[28px] text-puro", className)}>
      <FundoBanner foto={foto} />
      <div className={cn("flex min-h-[13rem] flex-col justify-center p-6 sm:max-w-[36rem]", baixo ? "sm:min-h-[12rem] sm:px-10 sm:py-7" : "sm:min-h-[15rem] sm:p-10")}>
        <p id={nome} tabIndex={id ? -1 : undefined} className={cn("text-balance pr-9 font-display text-[1.75rem] font-bold leading-[1.08] tracking-[-0.026em] outline-none sm:pr-0", baixo ? "sm:text-[2rem]" : "sm:text-[2.375rem]")}>{titulo}</p>
        <p className={cn("mt-3 max-w-[46ch] text-[0.9375rem] leading-relaxed text-puro/85", !baixo && "sm:text-base")}>{texto}</p>
        {acao && (acao.to.startsWith("#")
          ? <button type="button" onClick={() => irPara(acao.to.slice(1))} className={classeAcao}>{conteudoAcao}</button>
          : <Link to={acao.to} className={classeAcao}>{conteudoAcao}</Link>)}
        {children}
      </div>
    </section>
  );
}
