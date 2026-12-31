import { useEffect, useId, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronDown, LogOut, PanelLeftClose, PanelLeftOpen, UserCircle } from "lucide-react";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { QuadroMenu } from "@/components/kit/Quadro";
import { emBlocos, localizar, type SecaoNav } from "@/lib/navegacao";
import { noMenu, type Publico } from "@/lib/telas";
import { cn } from "@/lib/utils";

// O menu do computador, igual em todas as áreas logadas (26/12/2026: parceiro, empresa cliente e time da Wise). Quadros com foto,
// recolhe para uma coluna de ícones e guarda a escolha neste navegador. No celular, o mesmo desenho está na folha do MenuCelular.
const CHAVE_MENU = "wp-menu-parceiro";

export function useMenuRecolhido() {
  const [recolhido, setRecolhido] = useState(() => { try { return localStorage.getItem(CHAVE_MENU) === "recolhido"; } catch { return false; } });
  function alternar() {
    setRecolhido(!recolhido);
    try { localStorage.setItem(CHAVE_MENU, recolhido ? "aberto" : "recolhido"); } catch { /* sem armazenamento, vale até fechar a página */ }
  }
  return { recolhido, alternar, colunas: recolhido ? "lg:grid-cols-[92px_minmax(0,1fr)]" : "lg:grid-cols-[264px_minmax(0,1fr)]" };
}

type Secao = SecaoNav & { passageira?: boolean };

export function MenuLateral<S extends Secao>({ publico, secoes, topo, acao, extra, conta, nome, detalhe = "Minha conta", foto, aoSair, recolhido, alternar }: {
  publico: Publico; secoes: S[]; topo: ReactNode; acao?: ReactNode; extra?: (s: S) => ReactNode; conta: string; nome?: string | null; detalhe?: string; foto?: string | null;
  aoSair: () => void; recolhido: boolean; alternar: () => void;
}) {
  const { pathname } = useLocation();
  const atual = localizar(secoes, pathname);
  const rotuloBotao = recolhido ? "Abrir o menu" : "Recolher o menu";
  const foco = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <aside className="material-lateral borda-material sticky top-0 hidden h-[calc(100dvh-var(--faixa-ver-como,0px))] flex-col border-r p-4 lg:flex print:!hidden">
      <div className={cn("mb-5 flex items-center gap-2", recolhido ? "justify-center" : "justify-between")}>
        {!recolhido && <div className="min-w-0 flex-1">{topo}</div>}
        <button type="button" onClick={alternar} aria-expanded={!recolhido} aria-controls="menu-lateral" aria-label={rotuloBotao} title={rotuloBotao}
          className={cn("pressionavel grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground", foco)}>
          {recolhido ? <PanelLeftOpen className="size-5" aria-hidden /> : <PanelLeftClose className="size-5" aria-hidden />}
        </button>
      </div>
      {acao && <div className={cn("mb-4", recolhido && "flex justify-center")}>{acao}</div>}
      <nav id="menu-lateral" aria-label="Principal" className="-m-1 min-h-0 flex-1 overflow-y-auto p-1">
        <ul className="space-y-2">
          {emBlocos(secoes).map((b) => {
            const itens = b.secoes.map((s) => (
              <li key={s.id}>
                <QuadroMenu to={s.abas[0].to} rotulo={s.rotulo} icone={s.icone} imagem={s.id} ativo={secoes[atual?.secao ?? -1] === s} compacto={recolhido} passageira={s.passageira} extra={extra?.(s)} sobre={noMenu(publico, s.id)} />
              </li>
            ));
            if (!b.grupo) return itens;
            if (recolhido) return <li key={b.grupo} className="borda-material border-y py-2"><ul aria-label={b.grupo} className="space-y-2">{itens}</ul></li>;
            return <Grupo key={b.grupo} nome={b.grupo} partes={b.secoes.map((s) => s.rotulo)} dentro={!!atual && b.secoes.includes(secoes[atual.secao])} avisa={b.secoes.some((s) => !!extra?.(s))}>{itens}</Grupo>;
          })}
        </ul>
      </nav>
      <div className="borda-material mt-3 border-t pt-3">
        <Link to={conta} aria-label={recolhido ? "Minha conta" : undefined} title={recolhido ? "Minha conta" : undefined}
          className={cn("pressionavel flex min-h-11 items-center gap-2.5 rounded-[12px] px-2 py-1.5 hover:bg-foreground/[0.04]", foco, recolhido && "justify-center")}>
          {foto ? <AvatarEmpresa nome={nome ?? ""} caminho={foto} tamanho="sm" /> : <UserCircle className="size-6 shrink-0 text-muted-foreground" aria-hidden />}
          {!recolhido && (
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{nome}</span>
              <span className="block truncate text-xs text-muted-foreground">{detalhe}</span>
            </span>
          )}
        </Link>
        <button type="button" onClick={aoSair} aria-label={recolhido ? "Sair" : undefined} title={recolhido ? "Sair" : undefined}
          className={cn("pressionavel mt-1 flex min-h-11 w-full items-center gap-3 rounded-[12px] px-3 text-sm font-medium text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground", foco, recolhido && "justify-center")}>
          <LogOut className="size-4" aria-hidden /> {!recolhido && "Sair"}
        </button>
      </div>
    </aside>
  );
}

// Uma parte do portal que abre e fecha (31/12/2026: o Wise Partners, para quem também tem uma consultoria). Fechada, diz o que tem dentro; abre
// sozinha quando a pessoa está em uma tela dela, e a escolha fica guardada neste navegador
const CHAVE_GRUPO = "wp-menu-grupo";
function Grupo({ nome, partes, dentro, avisa, children }: { nome: string; partes: string[]; dentro: boolean; avisa: boolean; children: ReactNode }) {
  const id = useId();
  const [aberto, setAberto] = useState(() => { try { return dentro || localStorage.getItem(CHAVE_GRUPO) === "aberto"; } catch { return dentro; } });
  useEffect(() => { if (dentro) setAberto(true); }, [dentro]);
  function alternar() {
    setAberto(!aberto);
    try { localStorage.setItem(CHAVE_GRUPO, aberto ? "fechado" : "aberto"); } catch { /* sem armazenamento, vale até fechar a página */ }
  }
  return (
    <li className="borda-material border-y py-2">
      <button type="button" onClick={alternar} aria-expanded={aberto} aria-controls={id}
        className="pressionavel flex min-h-14 w-full items-center gap-3 rounded-[16px] px-4 py-2 text-left hover:bg-foreground/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="min-w-0 flex-1">
          <span className="block text-[0.9375rem] font-semibold">{nome}</span>
          {!aberto && <span className="line-clamp-2 text-xs leading-snug text-muted-foreground">{partes.slice(0, 3).join(", ")}{partes.length > 3 ? ` e mais ${partes.length - 3}` : ""}</span>}
        </span>
        {avisa && !aberto && <span className="size-2.5 shrink-0 rounded-full bg-menta-500"><span className="sr-only">Tem novidade aqui dentro</span></span>}
        <ChevronDown className={cn("size-5 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none", aberto && "rotate-180")} aria-hidden />
      </button>
      <ul id={id} hidden={!aberto} className="mt-2 space-y-2">{children}</ul>
    </li>
  );
}
