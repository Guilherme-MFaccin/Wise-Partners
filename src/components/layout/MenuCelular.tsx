import { useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { LayoutGrid, LogOut, UserCircle, type LucideIcon } from "lucide-react";
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Folha } from "@/components/kit/Folha";
import { localizar, type SecaoNav } from "@/lib/navegacao";
import { cn } from "@/lib/utils";

// O menu no celular, igual em todas as áreas logadas (24/12/2026): a barra de baixo tem as primeiras seções, com nome, e o botão Menu puxa a
// folha com todas, a conta e o sair. Quem usa põe a classe `com-barra` no layout, que reserva o espaço da barra (--barra-app, src/index.css).
// extra: o contador da seção. item: um desenho próprio para cada seção na folha (o parceiro usa os quadros com foto).
const NA_BARRA = 4;
type Secao = Omit<SecaoNav, "abas"> & { abas: SecaoNav["abas"]; passageira?: boolean };
const foco = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const linha = cn("pressionavel flex min-h-12 items-center gap-2.5 rounded-[14px] border border-border px-3.5 text-[0.9375rem] font-medium", foco);

function Botao({ icone: Icone, rotulo, ativa, passageira, extra }: { icone: LucideIcon; rotulo: string; ativa: boolean; passageira?: boolean; extra?: ReactNode }) {
  return (
    <>
      <span className={cn("relative grid h-8 w-12 place-items-center rounded-full baixa:h-7 baixa:w-7 baixa:max-[479px]:hidden", ativa && "bg-foreground/10")}>
        <Icone className="size-5" strokeWidth={ativa ? 2.4 : 2} aria-hidden />
        {extra && <span className="absolute -right-0.5 -top-1">{extra}</span>}
      </span>
      <span className="max-w-full truncate">{rotulo}</span>{passageira && <span className="sr-only">, comece por aqui</span>}
    </>
  );
}
const classeBotao = (ativa: boolean) => cn("pressionavel flex min-h-14 w-full flex-col items-center justify-end gap-1 rounded-[14px] pb-1.5 pt-1 text-[0.6875rem] font-medium leading-none max-[359px]:text-[0.625rem] max-[359px]:tracking-tight baixa:min-h-11 baixa:flex-row baixa:justify-center baixa:gap-1.5 baixa:py-0 baixa:text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
  ativa ? "text-foreground" : "text-muted-foreground");

export function MenuCelular<S extends Secao>({ secoes, conta, aoSair, extra, item }: {
  secoes: S[]; conta: string; aoSair: () => void; extra?: (s: S) => ReactNode; item?: (s: S, ativa: boolean, fechar: () => void) => ReactNode;
}) {
  const { pathname } = useLocation();
  const [aberto, setAberto] = useState(false);
  const atual = localizar(secoes, pathname);
  const secao = atual ? secoes[atual.secao] : undefined;
  const naBarra = secoes.slice(0, NA_BARRA);
  const foraDaBarra = !!secao && !naBarra.includes(secao);
  const fechar = () => setAberto(false);
  return (
    <>
      <nav aria-label="Principal" className="material-barra borda-material fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)] lg:hidden print:hidden">
        <ul className="mx-auto flex h-[4.25rem] max-w-lg items-center px-1 baixa:h-11 baixa:max-w-3xl">
          {naBarra.map((s) => {
            const ativa = s === secao;
            return (
              <li key={s.id} className="min-w-0 flex-1">
                <Link to={s.abas[0].to} aria-current={ativa ? "page" : undefined} className={classeBotao(ativa)}>
                  <Botao icone={s.icone} rotulo={s.curto ?? s.rotulo} ativa={ativa} passageira={s.passageira} extra={extra?.(s)} />
                </Link>
              </li>
            );
          })}
          <li className="min-w-0 flex-1">
            <button type="button" onClick={() => setAberto(true)} aria-haspopup="dialog" aria-expanded={aberto} className={classeBotao(foraDaBarra)}>
              <Botao icone={LayoutGrid} rotulo="Menu" ativa={foraDaBarra} />
            </button>
          </li>
        </ul>
      </nav>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <Folha className="gap-4">
          <DialogTitle>Menu</DialogTitle>
          <DialogDescription className="sr-only">Todas as partes do portal</DialogDescription>
          <ul className="grid grid-cols-2 gap-2.5">
            {secoes.map((s) => (
              <li key={s.id}>
                {item ? item(s, s === secao, fechar) : (
                  <Link to={s.abas[0].to} onClick={fechar} aria-current={s === secao ? "page" : undefined}
                    className={cn("pressionavel flex min-h-[4.25rem] items-center gap-3 rounded-[16px] px-3.5 text-[0.9375rem] font-medium leading-tight", foco,
                      s === secao ? "bg-menta-500/[0.14] font-semibold" : "bg-foreground/[0.05]")}>
                    <s.icone className={cn("size-5 shrink-0", s === secao ? "text-menta-400" : "text-foreground/70")} aria-hidden />
                    <span className="min-w-0 flex-1">{s.rotulo}</span>
                    {extra?.(s)}
                  </Link>
                )}
              </li>
            ))}
          </ul>
          <div className="grid grid-cols-2 gap-2.5">
            <Link to={conta} onClick={fechar} className={linha}><UserCircle className="size-5 shrink-0 text-muted-foreground" aria-hidden /> Minha conta</Link>
            <button type="button" onClick={aoSair} className={linha}><LogOut className="size-5 shrink-0 text-muted-foreground" aria-hidden /> Sair</button>
          </div>
        </Folha>
      </Dialog>
    </>
  );
}
