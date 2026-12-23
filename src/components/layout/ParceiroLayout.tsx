import { useState } from "react";
import { Link, Outlet, useNavigate } from "react-router-dom";
import { LogOut, Menu, UserCircle } from "lucide-react";
import { PainelAvisos } from "@/components/comum/PainelAvisos";
import { useAuth } from "@/hooks/useAuth";
import { AvisoSenhaProvisoria } from "@/components/conta/AvisoSenhaProvisoria";
import { useNaoLidas } from "@/hooks/useNotificacoes";
import { LogoMarca, useMarcaDoPortal } from "@/components/layout/MarcaParceiro";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { useRolou } from "@/hooks/useRolou";
import { useMeuParceiro } from "@/components/portal/dados";
import { useComunicadosNaoLidos, usePlanoOnboarding } from "@/components/portal/dadosV2";
import { ORDEM_MEMBRO, SECOES_EMPRESA_HUB, SECOES_PARCEIRO, type AbaParceiro } from "@/lib/navegacao";
import { useAcessoHub, usePedidosAbertos } from "@/components/catalogo/dados";
import { BarraAbas, MenuSecoes, PularParaConteudo, filtrarSecoes, useTrocaDeTela } from "@/components/layout/Navegacao";
import { useTemRfp } from "@/components/rfp/funil";
import { AppParceiro } from "@/components/layout/AppParceiro";
import { Carregando } from "@/components/comum/Estados";

// Seções da área logada (src/lib/navegacao.ts), filtradas pelo acesso que o banco devolve (acesso_comunidade):
// parceiro do programa vê as suas seções; empresa sem parceria (cliente do grupo ou cadastrada) vê Catálogo, Indicar e Conhecer.
export function useSecoes() {
  const { perfil } = useAuth();
  const onboardingQ = usePlanoOnboarding();
  const parceiroQ = useMeuParceiro();
  const hub = useAcessoHub();
  const temRfp = !!useTemRfp().data;
  const temPlano = !!onboardingQ.data?.plano;
  const comercial = parceiroQ.data?.tipo_parceria === "comercial";
  const a = hub.data;
  const membro = !!a && !a.parceiroPrograma;
  const verHub = (x: AbaParceiro) => x.hub === "ver" ? true : x.hub === "ofertar" ? !!a?.ofertar : !!(a?.ver || a?.ofertar);
  const empresaHub = !!a?.cliente_hub;
  const comPlano = empresaHub || !!a?.tem_plano;
  const secoes = filtrarSecoes(SECOES_PARCEIRO, (x: AbaParceiro) => {
    if (x.rfp && !temRfp) return false;
    if (x.jornada) return empresaHub && !!a?.jornada;
    if (x.lideranca) return empresaHub && !!perfil?.is_responsavel_parceiro;
    if (x.livre) return true;
    if (empresaHub && x.to === "/parceiro") return true;
    if (x.plano) return comPlano;
    if (x.empresaHub) return empresaHub;
    if (x.hub) return verHub(x);
    if (x.indicar && !a?.indicar) return false;
    if (membro) return !!x.membro;
    return (!x.responsavel || !!perfil?.is_responsavel_parceiro) && (!x.onboarding || temPlano) && (!x.comercial || comercial);
  });
  if (empresaHub) return secoes.filter((x) => SECOES_EMPRESA_HUB.includes(x.id)).sort((x, y) => SECOES_EMPRESA_HUB.indexOf(x.id) - SECOES_EMPRESA_HUB.indexOf(y.id));
  if (!membro) return secoes;
  return [...secoes].sort((x, y) => ORDEM_MEMBRO.indexOf(x.id) - ORDEM_MEMBRO.indexOf(y.id));
}

function Contador({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-menta-500 px-1 text-xs font-bold tabular-nums text-primary-foreground" aria-label={`${n} novos`}>{n}</span>
  );
}

// Contadores do menu: comunicados e notificações não lidos, e pedidos recebidos ainda sem resposta
function useContadores() {
  const { data: comunicados = 0 } = useComunicadosNaoLidos();
  const { data: notificacoes = 0 } = useNaoLidas();
  const { data: pedidos = 0 } = usePedidosAbertos();
  return { comunicados, notificacoes, pedidos };
}

function Navegacao({ onNavegar }: { onNavegar?: () => void }) {
  const c = useContadores();
  return <MenuSecoes secoes={useSecoes()} onNavegar={onNavegar}
    extra={(s) => (s.id === "catalogo" ? <Contador n={c.pedidos} /> : null)} />;
}

function AbasDaSecao() {
  const c = useContadores();
  return <BarraAbas secoes={useSecoes()} rotuloExtra={(a: AbaParceiro) => (a.contador ? <Contador n={c[a.contador]} /> : null)} />;
}

// Porta de entrada da área logada: o parceiro do programa vê o aplicativo de cinco lugares; a empresa cliente e a que veio pelo link
// de um parceiro continuam com o menu de seções
export function ParceiroLayout() {
  const hub = useAcessoHub();
  if (hub.isLoading) return <div className="grid min-h-dvh place-items-center"><Carregando /></div>;
  return hub.data?.parceiroPrograma && !hub.data.cliente_hub ? <AppParceiro /> : <LayoutEmpresa />;
}

function LayoutEmpresa() {
  const { perfil, sair } = useAuth();
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  // A empresa que veio pelo link de um parceiro não está na Comunidade: o selo "Comunidade Wise Partners" não vale para ela
  const empresaHub = !!useAcessoHub().data?.cliente_hub;
  const rolou = useRolou();
  const hub = useAcessoHub();
  const ehMembroSemParceria = !!hub.data && !hub.data.parceiroPrograma;
  const marca = useMarcaDoPortal();
  const { conteudo, anuncio } = useTrocaDeTela(useSecoes());
  const rodape = (
    <div className="borda-material shrink-0 border-t pt-4">
      <Link to="/parceiro/conta" onClick={() => setMenu(false)} className="pressionavel flex items-center gap-2 rounded-[10px] px-2 py-1.5 hover:bg-white/5">
        {/* Foto da conta; nas contas de empresa cliente, a logo da empresa (migração 90) */}
        {perfil?.foto_caminho
          ? <AvatarEmpresa nome={perfil.nome ?? ""} caminho={perfil.foto_caminho} tamanho="sm" />
          : <UserCircle className="h-5 w-5 shrink-0 text-neutro-300" aria-hidden="true" />}
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{perfil?.nome}</span>
          <span className="block truncate text-xs text-muted-foreground">Minha conta</span>
        </span>
      </Link>
      <Button variant="ghost" size="sm" className="mt-2 w-full justify-start" onClick={async () => { await sair(); navigate("/login"); }}>
        <LogOut /> Sair
      </Button>
    </div>
  );
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[250px_1fr] print:block">
      <PularParaConteudo anuncio={anuncio} />
      <aside className="material-lateral borda-material sticky top-0 hidden h-screen print:!hidden flex-col gap-4 border-r p-4 lg:flex">
        <Link to="/parceiro" className="block shrink-0 px-2 pt-1">
          <LogoMarca marca={marca} />
          {!marca && !empresaHub && <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-menta-400">Comunidade Wise Partners</p>}
        </Link>
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
          <Navegacao />
        </div>
        {rodape}
      </aside>
      <div className="min-w-0">
        <header className={cn("material-barra sticky top-0 z-30 print:hidden flex items-center justify-between gap-2 border-b px-4 py-3 transition-colors duration-200 lg:justify-end", rolou ? "borda-material" : "border-transparent")}>
          <div className="flex items-center gap-2 lg:hidden">
            <Sheet open={menu} onOpenChange={setMenu}>
              <SheetTrigger asChild><Button variant="ghost" size="icon" aria-label="Menu"><Menu /></Button></SheetTrigger>
              <SheetContent side="left" className="flex w-72 flex-col gap-4 bg-neutro-900 p-4">
                <SheetTitle className="sr-only">Menu</SheetTitle>
                <LogoMarca marca={marca} />
                <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
                  <Navegacao onNavegar={() => setMenu(false)} />
                </div>
                {rodape}
              </SheetContent>
            </Sheet>
            <LogoMarca marca={marca} />
          </div>
          <PainelAvisos comunicados={ehMembroSemParceria ? undefined : "/parceiro/comunicados"} />
        </header>
        <AvisoSenhaProvisoria />
        <main id="conteudo" ref={conteudo} tabIndex={-1} className="outline-none mx-auto w-full max-w-6xl px-4 pb-10 pt-4 sm:px-6"><div className="print:hidden"><AbasDaSecao /></div><Outlet /></main>
      </div>
    </div>
  );
}
