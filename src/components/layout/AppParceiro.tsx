import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ChevronLeft, ClipboardList, FileText, Handshake, Inbox, MessageCircleQuestion } from "lucide-react";
import { PainelAvisos } from "@/components/comum/PainelAvisos";
import { AvisoSenhaProvisoria } from "@/components/conta/AvisoSenhaProvisoria";
import { BarraAbas, PularParaConteudo, useTrocaDeTela } from "@/components/layout/Navegacao";
import { MenuCelular } from "@/components/layout/MenuCelular";
import { MenuLateral, useMenuRecolhido } from "@/components/layout/MenuLateral";
import { Logo } from "@/components/comum/Logo";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { useMomento } from "@/components/app-parceiro/momento";
import { usePedidosAbertos } from "@/components/catalogo/dados";
import { nomeDoServico } from "@/components/rfp/contratacao";
import { useRfpPortal } from "@/components/rfp/funil";
import { colunaFornecedor } from "@/components/rfp/trilha";
import { TopoDaTela } from "@/components/layout/TopoDaTela";
import { useAuth } from "@/hooks/useAuth";
import { useRolou } from "@/hooks/useRolou";
import { SECOES_PARCEIRO, localizar, type SecaoApp } from "@/lib/navegacao";
import { cn } from "@/lib/utils";
import { MODO_VER_COMO } from "@/integrations/supabase/client";
import { AvisoComunidade } from "@/components/acordo/Escolhas";

// Área do parceiro do programa. O menu é completo e igual para todos (24/12/2026, useMomento), em quadros claros e translúcidos com uma foto do assunto
// (27/12/2026). No computador fica na lateral e recolhe para uma coluna de ícones; no celular, a barra de baixo tem o que é do dia a
// dia e o botão Menu puxa a folha com todos os quadros. As telas de dentro têm o botão Voltar.

const FORMACAO = SECOES_PARCEIRO.filter((s) => s.id === "formacao");
const NENHUMA: SecaoApp[] = [];

// O que espera uma resposta do parceiro, em cima da primeira tela. Sem nada esperando, não aparece nada.
function Pendencias({ momento }: { momento: ReturnType<typeof useMomento> }) {
  // Só o convite que ainda não teve conversa pede alguma coisa; o resto está no quadro da aba RFP
  const rfp = useRfpPortal().data;
  const convites = rfp?.como_fornecedor.filter((p) => colunaFornecedor(p.minha, p.etapa) === "convite") ?? [];
  // Quem está comprando e já tem as propostas na mão
  const decidir = rfp?.como_cliente.filter((p) => p.etapa === "decisao") ?? [];
  const { data: pedidos = 0 } = usePedidosAbertos();
  const esperam = momento.clientesQ.data?.clientes.filter((c) => c.precisa) ?? [];
  const termos = !!momento.termosQ.data?.nova_versao;
  if (!esperam.length && !termos && !convites.length && !decidir.length && !pedidos) return null;
  return (
    <GrupoLinhas className="relative z-[1] mb-6">
      {esperam.length > 0 && <Linha icone={MessageCircleQuestion} titulo={esperam.length === 1 ? `${esperam[0].cliente} espera uma resposta sua` : `${esperam.length} clientes esperam uma resposta sua`}
        to={esperam.length === 1 ? `/parceiro/clientes/${esperam[0].id}` : "/parceiro/clientes"} />}
      {convites.length > 0 && <Linha icone={ClipboardList} titulo={convites.length === 1 ? `Convite novo de RFP: ${convites[0].cliente}` : `${convites.length} convites novos de RFP`} detalhe="Veja o que o cliente precisa"
        to={convites.length === 1 ? `/parceiro/rfp/${convites[0].id}` : "/parceiro/rfp"} />}
      {decidir.length > 0 && <Linha icone={Handshake} titulo={decidir.length === 1 ? `Hora de escolher: ${nomeDoServico(decidir[0].titulo)}` : `${decidir.length} contratações esperam a sua escolha`} detalhe="Compare as empresas que estão concorrendo"
        to={decidir.length === 1 ? `/parceiro/contratacoes/${decidir[0].id}` : "/parceiro/contratacoes"} />}
      {pedidos > 0 && <Linha icone={Inbox} titulo={pedidos === 1 ? "1 empresa quer falar com você" : `${pedidos} empresas querem falar com você`} detalhe="Pedido de contato pela Comunidade" to="/parceiro/pedidos" />}
      {termos && <Linha icone={FileText} titulo="Os termos têm uma versão nova" detalhe="Leia e aceite quando puder" to="/parceiro/contrato" />}
    </GrupoLinhas>
  );
}

// O mesmo recado na área da empresa em consultoria que também é parceira
export function PendenciasDoParceiro() {
  const momento = useMomento();
  return momento.carregando ? null : <Pendencias momento={momento} />;
}

export function AppParceiro() {
  const { perfil, sair } = useAuth();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const momento = useMomento();
  const secoes = momento.carregando ? NENHUMA : momento.secoes;
  const rolou = useRolou();
  const { recolhido, alternar, colunas } = useMenuRecolhido();
  const { conteudo, anuncio } = useTrocaDeTela(secoes);
  const atual = localizar(secoes, pathname);
  const secao = atual ? secoes[atual.secao] : undefined;
  // Tela de dentro (Regras, Termos, Comunidade...): volta para a tela do menu. As que ficam um nível abaixo já têm o próprio Voltar
  const dentro = !!secao && secao.id !== "plano" && secao.abas[0].to !== pathname
    && (secao.abas.some((a) => a.to === pathname) || /^\/parceiro\/(clientes|rfp|contratacoes)\//.test(pathname));
  // Os quadros usam a tela inteira; o resto fica na largura de leitura
  const largura = /^\/parceiro\/(clientes|rfp)\/?$/.test(pathname) ? "max-w-[92rem]" : "max-w-5xl";
  const volta = dentro ? secao!.abas[0] : null;
  const sairDaConta = async () => { await sair(); navigate("/login"); };
  const classeVoltar = "pressionavel -ml-2 inline-flex min-h-11 items-center gap-1 rounded-full pl-1 pr-3 text-[0.9375rem] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className={cn("com-barra min-h-dvh lg:grid print:block", colunas)}>
      <PularParaConteudo anuncio={anuncio} />

      <MenuLateral publico="parceiro" secoes={secoes} conta="/parceiro/conta" nome={perfil?.nome} foto={perfil?.foto_caminho} aoSair={sairDaConta} recolhido={recolhido} alternar={alternar}
        topo={<Link to="/parceiro" aria-label="Wise Partners, primeira tela" className="block w-fit rounded-[8px] px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Logo /></Link>} />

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
          {/* Aulas e Ferramentas, e o plano com os objetivos e o cronograma: as únicas abas que ficaram */}
          <TopoDaTela publico="parceiro" abas={<>
            <div className="print:hidden"><BarraAbas secoes={secao?.id === "plano" ? [secao] : FORMACAO} /></div>
            {/* Na consultoria, nada passa na frente da próxima reunião */}
            {!MODO_VER_COMO && !/^\/parceiro\/(consultoria|formacao\/)/.test(pathname) && <AvisoComunidade />}
            {pathname === momento.inicio && !search && !momento.carregando && <Pendencias momento={momento} />}
          </>}><Outlet /></TopoDaTela>
        </main>
      </div>

      {secoes.length > 0 && <MenuCelular publico="parceiro" secoes={secoes} conta="/parceiro/conta" aoSair={sairDaConta} />}
    </div>
  );
}
