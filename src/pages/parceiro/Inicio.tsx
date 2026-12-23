import { lazy, Suspense } from "react";
import { Link, Navigate } from "react-router-dom";
import { BookOpen, ClipboardList, MessageCircle, Send, UserPlus } from "lucide-react";
import { useAcessoHub } from "@/components/catalogo/dados";
import { useAuth } from "@/hooks/useAuth";
import { diaCurto } from "@/lib/formato";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { Atalho, Atalhos } from "@/components/kit/Atalho";
import { BotaoEsconderValores, Dinheiro } from "@/components/kit/Dinheiro";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { CaminhoSelect } from "@/components/portal/CaminhoSelect";
import { CartaoContato } from "@/components/app-parceiro/FalarComWise";
import { linkDoContato } from "@/lib/whatsapp";
import { ProximoPasso } from "@/components/app-parceiro/ProximoPasso";
import { useInicio, type DadosInicio, type Movimento } from "@/components/app-parceiro/dados";
import { MOVIMENTO } from "@/components/app-parceiro/jornada";
import { useMeuParceiro } from "@/components/portal/dados";
import { useTermosParceiro } from "@/components/contrato/termos";
import { TelaAceitarTermos } from "@/pages/parceiro/Contrato";
import { useTemRfp } from "@/components/rfp/funil";

const InicioEmpresa = lazy(() => import("@/pages/parceiro/hub/Inicio"));

// 11/12/2026: a empresa que veio pelo link de um parceiro (antigo Wise Hub) tem um Início próprio, com o plano e as tarefas
export default function Inicio() {
  const hub = useAcessoHub();
  if (hub.isLoading) return <Carregando />;
  if (hub.data?.cliente_hub) return <Suspense fallback={<Carregando />}><InicioEmpresa /></Suspense>;
  return <InicioParceiro />;
}

// Início do parceiro (25/12/2026), como a tela inicial do banco: o saldo, um próximo passo, quatro atalhos e as últimas
// movimentações. O resto do portal fica em Parceria.
function InicioParceiro() {
  const { perfil } = useAuth();
  const parceiroQ = useMeuParceiro();
  const p = parceiroQ.data;
  const rfpQ = useTemRfp();
  const ehParceiro = !!p && p.tipo_parceria !== "cliente";
  // Termos ainda não aceitos: a primeira tela são os termos de serviço com o botão de aceite (07/12/2026)
  const termosQ = useTermosParceiro(!!perfil?.parceiro_id && ehParceiro);
  const inicioQ = useInicio(ehParceiro);

  if (parceiroQ.isLoading || termosQ.isLoading || rfpQ.isLoading) return <EsqueletoTela blocos={["h-16", "h-44", "h-24", "h-56"]} rotulo="Carregando o Início" />;
  if (parceiroQ.error || !p) return <ErroCarga erro={parceiroQ.error ?? "Parceria não encontrada."} aoTentar={() => parceiroQ.refetch()} />;
  // Empresa só cliente: a área dela é a Comunidade (FO-19); com um RFP aberto, o RFP vem primeiro (09/12/2026)
  if (!ehParceiro) return <Navigate to={rfpQ.data ? "/parceiro/rfp" : "/parceiro/catalogo"} replace />;
  if (termosQ.data?.precisa) return <TelaAceitarTermos t={termosQ.data} />;

  // 23/12/2026: na parceria comercial, o Select e o link só vêm com os termos, o curso e a prova
  const emFormacao = p.tipo_parceria === "comercial" && !!p.data_assinatura && !p.select_desde;
  const d = inicioQ.data;
  // Quem ainda está no caminho do curso não vê um saldo zerado
  const mostraSaldo = !!d?.ganhos.recebe_comissao && (!emFormacao || d.ganhos.a_receber + d.ganhos.recebido > 0);
  const oi = `Oi! Aqui é ${perfil?.nome?.split(" ")[0] ?? ""}, da ${p.nome_fantasia}.`;

  return (
    <div>
      <Cabecalho titulo={`Olá, ${perfil?.nome?.split(" ")[0] ?? ""}`}
        descricao={emFormacao ? "O que falta para liberar o seu link?" : d?.ganhos.recebe_comissao === false ? "O que fazer agora?" : "Quanto você tem a receber e o que fazer agora?"} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6">
        <div className="contents lg:block lg:space-y-6">
          {emFormacao && <div className="order-1"><CaminhoSelect parceiroId={p.id} titulo="Libere o seu link" /></div>}
          {inicioQ.isLoading ? <div className="order-1"><EsqueletoTela blocos={["h-44", "h-24"]} rotulo="Carregando o seu saldo" /></div>
            : inicioQ.error ? <div className="order-1"><ErroCarga erro={inicioQ.error} aoTentar={() => inicioQ.refetch()} /></div>
            : d && <>
              {mostraSaldo && <div className="order-1"><Saldo d={d} /></div>}
              <div className="order-4">
                <Atalhos>
                  {!emFormacao && <Atalho icone={Send} rotulo="Mandar link" to="/parceiro/indicar" />}
                  <Atalho icone={UserPlus} rotulo="Registrar cliente" to="/parceiro/indicar/registrar" />
                  <Atalho icone={BookOpen} rotulo="Aulas" to="/parceiro/formacao" />
                  {linkDoContato(d.contato, oi) && <Atalho icone={MessageCircle} rotulo="Falar com a Wise" href={linkDoContato(d.contato, oi)} />}
                </Atalhos>
              </div>
              {(d.movimentos.length > 0 || !emFormacao) && <div className="order-5"><Movimentos lista={d.movimentos} /></div>}
            </>}
        </div>

        <div className="order-2 space-y-5 lg:order-none">
          {termosQ.data?.nova_versao && (
            <GrupoLinhas><Linha icone={ClipboardList} titulo="Os termos têm uma versão nova" detalhe="Leia e aceite quando puder." to="/parceiro/contrato" /></GrupoLinhas>
          )}
          {!emFormacao && d && <ProximoPasso passo={d.proximo} contato={d.contato} empresa={p.nome_fantasia} />}
          {rfpQ.data && (
            <GrupoLinhas><Linha icone={ClipboardList} titulo="A sua empresa está num RFP" detalhe="Veja o que o cliente precisa e como está a sua participação." to="/parceiro/rfp" /></GrupoLinhas>
          )}
          <div className="hidden lg:block"><CartaoContato contato={d?.contato} texto={oi} /></div>
        </div>
      </div>
    </div>
  );
}

function Saldo({ d }: { d: DadosInicio }) {
  const g = d.ganhos;
  const vazio = g.a_receber === 0 && g.recebido === 0;
  return (
    <section aria-labelledby="t-saldo" className="rounded-[22px] border border-border bg-card p-5 sm:p-6 baixa:!p-4">
      <div className="-mr-2 -mt-2 flex items-center justify-between gap-2">
        <h2 id="t-saldo" className="text-[0.9375rem] font-medium text-muted-foreground">A receber</h2>
        <BotaoEsconderValores />
      </div>
      <p className="font-display text-[clamp(1.75rem,10vw,2.5rem)] font-bold leading-none tracking-[-0.03em] sm:text-5xl"><Dinheiro valor={g.a_receber} /></p>
      {g.a_receber > 0 && (
        <p className="mt-2 text-sm text-muted-foreground">
          {g.falta_nota > 0 ? "Já tem comissão liberada. Falta a sua nota fiscal."
            : g.liberado > 0 ? "A sua nota chegou. O pagamento está a caminho."
            : "Cai depois que o pagamento do cliente compensar."}
        </p>
      )}
      {vazio && d.tabela && (
        <p className="mt-2 max-w-[46ch] text-sm leading-relaxed text-muted-foreground">
          A sua primeira comissão aparece aqui: {pct(d.tabela.pct_projeto)} do projeto ou {pct(d.tabela.pct_continuo)} da primeira mensalidade do cliente que fechar com a Wise.
        </p>
      )}
      {(g.recebido > 0 || (g.abertos > 0 && g.estimativa_min)) && (
        <dl className="mt-5 flex flex-wrap gap-x-4 gap-y-3 border-t border-border pt-4 [&>div]:min-w-[7.5rem] [&>div]:flex-1">
          <div>
            <dt className="text-[0.8125rem] text-muted-foreground">Já recebido</dt>
            <dd className="mt-0.5 text-lg font-semibold"><Dinheiro valor={g.recebido} /></dd>
          </div>
          {g.abertos > 0 && !!g.estimativa_min && (
            <div>
              <dt className="text-[0.8125rem] text-muted-foreground">Se {g.abertos === 1 ? "1 cliente fechar" : `${g.abertos} clientes fecharem`}</dt>
              <dd className="mt-0.5 text-lg font-semibold"><Dinheiro valor={g.estimativa_min} /></dd>
              <dd className="text-xs text-muted-foreground">ou mais, em estimativa</dd>
            </div>
          )}
        </dl>
      )}
    </section>
  );
}

const pct = (v: number) => `${Number(v).toLocaleString("pt-BR")}%`;

function Movimentos({ lista }: { lista: Movimento[] }) {
  if (lista.length === 0) {
    return (
      <section aria-label="Últimas movimentações" className="rounded-[18px] border border-border bg-card p-5 text-center">
        <p className="text-[0.9375rem] font-medium">Nenhuma movimentação ainda</p>
        <p className="mt-1 text-sm text-muted-foreground">Quando um cliente entrar, cada passo dele aparece aqui.</p>
      </section>
    );
  }
  return (
    <div>
      <GrupoLinhas titulo="Últimas movimentações">
        {lista.map((m) => (
          <Linha key={`${m.id}-${m.chave}`} to={`/parceiro/clientes/${m.id}`} seta={false} titulo={m.cliente} detalhe={MOVIMENTO[m.chave]}
            direita={<>
              {m.valor != null && <span className="block font-semibold"><Dinheiro valor={m.valor} /></span>}
              <span className="text-[0.8125rem] text-muted-foreground">{diaCurto(m.em)}</span>
            </>} />
        ))}
      </GrupoLinhas>
      <Link to="/parceiro/clientes" className="mt-1 inline-flex min-h-11 items-center rounded-[8px] px-1 text-[0.9375rem] font-medium text-menta-400 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Ver todos os clientes</Link>
    </div>
  );
}
