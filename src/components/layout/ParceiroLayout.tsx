import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ChevronLeft, Inbox } from "lucide-react";
import { PainelAvisos } from "@/components/comum/PainelAvisos";
import { TopoDaTela } from "@/components/layout/TopoDaTela";
import { useAuth } from "@/hooks/useAuth";
import { AvisoSenhaProvisoria } from "@/components/conta/AvisoSenhaProvisoria";
import { useNaoLidas } from "@/hooks/useNotificacoes";
import { LogoMarca, useMarcaDoPortal } from "@/components/layout/MarcaParceiro";
import { cn } from "@/lib/utils";
import { useRolou } from "@/hooks/useRolou";
import { useMeuParceiro } from "@/components/portal/dados";
import { useComunicadosNaoLidos, usePlanoOnboarding } from "@/components/portal/dadosV2";
import { ORDEM_MEMBRO, SECOES_EMPRESA_HUB, SECOES_PARCEIRO, comParceria, localizar, type AbaParceiro } from "@/lib/navegacao";
import { useTemConsultoria } from "@/components/carteira/cliente";
import { useAcessoHub, usePedidosAbertos } from "@/components/catalogo/dados";
import { BarraAbas, PularParaConteudo, filtrarSecoes, useTrocaDeTela } from "@/components/layout/Navegacao";
import { useRfpPortal } from "@/components/rfp/funil";
import { MenuCelular } from "@/components/layout/MenuCelular";
import { MenuLateral, useMenuRecolhido } from "@/components/layout/MenuLateral";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { AppParceiro, PendenciasDoParceiro } from "@/components/layout/AppParceiro";
import { Carregando } from "@/components/comum/Estados";
import { AntesDeComecar } from "@/components/acordo/AntesDeComecar";
import { EsperandoAceite } from "@/components/acordo/EsperandoAceite";
import { FimDaConsultoria } from "@/components/acordo/FimDaConsultoria";
import { AvisoComunidade } from "@/components/acordo/Escolhas";
import { useAcordo, useMinhaComunidade, useMinhaConsultoria } from "@/components/acordo/dados";
import { MODO_VER_COMO } from "@/integrations/supabase/client";

// Seções da área logada (src/lib/navegacao.ts), filtradas pelo acesso que o banco devolve (acesso_comunidade):
// parceiro do programa vê as suas seções; empresa sem parceria (cliente do grupo ou cadastrada) vê Catálogo, Indicar e Conhecer.
export function useSecoes() {
  const { perfil } = useAuth();
  const onboardingQ = usePlanoOnboarding();
  const parceiroQ = useMeuParceiro();
  const hub = useAcessoHub();
  const rfp = useRfpPortal().data;
  const integral = !!useTemConsultoria(!!perfil?.parceiro_id).data;
  const encerrada = !!useMinhaConsultoria().data?.encerrada;
  const temPlano = !!onboardingQ.data?.plano;
  const comercial = parceiroQ.data?.tipo_parceria === "comercial";
  const a = hub.data;
  const membro = !!a && !a.parceiroPrograma;
  const verHub = (x: AbaParceiro) => x.hub === "ver" ? true : !!a?.ofertar;
  const empresaHub = !!a?.cliente_hub;
  const comPlano = empresaHub || !!a?.tem_plano;
  const secoes = filtrarSecoes(SECOES_PARCEIRO, (x: AbaParceiro) => {
    if (x.rfp && !rfp?.como_fornecedor.length) return false;
    if (x.compra && empresaHub) return !!rfp?.como_cliente.length;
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
  if (empresaHub) {
    // Acabou o plano e a empresa é parceira: sai o que é da consultoria e fica a parceria
    const consultoria = secoes.filter((x) => SECOES_EMPRESA_HUB.includes(x.id) && (!encerrada || x.id === "inicio" || x.id === "empresa")).sort((x, y) => SECOES_EMPRESA_HUB.indexOf(x.id) - SECOES_EMPRESA_HUB.indexOf(y.id));
    return comParceria(consultoria, { pode: !!a?.pode_ser_parceiro, aberto: !!a?.parceiro_aberto, integral });
  }
  if (!membro) return secoes;
  return [...secoes].sort((x, y) => ORDEM_MEMBRO.indexOf(x.id) - ORDEM_MEMBRO.indexOf(y.id));
}

function Contador({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-menta-500 px-1 text-xs font-bold tabular-nums text-primary-foreground" aria-label={`${n} novos`}>{n}</span>
  );
}

// Contadores do menu: comunicados e notificações não lidos
function useContadores() {
  const { data: comunicados = 0 } = useComunicadosNaoLidos();
  const { data: notificacoes = 0 } = useNaoLidas();
  return { comunicados, notificacoes };
}

function AbasDaSecao() {
  const c = useContadores();
  const { pathname } = useLocation();
  const secoes = useSecoes();
  const atual = localizar(secoes, pathname);
  // Tela de dentro de uma seção: no lugar das abas, o caminho de volta
  if (atual?.aba.dentro) {
    const volta = secoes[atual.secao].abas[0];
    return (
      <Link to={volta.to} className="pressionavel -ml-2 mb-4 inline-flex min-h-11 items-center gap-1 rounded-full pl-1 pr-3 text-[0.9375rem] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <ChevronLeft className="size-5" aria-hidden /> {secoes[atual.secao].rotulo}
      </Link>
    );
  }
  return <BarraAbas secoes={secoes.map((s) => ({ ...s, abas: s.abas.filter((x) => !x.dentro) }))} rotuloExtra={(a: AbaParceiro) => (a.contador ? <Contador n={c[a.contador]} /> : null)} />;
}

// Porta de entrada da área logada: o parceiro do programa vê o aplicativo de cinco lugares; a empresa cliente e a que veio pelo link
// de um parceiro continuam com o menu de seções, também depois que ela vira parceira (migração 104)
export function ParceiroLayout() {
  const hub = useAcessoHub();
  // 01/2027 (migração 113): a empresa em consultoria aceita o acordo no primeiro acesso, e o portal dela vai até o fim dos 6 meses
  const fim = useMinhaConsultoria();
  const cliente = !!hub.data?.cliente_hub;
  const acordo = useAcordo(cliente);
  const comunidade = useMinhaComunidade(cliente);
  if (hub.isLoading || fim.isLoading || (cliente && (acordo.isLoading || comunidade.isLoading))) return <div className="grid min-h-dvh place-items-center"><Carregando /></div>;
  if (fim.data?.encerrada && !fim.data.parceira) return <FimDaConsultoria c={fim.data} />;
  // Quem responde é o administrador da conta da empresa. No Ver como, a Wise vê o portal e nunca responde no lugar da pessoa
  // As outras contas da empresa (as unidades, por exemplo) esperam esse aceite
  if (acordo.data?.precisa && !fim.data?.encerrada && !MODO_VER_COMO) {
    return acordo.data.administra ? <AntesDeComecar acordo={acordo.data} comunidade={!comunidade.data?.respondido} /> : <EsperandoAceite quem={acordo.data.quem_responde} conferir={acordo.refetch} conferindo={acordo.isFetching} erro={acordo.isRefetchError} />;
  }
  return hub.data?.parceiroPrograma && !hub.data.cliente_hub ? <AppParceiro /> : <LayoutEmpresa />;
}

export function PedidosDeContato({ n }: { n: number }) {
  return <GrupoLinhas className="mb-6"><Linha icone={Inbox} titulo={n === 1 ? "1 empresa quer falar com você" : `${n} empresas querem falar com você`} detalhe="Veja o contato de quem pediu" to="/parceiro/pedidos" /></GrupoLinhas>;
}

function LayoutEmpresa() {
  const { perfil, sair } = useAuth();
  const navigate = useNavigate();
  // A empresa que veio pelo link de um parceiro não está na Comunidade: o selo "Comunidade Wise Partners" não vale para ela
  const empresaHub = !!useAcessoHub().data?.cliente_hub;
  const rolou = useRolou();
  const hub = useAcessoHub();
  const ehMembroSemParceria = !!hub.data && !hub.data.parceiroPrograma;
  const marca = useMarcaDoPortal();
  const secoes = useSecoes();
  const { data: pedidos = 0 } = usePedidosAbertos();
  const { pathname } = useLocation();
  const { conteudo, anuncio } = useTrocaDeTela(secoes);
  const { recolhido, alternar, colunas } = useMenuRecolhido();
  const parceira = !!hub.data?.parceiro_aberto;
  // Os quadros usam a tela inteira, como na área do parceiro
  const largura = /^\/parceiro\/(clientes|rfp)\/?$/.test(pathname) ? "max-w-[92rem]" : "max-w-6xl";
  const sairDaConta = async () => { await sair(); navigate("/login"); };
  const contador = (s: { id: string }) => (s.id === "catalogo" && pedidos > 0 ? <Contador n={pedidos} /> : null);
  return (
    <div className={cn("com-barra min-h-dvh lg:grid print:block", colunas)}>
      <PularParaConteudo anuncio={anuncio} />
      {/* Foto da conta; nas contas de empresa cliente, a logo da empresa (migração 90) */}
      <MenuLateral publico="empresa" secoes={secoes} conta="/parceiro/conta" nome={perfil?.nome} foto={perfil?.foto_caminho} aoSair={sairDaConta} recolhido={recolhido} alternar={alternar} extra={contador}
        topo={(
          <Link to="/parceiro" className="block min-w-0 rounded-[8px] px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <LogoMarca marca={marca} empilhada />
            {!marca && !empresaHub && <p className="mt-1 text-xs text-muted-foreground">Comunidade Wise Partners</p>}
          </Link>
        )} />
      <div className="min-w-0">
        <header className={cn("material-barra sticky top-0 z-30 print:hidden flex items-center justify-between gap-2 border-b px-4 py-3 transition-colors duration-200 lg:justify-end", rolou ? "borda-material" : "border-transparent")}>
          <Link to="/parceiro" className="lg:hidden"><LogoMarca marca={marca} /></Link>
          <PainelAvisos comunicados={ehMembroSemParceria ? undefined : "/parceiro/comunicados"} />
        </header>
        <AvisoSenhaProvisoria />
        <main id="conteudo" ref={conteudo} tabIndex={-1} className={cn("outline-none mx-auto w-full px-4 pb-[calc(var(--barra-app)+2.5rem)] pt-4 sm:px-6 print:pb-0", largura)}>
          {/* A aba Pedidos saiu (26/12/2026): quem recebeu um pedido de contato vê o recado na Comunidade */}
          <TopoDaTela publico="empresa" abas={<>
            <div className="print:hidden"><AbasDaSecao /></div>
            {!MODO_VER_COMO && <AvisoComunidade />}
            {pathname === "/parceiro/indicar" && parceira && <PendenciasDoParceiro />}
            {pathname === "/parceiro/catalogo" && pedidos > 0 && <PedidosDeContato n={pedidos} />}
          </>}><Outlet /></TopoDaTela>
        </main>
      </div>
      {secoes.length > 0 && <MenuCelular publico="empresa" secoes={secoes} conta="/parceiro/conta" aoSair={sairDaConta} extra={contador} />}
    </div>
  );
}
