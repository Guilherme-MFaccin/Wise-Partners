import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState, type ComponentProps, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { EntendaTela } from "@/components/kit/EntendaTela";
import { Banner } from "@/components/kit/Quadro";
import { telaDe, type Publico } from "@/lib/telas";
import { cn } from "@/lib/utils";

// O topo de toda tela das áreas logadas (01/2027), na mesma ordem em qualquer perfil: primeiro o banner, depois as abas da seção e os
// recados, e só então o título. O banner sai de src/lib/telas.ts pelo endereço, então nenhuma tela fica sem ele, nem enquanto carrega.
// O "i" fica sempre no mesmo canto, no alto à direita, e abre a explicação daquela tela (src/components/entenda).
type Topo = { alvo: HTMLElement | null; ocupar: () => () => void; esconderNoCelular: (v: boolean) => void };
const ContextoTopo = createContext<Topo | null>(null);

export function TopoDaTela({ publico, abas, children }: { publico: Publico; abas?: ReactNode; children: ReactNode }) {
  const { pathname } = useLocation();
  const [alvo, setAlvo] = useState<HTMLElement | null>(null);
  const [ocupantes, setOcupantes] = useState(0);
  const [semNoCelular, esconderNoCelular] = useState(false);
  const ocupar = useCallback(() => { setOcupantes((n) => n + 1); return () => setOcupantes((n) => n - 1); }, []);
  const valor = useMemo(() => ({ alvo, ocupar, esconderNoCelular }), [alvo, ocupar]);
  const tela = telaDe(publico, pathname);
  const temBanner = ocupantes > 0 || !!tela?.banner;
  return (
    <ContextoTopo.Provider value={valor}>
      {tela && (
        <div data-banner={temBanner || undefined} className={cn("relative z-[1] print:hidden", temBanner ? "mb-6 sm:mb-8" : "z-[31] h-0", semNoCelular && "max-md:hidden")}>
          <div ref={setAlvo} className="contents" />
          {ocupantes === 0 && tela.banner && <Banner key={tela.nome} baixo={publico === "wise"} {...tela.banner} />}
          <EntendaTela tela={tela} publico={publico} sobreFoto={temBanner} className={temBanner ? "absolute right-3 top-3 sm:right-4 sm:top-4" : "absolute right-0 top-0"} />
        </div>
      )}
      {abas}
      <div id="tela" tabIndex={-1} className="scroll-mt-20 outline-none">{children}</div>
    </ContextoTopo.Provider>
  );
}

/** Troca o banner da tela aberta por outro, no mesmo lugar: o topo. Fora das áreas logadas, aparece onde foi posto */
export function NoTopo({ children }: { children: ReactNode }) {
  const topo = useContext(ContextoTopo);
  const ocupar = topo?.ocupar;
  useLayoutEffect(() => ocupar?.(), [ocupar]);
  if (!topo) return <>{children}</>;
  return topo.alvo ? createPortal(children, topo.alvo) : null;
}

/** O banner da tela com o número ou a situação de quem está vendo */
export const BannerDaTela = (props: ComponentProps<typeof Banner>) => <NoTopo><Banner {...props} /></NoTopo>;

/** No celular, uma conversa aberta ocupa a tela inteira e o topo sai do caminho */
export function useSemBannerNoCelular(sem: boolean) {
  const esconder = useContext(ContextoTopo)?.esconderNoCelular;
  useLayoutEffect(() => { esconder?.(sem); return () => esconder?.(false); }, [esconder, sem]);
}
