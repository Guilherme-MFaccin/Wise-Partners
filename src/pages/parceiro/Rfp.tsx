import { Mail } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { CLASSE_CARD } from "@/components/painel/Blocos";
import {
  AJUDA_ETAPA_RFP, ETAPAS_RFP_ABERTAS, NOME_ETAPA_RFP, useRfpPortal, type EtapaRfp, type PedidoDoCliente, type Requisito,
} from "@/components/rfp/funil";
import { TrilhaMarcos } from "@/components/rfp/Trilha";
import { processoDe, type EtapaVenda } from "@/components/rfp/processos";
import { agoraDoFornecedor, colunaFornecedor, rotuloSituacao, tomSituacao } from "@/components/rfp/trilha";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { CartaoKanban, Kanban } from "@/components/kit/Kanban";
import { Linha } from "@/components/kit/Lista";
import { data as dataCurta, dataHora } from "@/lib/formato";
import { cn } from "@/lib/utils";

// RFP na área da empresa. Quem fornece vê um quadro com os pedidos em que foi chamado (27/12/2026) e abre cada um na própria página:
// só a participação dela, nunca os outros fornecedores nem quantos são. As colunas seguem o processo de venda da empresa (processos.ts). O cliente acompanha o próprio pedido inteiro.
export default function RfpPortal() {
  const { perfil } = useAuth();
  const consulta = useRfpPortal();
  if (!perfil?.parceiro_id) return <div><Cabecalho titulo="RFP" /><Vazio titulo="Sem permissão">Esta tela é das empresas cadastradas no portal.</Vazio></div>;
  const { como_cliente, como_fornecedor, processo } = consulta.data ?? { como_cliente: [], como_fornecedor: [], processo: "geral" };
  const etapas = processoDe(processo).etapas;
  const cliente = como_cliente.length > 0;
  const encerrados = como_fornecedor.filter((p) => colunaFornecedor(p.minha, p.etapa) === "encerrado");

  return (
    <div>
      <Cabecalho titulo="RFP"
        descricao={cliente ? "Em que etapa está a escolha do seu sistema e qual é o próximo passo?" : "Em que pé está cada empresa que pediu proposta para você?"} />
      {consulta.isLoading ? <EsqueletoTela blocos={["h-96"]} rotulo="Carregando os pedidos de RFP" />
        : consulta.error ? <ErroCarga erro={consulta.error} aoTentar={() => consulta.refetch()} />
        : (
        <div className="space-y-8">
          {como_cliente.map((p) => <PedidoCliente key={p.id} p={p} />)}
          {(como_fornecedor.length > 0 || !cliente) && (
            <section aria-label="Pedidos em que a sua empresa é fornecedora" className="space-y-6">
              {cliente && <h2 className="text-lg font-semibold">Como fornecedora</h2>}
              {!como_fornecedor.length && (
                <div className="rounded-[22px] border border-border bg-card p-6 sm:p-8">
                  <h2 className="text-balance text-2xl font-semibold tracking-[-0.02em]">O primeiro pedido aparece aqui</h2>
                  <p className="mt-2 max-w-[62ch] text-[0.9375rem] leading-relaxed text-muted-foreground">Quando um cliente da Wise procurar uma solução como a sua, você recebe um convite. Estas são as etapas até o contrato: toque no "i" para ver o que cada uma espera.</p>
                </div>
              )}
              <Kanban rotulo="Pedidos por etapa" chave={(p) => p.participante_id} vazio="Nenhum pedido aqui"
                colunas={etapas.map((e, i) => ({ id: e.chave, titulo: e.titulo, ajuda: <AjudaDaEtapa e={e} seguinte={etapas[i + 1]} />, itens: como_fornecedor.filter((p) => colunaFornecedor(p.minha, p.etapa) === e.chave) }))}
                cartao={(p) => (
                  <CartaoKanban to={`/parceiro/rfp/${p.id}`} nome={p.cliente} logo={p.cliente_logo} titulo={p.minha.solucao ?? p.titulo} frase={agoraDoFornecedor(p.minha, p.etapa, p.cliente).frase}
                    aviso={colunaFornecedor(p.minha, p.etapa) === "convite" ? "Novo" : undefined} rodape={p.minha.proposta_valor ?? undefined} />
                )} />
              {como_fornecedor.length > 0 && <p className="text-[0.9375rem] text-muted-foreground">Quem move os cartões é a Wise. Teve novidade? Abra o cliente e conte.</p>}
              {encerrados.length > 0 && (
                <Dobras className="max-w-2xl"><Dobra titulo={encerrados.length === 1 ? "1 pedido encerrado" : `${encerrados.length} pedidos encerrados`}>
                  <ul className="-mx-4 -mb-4 divide-y divide-border border-t border-border">{encerrados.map((p) => (
                    <Linha key={p.participante_id} to={`/parceiro/rfp/${p.id}`} frente={<AvatarEmpresa nome={p.cliente} caminho={p.cliente_logo} className="rounded-[12px]" />} titulo={p.cliente} detalhe={agoraDoFornecedor(p.minha, p.etapa, p.cliente).frase} />
                  ))}</ul>
                </Dobra></Dobras>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}

// O "i" de cada coluna: por que o cliente está ali, quem faz o quê agora e o que leva à coluna seguinte
function AjudaDaEtapa({ e, seguinte }: { e: EtapaVenda; seguinte?: EtapaVenda }) {
  const linhas = [["Já aconteceu", e.chegou], [seguinte ? "Falta" : "E agora", e.falta], ...(seguinte ? [[`Vai para ${seguinte.titulo}`, `Quando ${e.passa}.`]] : [])];
  return (
    <dl className="space-y-3.5 text-[0.9375rem] leading-snug">
      {linhas.map(([rotulo, texto]) => <div key={rotulo}><dt className="text-[0.8125rem] text-muted-foreground">{rotulo}</dt><dd className="mt-0.5">{texto}</dd></div>)}
    </dl>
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
            {p.participantes.map((x) => (
              <li key={x.id} className="rounded-[12px] border p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <AvatarEmpresa nome={x.nome} caminho={x.logo_caminho} tamanho="sm" />
                    <div className="min-w-0">
                      <p className="font-semibold leading-snug">{x.nome}</p>
                      {x.empresa && x.empresa !== x.nome && <p className="truncate text-xs text-muted-foreground">{x.empresa}</p>}
                    </div>
                  </div>
                  <Pilula tom={tomSituacao(x)}>{rotuloSituacao(x)}</Pilula>
                </div>
                <TrilhaMarcos p={x} nome={x.nome} className="mt-3" />
                {x.solucao && <p className="mt-2 text-sm text-muted-foreground">{x.solucao}</p>}
                {x.proposta_valor && <p className="mt-2 text-sm"><span className="text-muted-foreground">Proposta: </span><span className="font-medium">{x.proposta_valor}</span></p>}
                {x.proposta_resumo && <p className="mt-1 whitespace-pre-line text-sm">{x.proposta_resumo}</p>}
                {x.demonstracao_em && <p className="mt-1 text-sm"><span className="text-muted-foreground">Demonstração: </span>{dataHora(x.demonstracao_em)}</p>}
              </li>
            ))}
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
