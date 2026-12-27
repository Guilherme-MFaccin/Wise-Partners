import { useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Sparkles, UserPlus } from "lucide-react";
import { CadastrarEmpresa } from "@/components/comum/CadastrarEmpresa";
import { PainelAvisos } from "@/components/comum/PainelAvisos";
import { TopoDaTela } from "@/components/layout/TopoDaTela";
import { useAuth } from "@/hooks/useAuth";
import { AvisoSenhaProvisoria } from "@/components/conta/AvisoSenhaProvisoria";
import { Logo } from "@/components/comum/Logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useRolou } from "@/hooks/useRolou";
import { PAPEIS } from "@/lib/rotulos";
import { SECOES_INTERNAS } from "@/lib/navegacao";
import { MenuCelular } from "@/components/layout/MenuCelular";
import { MenuLateral, useMenuRecolhido } from "@/components/layout/MenuLateral";
import { BarraAbas, filtrarSecoes, PularParaConteudo, useTrocaDeTela } from "@/components/layout/Navegacao";

// Seções pela cadeia de valor do to-be (src/lib/navegacao.ts), filtradas pelo papel de quem entrou
function useSecoes() {
  const { perfil } = useAuth();
  // A marcação Financeiro conta como o papel "financeiro" para o menu
  // Financeiro (28/11/2026): quem é do Time do grupo com a marcação Financeiro vê só as comissões
  const financeiroSo = !!perfil?.is_financeiro && ["consultor", "comercial", "financeiro"].includes(perfil.papel);
  const meus = perfil ? (financeiroSo || perfil.papel === "financeiro" ? ["financeiro"] : [perfil.papel, ...(perfil.is_financeiro ? ["financeiro"] : [])]) : [];
  return filtrarSecoes(SECOES_INTERNAS, (a) => !a.papeis || a.papeis.some((x) => meus.includes(x)));
}

// Gestão: o formulário que monta o texto para o Claude (01/2027, no lugar de Registrar contato). Time do grupo: cadastra a empresa de um cliente.
function BotaoRegistro({ compacto }: { compacto: boolean }) {
  const { perfil } = useAuth();
  const [cadastro, setCadastro] = useState(false);
  if (!perfil) return null;
  const forma = compacto ? "size-11 rounded-full p-0" : "min-h-11 w-full";
  if (["admin", "parcerias"].includes(perfil.papel)) {
    return (
      <Button asChild className={forma}>
        <Link to="/app/preparar" aria-label={compacto ? "Preparar para o Claude" : undefined} title={compacto ? "Preparar para o Claude" : undefined}><Sparkles aria-hidden /> {!compacto && "Preparar para o Claude"}</Link>
      </Button>
    );
  }
  if (["consultor", "comercial"].includes(perfil.papel) && !perfil.is_financeiro) {
    return (
      <>
        <Button onClick={() => setCadastro(true)} className={forma} aria-label={compacto ? "Cadastrar empresa" : undefined} title={compacto ? "Cadastrar empresa" : undefined}>
          <UserPlus aria-hidden /> {!compacto && "Cadastrar empresa"}
        </Button>
        <CadastrarEmpresa aberto={cadastro} fechar={() => setCadastro(false)} />
      </>
    );
  }
  return null;
}

function Sino() {
  return <PainelAvisos />;
}

function AbasDaSecao() {
  return <BarraAbas secoes={useSecoes()} />;
}

export function AppLayout() {
  const secoes = useSecoes();
  const navigate = useNavigate();
  const rolou = useRolou();
  const { conteudo, anuncio } = useTrocaDeTela(secoes);
  const { perfil, sair } = useAuth();
  const { recolhido, alternar, colunas } = useMenuRecolhido();
  const sairDaConta = async () => { await sair(); navigate("/login"); };
  const podePreparar = !!perfil && ["admin", "parcerias"].includes(perfil.papel);
  // Em Mensagens o botão flutuante cobriria o de enviar; em Preparar, já estamos lá
  const { pathname } = useLocation();
  const semBotao = pathname.startsWith("/app/mensagens") || pathname === "/app/preparar";
  return (
    <div className={cn("com-barra min-h-dvh lg:grid", colunas)}>
      <PularParaConteudo anuncio={anuncio} />
      <MenuLateral publico="wise" secoes={secoes} conta="/app/conta" nome={perfil?.nome} foto={perfil?.foto_caminho} aoSair={sairDaConta} recolhido={recolhido} alternar={alternar}
        detalhe={perfil ? `${PAPEIS[perfil.papel]}${perfil.is_diretor ? ", Diretor" : ""}` : undefined}
        acao={<BotaoRegistro compacto={recolhido} />}
        topo={(
          <Link to="/app" className="block w-fit rounded-[8px] px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Logo />
            <p className="mt-1 text-xs text-muted-foreground">Wise Partners</p>
          </Link>
        )} />

      <div className="min-w-0">
        <header className={cn("material-barra sticky top-0 z-30 flex items-center justify-between gap-2 border-b px-4 py-3 transition-colors duration-200 lg:justify-end", rolou ? "borda-material" : "border-transparent")}>
          <Link to="/app" className="lg:hidden"><Logo className="h-6" /></Link>
          <Sino />
        </header>
        <AvisoSenhaProvisoria />
        <main id="conteudo" ref={conteudo} tabIndex={-1} className="outline-none mx-auto w-full max-w-7xl px-4 pb-[calc(var(--barra-app)+6rem)] pt-4 sm:px-6">
          <TopoDaTela publico="wise" abas={<AbasDaSecao />}><Outlet /></TopoDaTela>
        </main>
      </div>

      {secoes.length > 0 && <MenuCelular publico="wise" secoes={secoes} conta="/app/conta" aoSair={sairDaConta} />}
      {podePreparar && !semBotao && (
        <Button asChild className="sombra-flutuante fixed bottom-[calc(var(--barra-app)+var(--faixa-ver-como,0px)+1rem)] right-4 z-40 size-14 rounded-full p-0 lg:hidden">
          <Link to="/app/preparar" aria-label="Preparar para o Claude"><Sparkles className="!size-6" aria-hidden /></Link>
        </Button>
      )}
    </div>
  );
}
