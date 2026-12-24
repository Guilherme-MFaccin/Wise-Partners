import { useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { type LucideIcon, ChevronLeft, ClipboardList, FileText, LayoutGrid, LogOut, MessageCircleQuestion, PanelLeftClose, PanelLeftOpen, UserCircle } from "lucide-react";
import { PainelAvisos } from "@/components/comum/PainelAvisos";
import { AvisoSenhaProvisoria } from "@/components/conta/AvisoSenhaProvisoria";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { BarraAbas, PularParaConteudo, useTrocaDeTela } from "@/components/layout/Navegacao";
import { Logo } from "@/components/comum/Logo";
import { Folha } from "@/components/kit/Folha";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { QuadroMenu } from "@/components/kit/Quadro";
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useMomento } from "@/components/app-parceiro/momento";
import { useRfpPortal } from "@/components/rfp/funil";
import { colunaFornecedor } from "@/components/rfp/trilha";
import { useAuth } from "@/hooks/useAuth";
import { useRolou } from "@/hooks/useRolou";
import { SECOES_PARCEIRO, localizar, type SecaoApp } from "@/lib/navegacao";
import { cn } from "@/lib/utils";

// Área do parceiro do programa. O menu traz só o que serve agora (26/12/2026, useMomento), em quadros claros e translúcidos com uma foto do assunto
// (27/12/2026). No computador fica na lateral e recolhe para uma coluna de ícones; no celular, a barra de baixo tem o que é do dia a
// dia e o botão Menu puxa a folha com todos os quadros. As telas de dentro têm o botão Voltar.
const CHAVE_MENU = "wp-menu-parceiro";
const NA_BARRA = 4;

const FORMACAO = SECOES_PARCEIRO.filter((s) => s.id === "formacao");
const NENHUMA: SecaoApp[] = [];

// O que espera uma resposta do parceiro, em cima da primeira tela. Sem nada esperando, não aparece nada.
function Pendencias({ momento }: { momento: ReturnType<typeof useMomento> }) {
  // Só o convite que ainda não teve conversa pede alguma coisa; o resto está no quadro da aba RFP
  const convites = useRfpPortal().data?.como_fornecedor.filter((p) => colunaFornecedor(p.minha, p.etapa) === "convite") ?? [];
  const esperam = momento.clientesQ.data?.clientes.filter((c) => c.precisa) ?? [];
  const termos = !!momento.termosQ.data?.nova_versao;
  if (!esperam.length && !termos && !convites.length) return null;
  return (
    <GrupoLinhas className="relative z-[1] mb-6">
      {esperam.length > 0 && <Linha icone={MessageCircleQuestion} titulo={esperam.length === 1 ? `${esperam[0].cliente} espera uma resposta sua` : `${esperam.length} clientes esperam uma resposta sua`}
        to={esperam.length === 1 ? `/parceiro/clientes/${esperam[0].id}` : "/parceiro/clientes"} />}
      {convites.length > 0 && <Linha icone={ClipboardList} titulo={convites.length === 1 ? `Convite novo de RFP: ${convites[0].cliente}` : `${convites.length} convites novos de RFP`} detalhe="Veja o que o cliente precisa"
        to={convites.length === 1 ? `/parceiro/rfp/${convites[0].id}` : "/parceiro/rfp"} />}
      {termos && <Linha icone={FileText} titulo="Os termos têm uma versão nova" detalhe="Leia e aceite quando puder" to="/parceiro/contrato" />}
    </GrupoLinhas>
  );
}

const classeBarra = (ativa: boolean) => cn("pressionavel flex min-h-14 w-full flex-col items-center justify-end gap-1 rounded-[14px] pb-1.5 pt-1 text-[0.6875rem] font-medium leading-none baixa:min-h-11 baixa:flex-row baixa:justify-center baixa:gap-1.5 baixa:py-0 baixa:text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
  ativa ? "text-foreground" : "text-muted-foreground");
function MioloBarra({ icone: Icone, rotulo, ativa, passageira }: { icone: LucideIcon; rotulo: string; ativa: boolean; passageira?: boolean }) {
  return (
    <>
      <span className={cn("grid h-8 w-12 place-items-center rounded-full baixa:h-7 baixa:w-7 baixa:max-[479px]:hidden", ativa && "bg-foreground/10", passageira && "text-warning ring-1 ring-inset ring-warning/60")}>
        <Icone className="size-5" strokeWidth={ativa ? 2.4 : 2} aria-hidden />
      </span>
      {rotulo}{passageira && <span className="sr-only">, comece por aqui</span>}
    </>
  );
}

export function AppParceiro() {
  const { perfil, sair } = useAuth();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const momento = useMomento();
  const secoes = momento.carregando ? NENHUMA : momento.secoes;
  const rolou = useRolou();
  const [aberto, setAberto] = useState(false);
  const [recolhido, setRecolhido] = useState(() => { try { return localStorage.getItem(CHAVE_MENU) === "recolhido"; } catch { return false; } });
  function alternar() {
    setRecolhido(!recolhido);
    try { localStorage.setItem(CHAVE_MENU, recolhido ? "aberto" : "recolhido"); } catch { /* sem armazenamento, vale até fechar a página */ }
  }
  const { conteudo, anuncio } = useTrocaDeTela(secoes);
  const atual = localizar(secoes, pathname);
  const secao = atual ? secoes[atual.secao] : undefined;
  // Tela de dentro (Regras, Termos, Comunidade...): volta para a tela do menu. As que ficam um nível abaixo já têm o próprio Voltar
  const dentro = !!secao && secao.abas[0].to !== pathname
    && (secao.abas.some((a) => a.to === pathname) || /^\/parceiro\/(clientes|rfp)\//.test(pathname));
  // Os quadros usam a tela inteira; o resto fica na largura de leitura
  const largura = /^\/parceiro\/(clientes|rfp)\/?$/.test(pathname) ? "max-w-[92rem]" : "max-w-5xl";
  const volta = dentro ? secao!.abas[0] : null;
  const sairDaConta = async () => { await sair(); navigate("/login"); };
  const naBarra = secoes.slice(0, NA_BARRA);
  const foraDaBarra = !!secao && !naBarra.includes(secao);
  const classeVoltar = "pressionavel -ml-2 inline-flex min-h-11 items-center gap-1 rounded-full pl-1 pr-3 text-[0.9375rem] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className={cn("app-parceiro min-h-dvh lg:grid print:block", recolhido ? "lg:grid-cols-[92px_1fr]" : "lg:grid-cols-[264px_1fr]")}>
      <PularParaConteudo anuncio={anuncio} />

      <aside className="material-lateral borda-material sticky top-0 hidden h-dvh flex-col border-r p-4 lg:flex print:!hidden">
        <div className={cn("mb-5 flex items-center gap-2", recolhido ? "justify-center" : "justify-between")}>
          {!recolhido && <Link to="/parceiro" aria-label="Wise Partners, primeira tela" className="block w-fit rounded-[8px] px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Logo /></Link>}
          <button type="button" onClick={alternar} aria-expanded={!recolhido} aria-controls="menu-lateral" aria-label={recolhido ? "Abrir o menu" : "Recolher o menu"} title={recolhido ? "Abrir o menu" : "Recolher o menu"}
            className="pressionavel grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {recolhido ? <PanelLeftOpen className="size-5" aria-hidden /> : <PanelLeftClose className="size-5" aria-hidden />}
          </button>
        </div>
        <nav id="menu-lateral" aria-label="Principal" className="-m-1 min-h-0 flex-1 overflow-y-auto p-1">
          <ul className="space-y-2">
            {secoes.map((s) => <li key={s.id}><QuadroMenu to={s.abas[0].to} rotulo={s.rotulo} icone={s.icone} imagem={s.id} ativo={s.id === secao?.id} compacto={recolhido} passageira={s.passageira} /></li>)}
          </ul>
        </nav>
        <div className="borda-material mt-3 border-t pt-3">
          <Link to="/parceiro/conta" aria-label={recolhido ? "Minha conta" : undefined} title={recolhido ? "Minha conta" : undefined}
            className={cn("pressionavel flex min-h-11 items-center gap-2.5 rounded-[12px] px-2 py-1.5 hover:bg-foreground/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", recolhido && "justify-center")}>
            {perfil?.foto_caminho ? <AvatarEmpresa nome={perfil.nome ?? ""} caminho={perfil.foto_caminho} tamanho="sm" />
              : <UserCircle className="size-6 shrink-0 text-muted-foreground" aria-hidden />}
            {!recolhido && (
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{perfil?.nome}</span>
                <span className="block text-xs text-muted-foreground">Minha conta</span>
              </span>
            )}
          </Link>
          <button type="button" onClick={sairDaConta} aria-label={recolhido ? "Sair" : undefined} title={recolhido ? "Sair" : undefined}
            className={cn("pressionavel mt-1 flex min-h-11 w-full items-center gap-3 rounded-[12px] px-3 text-sm font-medium text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", recolhido && "justify-center")}>
            <LogOut className="size-4" aria-hidden /> {!recolhido && "Sair"}
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className={cn("sticky top-0 z-30 border-b pb-2 pt-[calc(0.5rem+env(safe-area-inset-top,0px))] transition-colors duration-200 baixa:static baixa:pb-0 baixa:pt-[env(safe-area-inset-top,0px)] print:hidden", rolou ? "material-barra borda-material" : "border-transparent")}>
          <div className={cn("lados-seguros mx-auto flex w-full items-center justify-between gap-2", largura)}>
          {volta ? (
            <Link to={volta.to} className={classeVoltar}>
              <ChevronLeft className="size-5" aria-hidden /> {volta.rotulo}
            </Link>
          ) : <span className="lg:invisible"><Logo /></span>}
          <PainelAvisos comunicados="/parceiro/comunicados" />
          </div>
        </header>
        <AvisoSenhaProvisoria />
        <main id="conteudo" ref={conteudo} tabIndex={-1} className={cn("lados-seguros mx-auto w-full pb-[calc(var(--barra-app)+2rem)] pt-3 outline-none lg:pb-12 print:pb-0", largura)}>
          {/* Aulas, Método e Ferramentas são três visões do mesmo lugar: as únicas abas que ficaram */}
          <div className="print:hidden"><BarraAbas secoes={FORMACAO} /></div>
          {pathname === momento.inicio && !search && !momento.carregando && <Pendencias momento={momento} />}
          <Outlet />
        </main>
      </div>

      <nav aria-label="Principal" className="material-barra borda-material fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)] lg:hidden print:hidden">
        <ul className="mx-auto flex h-[4.25rem] max-w-lg items-center px-1 baixa:h-11 baixa:max-w-3xl">
          {naBarra.map((s) => {
            const ativa = s.id === secao?.id;
            return <li key={s.id} className="min-w-0 flex-1"><Link to={s.abas[0].to} aria-current={ativa ? "page" : undefined} className={classeBarra(ativa)}><MioloBarra icone={s.icone} rotulo={s.rotulo} ativa={ativa} passageira={s.passageira} /></Link></li>;
          })}
          {secoes.length > 0 && (
            <li className="min-w-0 flex-1">
              <button type="button" onClick={() => setAberto(true)} aria-haspopup="dialog" aria-expanded={aberto} className={classeBarra(foraDaBarra)}><MioloBarra icone={LayoutGrid} rotulo="Menu" ativa={foraDaBarra} /></button>
            </li>
          )}
        </ul>
      </nav>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <Folha className="gap-4">
          <DialogTitle>Menu</DialogTitle>
          <DialogDescription className="sr-only">Todas as partes do portal</DialogDescription>
          <ul className="grid grid-cols-2 gap-2.5">
            {secoes.map((s) => <li key={s.id}><QuadroMenu to={s.abas[0].to} rotulo={s.rotulo} icone={s.icone} imagem={s.id} ativo={s.id === secao?.id} passageira={s.passageira} aoTocar={() => setAberto(false)} className="min-h-[4.75rem] px-3.5" /></li>)}
          </ul>
          <div className="grid grid-cols-2 gap-2.5">
            <Link to="/parceiro/conta" onClick={() => setAberto(false)} className="pressionavel flex min-h-12 items-center gap-2.5 rounded-[14px] border border-border px-3.5 text-[0.9375rem] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><UserCircle className="size-5 shrink-0 text-muted-foreground" aria-hidden /> Minha conta</Link>
            <button type="button" onClick={sairDaConta} className="pressionavel flex min-h-12 items-center gap-2.5 rounded-[14px] border border-border px-3.5 text-[0.9375rem] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><LogOut className="size-5 shrink-0 text-muted-foreground" aria-hidden /> Sair</button>
          </div>
        </Folha>
      </Dialog>
    </div>
  );
}
