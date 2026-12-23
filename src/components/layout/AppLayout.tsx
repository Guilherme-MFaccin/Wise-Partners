import { useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Menu, LogOut, Plus, UserCircle, UserPlus } from "lucide-react";
import { CadastrarEmpresa } from "@/components/comum/CadastrarEmpresa";
import { PainelAvisos } from "@/components/comum/PainelAvisos";
import { useAuth } from "@/hooks/useAuth";
import { AvisoSenhaProvisoria } from "@/components/conta/AvisoSenhaProvisoria";
import { RegistroRapidoProvider, useRegistroRapido } from "@/hooks/useRegistroRapido";
import { Logo } from "@/components/comum/Logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useRolou } from "@/hooks/useRolou";
import { PAPEIS } from "@/lib/rotulos";
import { SECOES_INTERNAS } from "@/lib/navegacao";
import { BarraAbas, MenuSecoes, filtrarSecoes, PularParaConteudo, useTrocaDeTela } from "@/components/layout/Navegacao";

// Seções pela cadeia de valor do to-be (src/lib/navegacao.ts), filtradas pelo papel de quem entrou
function useSecoes() {
  const { perfil } = useAuth();
  // A marcação Financeiro conta como o papel "financeiro" para o menu
  // Financeiro (28/11/2026): quem é do Time do grupo com a marcação Financeiro vê só as comissões
  const financeiroSo = !!perfil?.is_financeiro && ["consultor", "comercial", "financeiro"].includes(perfil.papel);
  const meus = perfil ? (financeiroSo || perfil.papel === "financeiro" ? ["financeiro"] : [perfil.papel, ...(perfil.is_financeiro ? ["financeiro"] : [])]) : [];
  return filtrarSecoes(SECOES_INTERNAS, (a) => !a.papeis || a.papeis.some((x) => meus.includes(x)));
}

function Navegacao({ onNavegar }: { onNavegar?: () => void }) {
  return <MenuSecoes secoes={useSecoes()} onNavegar={onNavegar} />;
}

function BarraUsuario() {
  const { perfil, sair } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="borda-material border-t pt-4">
      <Link to="/app/conta" className="pressionavel flex items-center gap-2 rounded-[10px] px-2 py-1.5 hover:bg-white/[0.06]">
        <UserCircle className="h-5 w-5 text-neutro-300" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{perfil?.nome}</p>
          <p className="truncate text-xs text-muted-foreground">{perfil ? PAPEIS[perfil.papel] : ""}{perfil?.is_diretor ? " · Diretor" : ""}</p>
        </div>
      </Link>
      <Button variant="ghost" size="sm" className="mt-2 w-full justify-start" onClick={async () => { await sair(); navigate("/login"); }}>
        <LogOut /> Sair
      </Button>
    </div>
  );
}

// Gestão registra contato com parceiro; o Time do grupo cadastra a empresa de um cliente com o formulário da página (28/11/2026)
function BotaoRegistro({ className }: { className?: string }) {
  const { abrir } = useRegistroRapido();
  const { perfil } = useAuth();
  const [cadastro, setCadastro] = useState(false);
  if (!perfil) return null;
  if (["admin", "parcerias"].includes(perfil.papel)) {
    return <Button onClick={() => abrir()} className={className}><Plus /> Registrar contato</Button>;
  }
  if (["consultor", "comercial"].includes(perfil.papel) && !perfil.is_financeiro) {
    return (
      <>
        <Button onClick={() => setCadastro(true)} className={className}><UserPlus /> Cadastrar empresa</Button>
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

function Estrutura() {
  const [menu, setMenu] = useState(false);
  const rolou = useRolou();
  const { conteudo, anuncio } = useTrocaDeTela(useSecoes());
  const { abrir } = useRegistroRapido();
  const { perfil } = useAuth();
  const podeRegistrar = !!perfil && ["admin", "parcerias"].includes(perfil.papel);
  // Em Mensagens o botão flutuante cobriria o botão de enviar
  const emMensagens = useLocation().pathname.startsWith("/app/mensagens");
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <PularParaConteudo anuncio={anuncio} />
      <aside className="material-lateral borda-material sticky top-0 hidden h-screen flex-col justify-between border-r p-4 lg:flex">
        <div className="space-y-6 overflow-y-auto">
          <Link to="/app" className="block px-2 pt-1">
            <Logo />
            <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-menta-400">Wise Partners</p>
          </Link>
          <BotaoRegistro className="w-full" />
          <Navegacao />
        </div>
        <BarraUsuario />
      </aside>

      <div className="min-w-0">
        <header className={cn("material-barra sticky top-0 z-30 flex items-center justify-between gap-2 border-b px-4 py-3 transition-colors duration-200 lg:justify-end", rolou ? "borda-material" : "border-transparent")}>
          <div className="flex items-center gap-2 lg:hidden">
            <Sheet open={menu} onOpenChange={setMenu}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Menu"><Menu /></Button>
              </SheetTrigger>
              <SheetContent side="left" className="flex w-72 flex-col justify-between bg-neutro-900 p-4">
                <div className="space-y-6 overflow-y-auto">
                  <SheetTitle className="sr-only">Menu</SheetTitle>
                  <Logo />
                  <Navegacao onNavegar={() => setMenu(false)} />
                </div>
                <BarraUsuario />
              </SheetContent>
            </Sheet>
            <Link to="/app"><Logo className="h-6" /></Link>
          </div>
          <Sino />
        </header>
        <AvisoSenhaProvisoria />
        <main id="conteudo" ref={conteudo} tabIndex={-1} className="outline-none mx-auto w-full max-w-7xl px-4 pb-24 pt-4 sm:px-6">
          <AbasDaSecao />
          <Outlet />
        </main>
      </div>

      {podeRegistrar && !emMensagens && (
        <Button
          onClick={() => abrir()}
          className="fixed bottom-5 right-5 z-40 h-14 w-14 rounded-full p-0 shadow-[0_0_24px_rgba(0,225,147,0.35)] lg:hidden"
          aria-label="Registrar contato"
        >
          <Plus className="!h-6 !w-6" />
        </Button>
      )}
    </div>
  );
}

export function AppLayout() {
  return (
    <RegistroRapidoProvider>
      <Estrutura />
    </RegistroRapidoProvider>
  );
}
