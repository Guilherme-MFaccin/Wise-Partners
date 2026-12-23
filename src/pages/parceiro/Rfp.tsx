import { Check, Mail } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { CLASSE_CARD } from "@/components/painel/Blocos";
import {
  AJUDA_ETAPA_RFP, ETAPAS_RFP_ABERTAS, NOME_ETAPA_RFP, NOME_SITUACAO, TOM_SITUACAO, useRfpPortal,
  type EtapaRfp, type PedidoDoCliente, type PedidoDoFornecedor, type Requisito,
} from "@/components/rfp/funil";
import { TrilhaMarcos } from "@/components/rfp/Trilha";
import { rotuloSituacao, situacaoAtual } from "@/components/rfp/trilha";
import { data as dataCurta, dataHora } from "@/lib/formato";
import { cn } from "@/lib/utils";

// RFP na área da empresa (09/12/2026). O cliente acompanha o próprio pedido: etapa, requisitos, todos os fornecedores e o
// histórico que a Wise abriu para ele. O fornecedor vê só a própria participação: nunca os outros nem quantos são.
export default function RfpPortal() {
  const { perfil } = useAuth();
  const consulta = useRfpPortal();
  if (!perfil?.parceiro_id) return <div><Cabecalho titulo="RFP" /><Vazio titulo="Sem permissão">Esta tela é das empresas cadastradas no portal.</Vazio></div>;
  if (consulta.isLoading) return <Carregando texto="Carregando os pedidos de RFP" />;
  if (consulta.error) return <ErroCarga erro={consulta.error} aoTentar={() => consulta.refetch()} />;
  const { como_cliente, como_fornecedor } = consulta.data ?? { como_cliente: [], como_fornecedor: [] };
  const cliente = como_cliente.length > 0;

  return (
    <div>
      <Cabecalho titulo="RFP"
        descricao={cliente
          ? "Em que etapa está a escolha do seu sistema, quem são os fornecedores e qual o próximo passo?"
          : "Em que RFPs a sua empresa foi convidada e como está a sua participação em cada um?"} />
      {!cliente && !como_fornecedor.length ? (
        <Vazio titulo="Nenhum RFP por enquanto">Quando a Wise abrir um RFP para a sua empresa ou convidar a sua empresa como fornecedora, ele aparece aqui.</Vazio>
      ) : (
        <div className="space-y-8">
          {como_cliente.map((p) => <PedidoCliente key={p.id} p={p} />)}
          {como_fornecedor.length > 0 && (
            <section aria-labelledby="rfp-fornecedor" className="space-y-4">
              {cliente && <h2 id="rfp-fornecedor" className="text-lg font-semibold">Como fornecedora</h2>}
              {!cliente && <h2 id="rfp-fornecedor" className="sr-only">Como fornecedora</h2>}
              {como_fornecedor.map((p) => <PedidoFornecedor key={`${p.id}-${p.participante_id}`} p={p} />)}
            </section>
          )}
        </div>
      )}
    </div>
  );
}

// Linha das etapas: feitas com o tique, a atual em destaque. Contratado e cancelado fecham a linha.
function Etapas({ etapa }: { etapa: EtapaRfp }) {
  const linha: EtapaRfp[] = [...ETAPAS_RFP_ABERTAS, etapa === "cancelado" ? "cancelado" : "contratado"];
  const atual = linha.indexOf(etapa);
  return (
    <div>
      <ol className="grid grid-cols-6 gap-1" aria-label="Etapas do RFP">
        {linha.map((e, i) => (
          <li key={e} className="min-w-0" aria-current={i === atual ? "step" : undefined}>
            <span className={cn("block h-1.5 rounded-full", i < atual ? "bg-menta-500/60" : i === atual ? (etapa === "cancelado" ? "bg-muted-foreground" : "bg-menta-500") : "bg-muted")} />
            <span className={cn("mt-1.5 hidden truncate text-[0.6875rem] sm:block", i === atual ? "font-semibold text-foreground" : "text-muted-foreground")}>{NOME_ETAPA_RFP[e]}</span>
            <span className="sr-only">{NOME_ETAPA_RFP[e]}{i < atual ? ", feita" : i === atual ? ", etapa atual" : ""}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-sm"><span className="font-semibold sm:hidden">{NOME_ETAPA_RFP[etapa]}. </span><span className="text-muted-foreground">{AJUDA_ETAPA_RFP[etapa]}</span></p>
    </div>
  );
}

function Requisitos({ lista }: { lista: Requisito[] }) {
  if (!lista.length) return null;
  return (
    <div>
      <h3 className="text-sm font-semibold">O que o sistema precisa resolver</h3>
      <ol className="mt-2 space-y-2">
        {lista.map((r, i) => (
          <li key={i} className="flex gap-3 text-sm">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold tabular-nums">{i + 1}</span>
            <span className="min-w-0"><span className="font-medium">{r.titulo}</span>{r.texto && <span className="block text-muted-foreground">{r.texto}</span>}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Consultor({ c }: { c: { nome: string; email: string | null } | null }) {
  if (!c) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
      Quem acompanha pela Wise: <span className="font-medium text-foreground">{c.nome}</span>
      {c.email && <a href={`mailto:${c.email}`} className="inline-flex min-h-11 min-w-0 items-center gap-1 break-all underline-offset-2 hover:underline"><Mail className="size-3.5 shrink-0" aria-hidden />{c.email}</a>}
    </p>
  );
}

function PedidoCliente({ p }: { p: PedidoDoCliente }) {
  return (
    <article className={cn(CLASSE_CARD, "space-y-5 p-4 sm:p-6")} aria-labelledby={`rfp-${p.id}`}>
      <header className="space-y-1">
        <h2 id={`rfp-${p.id}`} className="text-xl font-semibold leading-tight">{p.titulo}</h2>
        <p className="whitespace-pre-line text-sm text-muted-foreground">{p.necessidade}</p>
      </header>
      <Etapas etapa={p.etapa} />
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        {p.prazo_decisao && <div><dt className="text-muted-foreground">Decisão até</dt><dd className="font-medium">{dataCurta(p.prazo_decisao)}</dd></div>}
        {p.investimento && <div><dt className="text-muted-foreground">Investimento previsto</dt><dd className="font-medium">{p.investimento}</dd></div>}
      </dl>
      <Requisitos lista={p.requisitos} />

      <section aria-labelledby={`forn-${p.id}`}>
        <h3 id={`forn-${p.id}`} className="text-sm font-semibold">Fornecedores</h3>
        {p.participantes.length ? (
          <ul className="mt-2 grid gap-3 md:grid-cols-2">
            {p.participantes.map((x) => { const sit = situacaoAtual(x); return (
              <li key={x.id} className="rounded-[12px] border p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <AvatarEmpresa nome={x.nome} caminho={x.logo_caminho} tamanho="sm" />
                    <div className="min-w-0">
                      <p className="font-semibold leading-snug">{x.nome}</p>
                      {x.empresa && x.empresa !== x.nome && <p className="truncate text-xs text-muted-foreground">{x.empresa}</p>}
                    </div>
                  </div>
                  <Pilula tom={TOM_SITUACAO[sit]}>{rotuloSituacao(x)}</Pilula>
                </div>
                <TrilhaMarcos p={x} nome={x.nome} className="mt-3" />
                {x.solucao && <p className="mt-2 text-sm text-muted-foreground">{x.solucao}</p>}
                {x.proposta_valor && <p className="mt-2 text-sm"><span className="text-muted-foreground">Proposta: </span><span className="font-medium">{x.proposta_valor}</span></p>}
                {x.proposta_resumo && <p className="mt-1 whitespace-pre-line text-sm">{x.proposta_resumo}</p>}
                {x.demonstracao_em && <p className="mt-1 text-sm"><span className="text-muted-foreground">Demonstração: </span>{dataHora(x.demonstracao_em)}</p>}
              </li>
            ); })}
          </ul>
        ) : <p className="mt-2 text-sm text-muted-foreground">A Wise ainda está escolhendo os fornecedores que vão concorrer.</p>}
      </section>

      {p.historico.length > 0 && (
        <section aria-labelledby={`hist-${p.id}`}>
          <h3 id={`hist-${p.id}`} className="text-sm font-semibold">O que já aconteceu</h3>
          <ol className="mt-3 space-y-3 border-l pl-4">
            {p.historico.map((h, i) => (
              <li key={i} className="relative">
                <span className="absolute -left-[21px] top-1.5 size-2.5 rounded-full border-2 border-background bg-muted-foreground/60" aria-hidden />
                <p className="text-sm font-medium">{h.titulo}</p>
                {h.texto && <p className="mt-0.5 whitespace-pre-line text-sm text-muted-foreground">{h.texto}</p>}
                <p className="mt-0.5 text-xs text-muted-foreground">{dataCurta(h.data)}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
      <Consultor c={p.consultor} />
    </article>
  );
}

function PedidoFornecedor({ p }: { p: PedidoDoFornecedor }) {
  const m = p.minha;
  const sit = situacaoAtual(m);
  return (
    <article className={cn(CLASSE_CARD, "space-y-5 p-4 sm:p-6")} aria-labelledby={`rfpf-${p.participante_id}`}>
      <header className="flex items-start gap-3">
        <AvatarEmpresa nome={p.cliente} caminho={p.cliente_logo} tamanho="md" />
        <div className="min-w-0">
          <h2 id={`rfpf-${p.participante_id}`} className="text-xl font-semibold leading-tight">{p.titulo}</h2>
          <p className="text-sm text-muted-foreground">Cliente: {p.cliente}</p>
        </div>
      </header>
      <p className="whitespace-pre-line text-sm">{p.necessidade}</p>
      <Etapas etapa={p.etapa} />
      <Requisitos lista={p.requisitos} />
      <section className="rounded-[12px] border bg-muted/30 p-4" aria-labelledby={`minha-${p.participante_id}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id={`minha-${p.participante_id}`} className="text-sm font-semibold">A sua participação: {m.nome}</h3>
          <Pilula tom={TOM_SITUACAO[sit]} className="gap-1">{sit === "escolhido" && <Check className="size-3" aria-hidden />}{rotuloSituacao(m)}</Pilula>
        </div>
        <TrilhaMarcos p={m} nome={m.nome} className="mt-4" />
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-muted-foreground">Proposta</dt><dd className="font-medium">{m.proposta_valor ?? "Ainda não registrada"}</dd></div>
          <div><dt className="text-muted-foreground">Demonstração</dt><dd className="font-medium">{m.demonstracao_em ? dataHora(m.demonstracao_em) : "A combinar com a Wise"}</dd></div>
          {p.prazo_decisao && <div><dt className="text-muted-foreground">Decisão do cliente até</dt><dd className="font-medium">{dataCurta(p.prazo_decisao)}</dd></div>}
        </dl>
        {m.proposta_resumo && <p className="mt-3 whitespace-pre-line text-sm">{m.proposta_resumo}</p>}
        <p className="mt-3 text-xs text-muted-foreground">Para mandar ou mudar a proposta, fale com quem acompanha o RFP pela Wise.</p>
      </section>
      <Consultor c={p.consultor} />
    </article>
  );
}
