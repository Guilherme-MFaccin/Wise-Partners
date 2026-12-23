import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ChevronLeft, ClipboardList, FileText, LogOut, MessageCircleQuestion, UserCircle } from "lucide-react";
import { PainelAvisos } from "@/components/comum/PainelAvisos";
import { AvisoSenhaProvisoria } from "@/components/conta/AvisoSenhaProvisoria";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { BarraAbas, PularParaConteudo, useTrocaDeTela } from "@/components/layout/Navegacao";
import { Logo } from "@/components/comum/Logo";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { useMomento } from "@/components/app-parceiro/momento";
import { useTemRfp } from "@/components/rfp/funil";
import { useAuth } from "@/hooks/useAuth";
import { useRolou } from "@/hooks/useRolou";
import { SECOES_PARCEIRO, localizar, type SecaoApp } from "@/lib/navegacao";
import { cn } from "@/lib/utils";

// Área do parceiro do programa. O menu traz só o que serve agora (26/12/2026, useMomento): no celular, uma barra embaixo, ao alcance
// do polegar; no computador, o mesmo menu na lateral. As telas de dentro têm o botão Voltar.

const FORMACAO = SECOES_PARCEIRO.filter((s) => s.id === "formacao");
const NENHUMA: SecaoApp[] = [];

// O que espera uma resposta do parceiro, em cima da primeira tela. Sem nada esperando, não aparece nada.
function Pendencias({ momento }: { momento: ReturnType<typeof useMomento> }) {
  const { data: rfp } = useTemRfp();
  const esperam = momento.clientesQ.data?.clientes.filter((c) => c.precisa) ?? [];
  const termos = !!momento.termosQ.data?.nova_versao;
  if (!esperam.length && !termos && !rfp) return null;
  return (
    <GrupoLinhas className="relative z-[1] mb-6">
      {esperam.length > 0 && <Linha icone={MessageCircleQuestion} titulo={esperam.length === 1 ? `${esperam[0].cliente} espera uma resposta sua` : `${esperam.length} clientes esperam uma resposta sua`}
        to={esperam.length === 1 ? `/parceiro/clientes/${esperam[0].id}` : "/parceiro/clientes"} />}
      {rfp && <Linha icone={ClipboardList} titulo="A sua empresa está num RFP" detalhe="Veja o que o cliente precisa" to="/parceiro/rfp" />}
      {termos && <Linha icone={FileText} titulo="Os termos têm uma versão nova" detalhe="Leia e aceite quando puder" to="/parceiro/contrato" />}
    </GrupoLinhas>
  );
}

function ItemBarra({ s, ativa }: { s: SecaoApp; ativa: boolean }) {
  return (
    <li className="flex-1">
      <Link to={s.abas[0].to} aria-current={ativa ? "page" : undefined}
        className={cn("pressionavel flex min-h-14 flex-col items-center justify-end gap-1 rounded-[14px] pb-1.5 pt-1 text-[0.6875rem] font-medium leading-none baixa:min-h-11 baixa:flex-row baixa:justify-center baixa:gap-1.5 baixa:py-0 baixa:text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
          ativa ? "text-foreground" : "text-muted-foreground")}>
        <span className={cn("grid place-items-center rounded-full baixa:max-[479px]:hidden",
          "h-8 w-12 baixa:h-7 baixa:w-7", ativa && "bg-foreground/10")}>
          <s.icone className="size-5" strokeWidth={ativa ? 2.4 : 2} aria-hidden />
        </span>
        {s.rotulo}
      </Link>
    </li>
  );
}

export function AppParceiro() {
  const { perfil, sair } = useAuth();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const momento = useMomento();
  const secoes = momento.carregando ? NENHUMA : momento.secoes;
  const rolou = useRolou();
  const { conteudo, anuncio } = useTrocaDeTela(secoes);
  const atual = localizar(secoes, pathname);
  const secao = atual ? secoes[atual.secao] : undefined;
  // Tela de dentro (Regras, Termos, Comunidade...): volta para a tela do menu. As que ficam um nível abaixo já têm o próprio Voltar
  const dentro = !!secao && secao.abas[0].to !== pathname
    && (secao.abas.some((a) => a.to === pathname) || pathname.startsWith("/parceiro/clientes/"));
  const volta = dentro ? secao!.abas[0] : null;
  const classeVoltar = "pressionavel -ml-2 inline-flex min-h-11 items-center gap-1 rounded-full pl-1 pr-3 text-[0.9375rem] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className="app-parceiro min-h-dvh lg:grid lg:grid-cols-[240px_1fr] print:block">
      <PularParaConteudo anuncio={anuncio} />

      <aside className="material-lateral borda-material sticky top-0 hidden h-dvh flex-col border-r p-4 lg:flex print:!hidden">
        <Link to="/parceiro" aria-label="Wise Partners, primeira tela" className="mb-6 block w-fit rounded-[8px] px-2 pt-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Logo /></Link>
        <nav aria-label="Principal" className="min-h-0 flex-1 overflow-y-auto">
          <ul className="space-y-1">
            {secoes.map((s) => {
              const ativa = s.id === secao?.id;
              return (
                <li key={s.id}>
                  <Link to={s.abas[0].to} aria-current={ativa ? "page" : undefined}
                    className={cn("pressionavel flex min-h-11 items-center gap-3 rounded-[12px] px-3 text-[0.9375rem] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      ativa ? "bg-foreground/[0.08] font-semibold text-foreground" : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground")}>
                    <s.icone className="size-5 shrink-0" aria-hidden /> {s.rotulo}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="borda-material border-t pt-3">
          <Link to="/parceiro/conta" className="pressionavel flex min-h-11 items-center gap-2.5 rounded-[12px] px-2 py-1.5 hover:bg-foreground/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {perfil?.foto_caminho ? <AvatarEmpresa nome={perfil.nome ?? ""} caminho={perfil.foto_caminho} tamanho="sm" />
              : <UserCircle className="size-6 shrink-0 text-muted-foreground" aria-hidden />}
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{perfil?.nome}</span>
              <span className="block text-xs text-muted-foreground">Minha conta</span>
            </span>
          </Link>
          <button type="button" onClick={async () => { await sair(); navigate("/login"); }}
            className="pressionavel mt-1 flex min-h-11 w-full items-center gap-3 rounded-[12px] px-3 text-sm font-medium text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <LogOut className="size-4" aria-hidden /> Sair
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className={cn("sticky top-0 z-30 border-b pb-2 pt-[calc(0.5rem+env(safe-area-inset-top,0px))] transition-colors duration-200 baixa:static baixa:pb-0 baixa:pt-[env(safe-area-inset-top,0px)] print:hidden", rolou ? "material-barra borda-material" : "border-transparent")}>
          <div className="lados-seguros mx-auto flex w-full max-w-5xl items-center justify-between gap-2">
          {volta ? (
            <Link to={volta.to} className={classeVoltar}>
              <ChevronLeft className="size-5" aria-hidden /> {volta.rotulo}
            </Link>
          ) : <span className="lg:invisible"><Logo /></span>}
          <PainelAvisos comunicados="/parceiro/comunicados" />
          </div>
        </header>
        <AvisoSenhaProvisoria />
        <main id="conteudo" ref={conteudo} tabIndex={-1} className="lados-seguros mx-auto w-full max-w-5xl pb-[calc(var(--barra-app)+2rem)] pt-3 outline-none lg:pb-12 print:pb-0">
          {/* Aulas, Método e Ferramentas são três visões do mesmo lugar: as únicas abas que ficaram */}
          <div className="print:hidden"><BarraAbas secoes={FORMACAO} /></div>
          {pathname === momento.inicio && !search && !momento.carregando && <Pendencias momento={momento} />}
          <Outlet />
        </main>
      </div>

      <nav aria-label="Principal" className="material-barra borda-material fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)] lg:hidden print:hidden">
        <ul className="mx-auto flex h-[4.25rem] max-w-lg items-center px-1 baixa:h-11 baixa:max-w-3xl">
          {secoes.map((s) => <ItemBarra key={s.id} s={s} ativa={s.id === secao?.id} />)}
        </ul>
      </nav>
    </div>
  );
}
