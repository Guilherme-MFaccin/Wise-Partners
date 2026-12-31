import { lazy, Suspense, type ReactNode } from "react";
import { MODO_VER_COMO } from "@/integrations/supabase/client";
import { FaixaVerComo } from "@/components/layout/FaixaVerComo";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { SincronizarTema } from "@/lib/tema";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { inicioInterno, veRotina, podeAbrir } from "@/lib/navegacao";
import { AppLayout } from "@/components/layout/AppLayout";
import { ParceiroLayout } from "@/components/layout/ParceiroLayout";
import { Carregando } from "@/components/comum/Estados";
import Login from "@/pages/Login";
import RedefinirSenha from "@/pages/RedefinirSenha";
import SemAcesso from "@/pages/SemAcesso";
import AcessoEncerrado from "@/pages/AcessoEncerrado";
import { hojeISO } from "@/lib/formato";
import NaoEncontrada from "@/pages/NaoEncontrada";

const Parceiros = lazy(() => import("@/pages/app/Parceiros"));
const FichaParceiro = lazy(() => import("@/pages/app/FichaParceiro"));
const FunilOportunidades = lazy(() => import("@/pages/app/oportunidades/Funil"));
const Oportunidade = lazy(() => import("@/pages/app/oportunidades/Oportunidade"));
const QuadroRfp = lazy(() => import("@/pages/app/rfp/Quadro"));
const Guia = lazy(() => import("@/pages/app/Guia"));
const PedidoRfp = lazy(() => import("@/pages/app/rfp/Pedido"));
const PRfp = lazy(() => import("@/pages/parceiro/Rfp"));
const PRfpPedido = lazy(() => import("@/pages/parceiro/RfpPedido"));
const PContratacoes = lazy(() => import("@/pages/parceiro/Contratacoes"));
const PContratacao = lazy(() => import("@/pages/parceiro/Contratacao"));
const RedirecionarOportunidade = lazy(() => import("@/pages/app/oportunidades/Redirecionar"));
const Comissoes = lazy(() => import("@/pages/app/Comissoes"));
const BaseAtiva = lazy(() => import("@/pages/app/BaseAtiva"));
const BaseParceiros = lazy(() => import("@/pages/app/BaseParceiros"));
const CicloBaseAtiva = lazy(() => import("@/pages/app/CicloBaseAtiva"));
const Preparar = lazy(() => import("@/pages/app/Preparar"));
const PComissoes = lazy(() => import("@/pages/parceiro/Comissoes"));
const Usuarios = lazy(() => import("@/pages/app/Usuarios"));
const Conta = lazy(() => import("@/pages/Conta"));
const Notificacoes = lazy(() => import("@/pages/Notificacoes"));
const Comunicados = lazy(() => import("@/pages/app/Comunicados"));
const ModeloProcessos = lazy(() => import("@/pages/app/ModeloProcessos"));
const Tarefas = lazy(() => import("@/pages/app/Tarefas"));
const Campanhas = lazy(() => import("@/pages/app/candidatos/Campanhas"));
const FunilEntrada = lazy(() => import("@/pages/app/candidatos/Funil"));
const Resultados = lazy(() => import("@/pages/app/Resultados"));
const ContratoPadrao = lazy(() => import("@/pages/app/ContratoPadrao"));
const VitrineInterna = lazy(() => import("@/pages/app/comunidade/Vitrine"));
const Conversas = lazy(() => import("@/pages/app/Conversas"));
const Mensagens = lazy(() => import("@/pages/app/Mensagens"));
const ClientesGrupo = lazy(() => import("@/pages/app/catalogo/Clientes"));
const MembrosComunidade = lazy(() => import("@/pages/app/catalogo/Membros"));
const VerComo = lazy(() => import("@/pages/VerComo"));
const PConhecer = lazy(() => import("@/pages/parceiro/ConhecerWise"));
const PCatalogo = lazy(() => import("@/pages/parceiro/catalogo/Catalogo"));
const PParceiroComunidade = lazy(() => import("@/pages/parceiro/catalogo/ParceiroComunidade"));
const PPedidos = lazy(() => import("@/pages/parceiro/catalogo/Pedidos"));

const PInicio = lazy(() => import("@/pages/parceiro/Inicio"));
const PClientes = lazy(() => import("@/pages/parceiro/Clientes"));
const PCliente = lazy(() => import("@/pages/parceiro/Cliente"));
const PPlanoDoCliente = lazy(() => import("@/pages/parceiro/PlanoDoCliente"));
const PParceria = lazy(() => import("@/pages/parceiro/Parceria"));
const PMarca = lazy(() => import("@/pages/parceiro/Marca"));
const PContas = lazy(() => import("@/pages/parceiro/Contas"));
const Vitrine = lazy(() => import("@/pages/app/Vitrine"));
const PFicha = lazy(() => import("@/pages/parceiro/Ficha"));
const PCurso = lazy(() => import("@/pages/parceiro/Curso"));
const PIndicar = lazy(() => import("@/pages/parceiro/Indicar"));
const PRegras = lazy(() => import("@/pages/parceiro/Regras"));
const PTornarSeParceiro = lazy(() => import("@/pages/parceiro/TornarSeParceiro"));
const PContrato = lazy(() => import("@/pages/parceiro/Contrato"));
const PComunicados = lazy(() => import("@/pages/parceiro/Comunicados"));

// 11/12/2026: antigo Wise Hub integrado (área da empresa, formação, ferramentas e as telas da Wise)
const HPlano = lazy(() => import("@/pages/parceiro/hub/Plano"));
const HDiagnostico = lazy(() => import("@/pages/parceiro/hub/Diagnostico"));
const HObjetivos = lazy(() => import("@/pages/parceiro/hub/Objetivos"));
const HCronograma = lazy(() => import("@/pages/parceiro/hub/Cronograma"));
const HResultados = lazy(() => import("@/pages/parceiro/hub/Resultados"));
const HRelatorio = lazy(() => import("@/pages/parceiro/hub/Relatorio"));
const HTarefas = lazy(() => import("@/pages/parceiro/hub/Tarefas"));
const HMinhaEmpresa = lazy(() => import("@/pages/parceiro/hub/MinhaEmpresa"));
const HFormacao = lazy(() => import("@/pages/parceiro/hub/Formacao"));
const HConteudo = lazy(() => import("@/pages/parceiro/hub/Conteudo"));
const HTrilha = lazy(() => import("@/pages/parceiro/hub/Trilha"));
const HMetodo = lazy(() => import("@/pages/parceiro/hub/Metodo"));
const HFerramentas = lazy(() => import("@/pages/parceiro/hub/Ferramentas"));
const HFerramenta = lazy(() => import("@/pages/parceiro/hub/Ferramenta"));
const HEquipe = lazy(() => import("@/pages/parceiro/hub/Equipe"));
const IHoje = lazy(() => import("@/pages/app/consultoria/Hoje"));
const IClientes = lazy(() => import("@/pages/app/consultoria/Clientes"));
const ICliente = lazy(() => import("@/pages/app/consultoria/Cliente"));
const IReuniao = lazy(() => import("@/pages/app/consultoria/Reuniao"));
const IMetodo = lazy(() => import("@/pages/app/consultoria/Metodo"));
const IPasso = lazy(() => import("@/pages/app/consultoria/Passo"));
const IAula = lazy(() => import("@/pages/app/consultoria/Aula"));
const IConsultores = lazy(() => import("@/pages/app/consultoria/Consultores"));
const PMinhaConsultoria = lazy(() => import("@/pages/parceiro/MinhaConsultoria"));
const HEmpresas = lazy(() => import("@/pages/app/hub/Empresas"));
const HCliente = lazy(() => import("@/pages/app/hub/Cliente"));
const HConteudos = lazy(() => import("@/pages/app/hub/Conteudos"));
const HRoteiro = lazy(() => import("@/pages/app/hub/Roteiro"));
const Certificado = lazy(() => import("@/pages/publico/Certificado"));
const FormularioEmpresa = lazy(() => import("@/pages/publico/FormularioEmpresa"));

const PaginaRfp = lazy(() => import("@/pages/publico/PaginaRfp"));
const IndicacaoLink = lazy(() => import("@/pages/publico/IndicacaoLink"));
const LandingParceiros = lazy(() => import("@/pages/publico/LandingParceiros"));
const LandingCliente = lazy(() => import("@/pages/publico/LandingCliente"));
const TextoLegalParceiros = lazy(() => import("@/pages/publico/TextoLegalParceiros"));


const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } } });

// A interface só direciona; a proteção dos dados é a RLS do banco.
// Primeira tela do time: a primeira aba que a pessoa vê, que é a consultoria para quem tem carteira (31/12/2026). As tarefas moravam aqui: o
// endereço antigo, com a tarefa dentro, ainda está em avisos e leva para a tela nova
function InicioInterno() {
  const { perfil } = useAuth();
  const { search } = useLocation();
  return !perfil ? <Carregando /> : <Navigate to={search && veRotina(perfil) ? `/app/tarefas${search}` : inicioInterno(perfil)} replace />;
}
// Time do grupo e Financeiro abrem só as telas do próprio menu (migração 114). O resto leva à primeira tela da pessoa
function SoDoMenu({ children }: { children: ReactNode }) {
  const { perfil } = useAuth();
  const { pathname } = useLocation();
  return perfil && !podeAbrir(perfil, pathname) ? <Navigate to={inicioInterno(perfil)} replace /> : <>{children}</>;
}
// As conversas do WhatsApp são do gerente de parcerias (30/12/2026): a Diretoria não abre nem pelo endereço direto
function SoRotina({ children }: { children: ReactNode }) {
  const { perfil } = useAuth();
  return perfil?.is_diretor ? <Navigate to={inicioInterno(perfil)} replace /> : <>{children}</>;
}

function Protegida({ publico, children }: { publico: "interno" | "parceiro"; children: ReactNode }) {
  const { session, perfil, carregando } = useAuth();
  if (carregando) return <Carregando />;
  if (!session) return <Navigate to="/login" replace />;
  if (!perfil) return <SemAcesso />;
  if (publico === "interno" && perfil.papel === "parceiro") return <Navigate to="/parceiro" replace />;
  if (publico === "parceiro" && perfil.papel !== "parceiro") return <Navigate to="/app" replace />;
  // Acesso com prazo (21/12/2026, migração 89): depois do último dia a área fecha; o banco também deixa de reconhecer a conta
  if (perfil.acesso_ate && perfil.acesso_ate < hojeISO()) return <AcessoEncerrado ate={perfil.acesso_ate} />;
  // Senha provisória (17/12/2026): a pessoa entra direto; a janela e a faixa de troca ficam nos layouts (AvisoSenhaProvisoria)
  return <>{children}</>;
}

// Raiz do domínio: quem não entrou vê a página do portal (Entrar e Cadastrar no menu); quem entrou vai para a sua área
function Inicio() {
  const { session, perfil, carregando } = useAuth();
  if (carregando) return <Carregando />;
  if (!session) return <Navigate to="/parceiros" replace />;
  if (!perfil) return <SemAcesso />;
  return <Navigate to={perfil.papel === "parceiro" ? "/parceiro" : "/app"} replace />;
}

// Endereços do curso até 25/12/2026, ainda em avisos e mensagens já enviados
// Possíveis clientes virou parte de Mensagens (01/2027): o endereço antigo leva a conversa junto
function ParaMensagens() {
  const { search } = useLocation();
  return <Navigate to={`/app/mensagens${search}`} replace />;
}
function IndicacaoAntiga() {
  const { id } = useParams();
  return <Navigate to={`/app/oportunidades/o/${id}`} replace />;
}
function CursoAntigo() {
  const { trilha } = useParams();
  const { hash } = useLocation();
  return <Navigate to={`/parceiro/curso${trilha && trilha !== "como_vender" ? `/${trilha}` : ""}${hash === "#prova" ? "?aula=prova" : ""}`} replace />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <BrowserRouter>
            <SincronizarTema />
            <FaixaVerComo />
            <Suspense fallback={<Carregando />}>
              <Routes>
                <Route path="/" element={<Inicio />} />
                <Route path="/login" element={<Login />} />
                {/* 17/12/2026: o endereço antigo do login continua valendo para os acessos já enviados */}
                <Route path="/entrar" element={<Navigate to="/login" replace />} />
                <Route path="/ver-como" element={<VerComo />} />
                <Route path="/redefinir-senha" element={<RedefinirSenha />} />
                <Route path="/r/:token" element={<PaginaRfp />} />
                <Route path="/i/:token" element={<IndicacaoLink />} />
                <Route path="/parceiros" element={<LandingParceiros />} />
                <Route path="/parceiros/crm-erp" element={<LandingParceiros campanha="crm-erp" />} />
                {/* Entrada única pela página do portal (26/11/2026): os endereços da comunidade levam a ela */}
                <Route path="/comunidade" element={<Navigate to="/parceiros" replace />} />
                <Route path="/comunidade/cadastro" element={<Navigate to="/parceiros#cadastro" replace />} />
                <Route path="/comunidade/termo" element={<TextoLegalParceiros qual="uso" />} />
                <Route path="/c/:codigo" element={<LandingCliente />} />
                <Route path="/c/:codigo/plano" element={<FormularioEmpresa />} />
                <Route path="/certificado/:codigo" element={<Certificado />} />
                <Route path="/parceiros/termo" element={<TextoLegalParceiros qual="termo" />} />
                <Route path="/parceiros/privacidade" element={<TextoLegalParceiros qual="privacidade" />} />
                <Route path="/app" element={<Protegida publico="interno"><SoDoMenu><AppLayout /></SoDoMenu></Protegida>}>
                  <Route index element={<InicioInterno />} />
                  <Route path="tarefas" element={<SoRotina><Tarefas /></SoRotina>} />
                  <Route path="resultados" element={<Resultados />} />
                  <Route path="comunidade" element={<VitrineInterna />} />
                  <Route path="comunidade/:id" element={<PParceiroComunidade interno />} />
                  <Route path="links" element={<Navigate to="/app/comunidade" replace />} />
                  <Route path="formacao" element={<Navigate to="/app/comunidade" replace />} />
                  <Route path="formacao/aulas" element={<HFormacao />} />
                  <Route path="formacao/aulas/trilha/:slug" element={<HTrilha />} />
                  <Route path="formacao/aulas/:slug" element={<HConteudo />} />
                  <Route path="formacao/metodo" element={<Navigate to="/app/hub/roteiro" replace />} />
                  <Route path="formacao/ferramentas" element={<HFerramentas />} />
                  <Route path="formacao/ferramentas/:slug" element={<HFerramenta />} />
                  <Route path="consultoria" element={<IHoje />} />
                  <Route path="consultoria/clientes" element={<IClientes />} />
                  <Route path="consultoria/clientes/:id" element={<ICliente />} />
                  <Route path="consultoria/clientes/:id/reuniao/:reuniao" element={<IReuniao />} />
                  <Route path="consultoria/metodo" element={<IMetodo />} />
                  <Route path="consultoria/metodo/aula/:codigo" element={<IAula />} />
                  <Route path="consultoria/metodo/:passo" element={<IPasso />} />
                  <Route path="consultoria/consultores" element={<IConsultores />} />
                  <Route path="hub" element={<Navigate to="/app/hub/empresas" replace />} />
                  <Route path="hub/empresas" element={<HEmpresas />} />
                  <Route path="hub/empresas/:id" element={<HCliente />} />
                  <Route path="hub/conteudos" element={<HConteudos />} />
                  <Route path="hub/roteiro" element={<HRoteiro />} />
                  <Route path="conversas" element={<SoRotina><Conversas /></SoRotina>} />
                  <Route path="mensagens" element={<SoRotina><Mensagens /></SoRotina>} />
                  <Route path="conversas/clientes" element={<SoRotina><ParaMensagens /></SoRotina>} />
                  <Route path="preparar" element={<SoRotina><Preparar /></SoRotina>} />
                  <Route path="candidatos" element={<Navigate to="/app/candidatos/funil" replace />} />
                  <Route path="candidatos/campanhas" element={<Campanhas />} />
                  <Route path="candidatos/funil" element={<FunilEntrada />} />
                  <Route path="candidatos/formulario" element={<Navigate to="/app/oportunidades/wise" replace />} />
                  <Route path="candidatos/origens" element={<Navigate to="/app/candidatos/campanhas" replace />} />
                  <Route path="diagnosticos" element={<Navigate to="/app/oportunidades/wise" replace />} />
                  <Route path="programa/paginas" element={<Navigate to="/app/candidatos/campanhas" replace />} />
                  <Route path="catalogo" element={<Navigate to="/app/comunidade" replace />} />
                  <Route path="catalogo/pedidos" element={<Navigate to="/app/comunidade" replace />} />
                  <Route path="catalogo/clientes" element={<ClientesGrupo />} />
                  <Route path="catalogo/membros" element={<MembrosComunidade />} />
                  <Route path="programa/ver-como" element={<Navigate to="/app/usuarios" replace />} />
                  <Route path="parceiros" element={<Parceiros />} />
                  <Route path="parceiros/:id" element={<FichaParceiro />} />
                  <Route path="oportunidades" element={<Navigate to="/app/oportunidades/wise" replace />} />
                  <Route path="oportunidades/wise" element={<FunilOportunidades />} />
                  <Route path="oportunidades/parceiros" element={<Navigate to="/app/rfp" replace />} />
                  <Route path="oportunidades/o/:id" element={<Oportunidade />} />
                  <Route path="recebidas" element={<RedirecionarOportunidade funil="wise" />} />
                  <Route path="indicacoes" element={<RedirecionarOportunidade funil="parceiros" />} />
                  {/* Avisos antigos da rotina diária ainda apontam para cá */}
                  <Route path="indicacoes/:id" element={<IndicacaoAntiga />} />
                  <Route path="rfp" element={<QuadroRfp />} />
                  <Route path="rfp/:id" element={<PedidoRfp />} />
                  <Route path="comissoes" element={<Comissoes />} />
                  <Route path="guia" element={<Guia />} />
                  <Route path="guia/:processo" element={<Guia />} />
                  <Route path="base" element={<SoRotina><BaseParceiros /></SoRotina>} />
                  <Route path="base-ativa" element={<BaseAtiva />} />
                  <Route path="base-ativa/:id" element={<CicloBaseAtiva />} />
                  <Route path="contrato" element={<Navigate to="/app/candidatos/funil" replace />} />
                  <Route path="contrato/minuta" element={<ContratoPadrao />} />
                  <Route path="pendencias" element={<Navigate to="/app/tarefas" replace />} />
                  {/* Telas que saíram na simplificação de 28/11/2026: os endereços antigos levam à tela que ficou com a função */}
                  {[["meu-painel", "/app/parceiros"], ["atividades", "/app/parceiros"], ["cruzamento", "/app/parceiros"], ["maturidade", "/app/painel"], ["ranking", "/app/painel"], ["programa/wireframe", "/app"],
                    ["importar", "/app/parceiros"], ["painel", "/app/resultados"], ["resultado", "/app/resultados"], ["custos", "/app/resultados"],
                    ["configuracoes", "/app"], ["acoes", "/app/parceiros"]].map(([de, para]) => <Route key={de} path={de} element={<Navigate to={para} replace />} />)}
                  <Route path="usuarios" element={<Usuarios />} />
                  <Route path="conta" element={<Conta />} />
                  <Route path="notificacoes" element={<Notificacoes />} />
                  <Route path="capacitacao" element={<Navigate to="/app/usuarios" replace />} />
                  <Route path="comunicados" element={<Comunicados />} />
                  <Route path="vitrine" element={<Vitrine />} />
                  <Route path="modelo-e-processos" element={<ModeloProcessos />} />
                </Route>
                <Route path="/parceiro" element={<Protegida publico="parceiro"><ParceiroLayout /></Protegida>}>
                  <Route index element={<PInicio />} />
                  <Route path="catalogo" element={<PCatalogo />} />
                  <Route path="catalogo/:id" element={<PParceiroComunidade />} />
                  <Route path="consultoria" element={<PMinhaConsultoria />} />
                  <Route path="wise-makers" element={<PConhecer />} />
                  <Route path="pedidos" element={<PPedidos />} />
                  <Route path="onboarding" element={<Navigate to="/parceiro" replace />} />
                  <Route path="curso" element={<PCurso />} />
                  <Route path="curso/:trilha" element={<PCurso />} />
                  <Route path="capacitacao/:trilha" element={<CursoAntigo />} />
                  <Route path="indicar" element={<PIndicar />} />
                  <Route path="regras" element={<PRegras />} />
                  <Route path="tornar-se-parceiro" element={<PTornarSeParceiro />} />
                  <Route path="contrato" element={<PContrato />} />
                  <Route path="comunicados" element={<PComunicados />} />
                  <Route path="clientes" element={<PClientes />} />
                  <Route path="clientes/:id" element={<PCliente />} />
                  <Route path="clientes/:id/plano" element={<PPlanoDoCliente />} />
                  <Route path="comissoes" element={<PComissoes />} />
                  <Route path="parceria" element={<PParceria />} />
                  <Route path="marca" element={<PMarca />} />
                  <Route path="contas" element={<PContas />} />
                  <Route path="rfp" element={<PRfp />} />
                  <Route path="rfp/:id" element={<PRfpPedido />} />
                  <Route path="contratacoes" element={<PContratacoes />} />
                  <Route path="contratacoes/:id" element={<PContratacao />} />
                  <Route path="diagnostico" element={<HDiagnostico />} />
                  <Route path="plano" element={<HPlano />} />
                  <Route path="objetivos" element={<HObjetivos />} />
                  <Route path="cronograma" element={<HCronograma />} />
                  <Route path="resultados" element={<HResultados />} />
                  <Route path="resultados/relatorio" element={<HRelatorio />} />
                  <Route path="tarefas" element={<HTarefas />} />
                  <Route path="empresa" element={<HMinhaEmpresa />} />
                  <Route path="equipe" element={<HEquipe />} />
                  <Route path="formacao" element={<HFormacao />} />
                  <Route path="formacao/metodo" element={<HMetodo />} />
                  <Route path="formacao/trilha/:slug" element={<HTrilha />} />
                  <Route path="formacao/:slug" element={<HConteudo />} />
                  <Route path="ferramentas" element={<HFerramentas />} />
                  <Route path="ferramentas/:slug" element={<HFerramenta />} />
                  {[["rfps", "/parceiro/rfp"], ["ranking", "/parceiro"], ["pesquisa", "/parceiro"], ["cruzamento", "/parceiro"], ["ofertas", "/parceiro/ficha"],
                    ["nivel", "/parceiro/regras"], ["indicacoes", "/parceiro/clientes"], ["acoes", "/parceiro"], ["contrapartidas", "/parceiro/parceria"], ["materiais", "/parceiro/curso"], ["capacitacao", "/parceiro/curso"], ["ganhos", "/parceiro/clientes"], ["indicar/registrar", "/parceiro/indicar"], ["usuarios", "/parceiro"]]
                    .map(([de, para]) => <Route key={de} path={de} element={<Navigate to={para} replace />} />)}
                  <Route path="ficha" element={<PFicha />} />
                  <Route path="notificacoes" element={<Notificacoes />} />
                  <Route path="conta" element={<Conta />} />
                </Route>
                <Route path="*" element={<NaoEncontrada />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
          <Toaster richColors position="top-center" />
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
