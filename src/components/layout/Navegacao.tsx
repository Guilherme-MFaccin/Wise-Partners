import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { casaAba, localizar, type Aba } from "@/lib/navegacao";
import { useTituloTela } from "@/lib/tituloTela";
import { cn } from "@/lib/utils";

type Secao<A extends Aba> = { id: string; rotulo: string; icone: LucideIcon; abas: A[] };

// Só as seções com ao menos uma aba visível, e só as abas visíveis
export function filtrarSecoes<A extends Aba, S extends Secao<A>>(secoes: S[], visivel: (a: A) => boolean): S[] {
  return secoes.map((s) => ({ ...s, abas: s.abas.filter(visivel) })).filter((s) => s.abas.length > 0);
}

// Menu lateral: uma linha por seção. A seção ativa é a que contém a página atual.
export function MenuSecoes<A extends Aba>({ secoes, onNavegar, extra }: {
  secoes: Secao<A>[]; onNavegar?: () => void; extra?: (s: Secao<A>) => ReactNode;
}) {
  const { pathname } = useLocation();
  const atual = localizar(secoes, pathname);
  return (
    <nav aria-label="Seções" className="flex flex-col gap-0.5">
      {secoes.map((s, i) => {
        const ativa = atual?.secao === i;
        return (
          <Link key={s.id} to={s.abas[0].to} onClick={onNavegar} aria-current={ativa ? "page" : undefined}
            className={cn(
              "pressionavel flex min-h-10 items-center gap-3 rounded-[10px] px-3 py-2 text-sm font-medium text-neutro-300 transition-colors hover:bg-white/[0.06] hover:text-white",
              ativa && "bg-menta-500/[0.14] font-semibold text-menta-400 hover:bg-menta-500/[0.14] hover:text-menta-400",
            )}>
            <s.icone className="h-4 w-4 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1 truncate">{s.rotulo}</span>
            {extra?.(s)}
          </Link>
        );
      })}
    </nav>
  );
}

// Abas da seção atual, no topo do conteúdo. Some quando a seção tem uma aba só.
export function BarraAbas<A extends Aba>({ secoes, rotuloExtra }: { secoes: Secao<A>[]; rotuloExtra?: (a: A) => ReactNode }) {
  const { pathname } = useLocation();
  const atual = localizar(secoes, pathname);
  const ativaRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => { ativaRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" }); }, [pathname]);
  if (!atual) return null;
  const secao = secoes[atual.secao];
  if (secao.abas.length < 2) return null;
  return (
    <div className="-mx-4 mb-6 border-b border-white/[0.08] px-4 sm:-mx-6 sm:px-6">
      <nav aria-label={secao.rotulo} className="-mb-px flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {secao.abas.map((a) => {
          const ativa = a.to === atual.aba.to && casaAba(a, pathname) > 0;
          return (
            <Link key={a.to} to={a.to} ref={ativa ? ativaRef : undefined} aria-current={ativa ? "page" : undefined}
              className={cn(
                "flex min-h-11 shrink-0 items-center gap-2 border-b-2 border-transparent px-3 text-sm font-medium text-neutro-300 transition-colors hover:text-white",
                ativa && "border-menta-500 text-white",
              )}>
              {a.rotulo}
              {rotuloExtra?.(a)}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

// Telas fora do menu, para o título da aba do navegador
const TITULOS_FORA_DO_MENU: [string, string][] = [
  ["/conta", "Minha conta"], ["/notificacoes", "Notificações"], ["/comunicados", "Comunicados"],
];

// Troca de tela para quem usa teclado ou leitor de tela (23/12/2026): a aba do navegador leva o nome da tela, o foco vai para o
// conteúdo (antes voltava ao começo da página) e o nome da tela é anunciado. Devolve o que o layout precisa ligar.
export function useTrocaDeTela<A extends Aba>(secoes: Secao<A>[], produto = "Wise Partners") {
  const { pathname } = useLocation();
  const conteudo = useRef<HTMLElement>(null);
  const anterior = useRef(pathname);
  const [anuncio, setAnuncio] = useState("");
  const trocou = useRef(false);
  const tela = useTituloTela();
  const aba = localizar(secoes, pathname)?.aba;
  const doMenu = TITULOS_FORA_DO_MENU.find(([fim]) => pathname.endsWith(fim))?.[1] ?? aba?.rotulo;
  // Tela do menu leva o nome do menu; tela de dentro (um cliente, uma aula) leva o próprio título
  const nome = aba && aba.to !== pathname && tela ? tela : doMenu;
  useEffect(() => {
    const titulo = document.title;
    return () => { document.title = titulo; };
  }, []);
  useEffect(() => { document.title = nome ? `${nome} | ${produto}` : `Portal ${produto}`; }, [nome, produto]);
  useEffect(() => {
    if (anterior.current === pathname) return;
    anterior.current = pathname;
    trocou.current = true;
    conteudo.current?.focus({ preventScroll: true });
  }, [pathname]);
  // O nome pode chegar depois do endereço, com os dados da tela: o anúncio acompanha, sem mexer no foco
  useEffect(() => { if (trocou.current) setAnuncio(nome ?? ""); }, [nome, pathname]);
  return { conteudo, anuncio };
}

// Primeiro item do Tab: pula o menu e vai direto ao conteúdo. Só aparece com o foco do teclado.
export function PularParaConteudo({ anuncio }: { anuncio: string }) {
  return (
    <>
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-primary-foreground">
        Pular para o conteúdo
      </a>
      <p role="status" className="sr-only">{anuncio}</p>
    </>
  );
}
