import { useEffect } from "react";
import { Navigate, useParams } from "react-router-dom";
import { CalendarClock, ExternalLink, MapPin } from "lucide-react";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { AvatarEmpresa, CapaEmpresa } from "@/components/catalogo/Componentes";
import { BotaoContato, CartaoContato } from "@/components/app-parceiro/FalarComWise";
import type { Contato } from "@/components/app-parceiro/dados";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { LinhaDeEtapas } from "@/components/kit/LinhaDeEtapas";
import { useRfpPortal, type PedidoDoFornecedor } from "@/components/rfp/funil";
import { agoraDoFornecedor, noFuturo, passosDoFornecedor } from "@/components/rfp/trilha";
import { data, dataHora } from "@/lib/formato";
import { definirTituloTela } from "@/lib/tituloTela";

// Um pedido de RFP visto por quem fornece (27/12/2026): quem é o cliente, em que passo está, o que falta para fechar e o que o cliente
// precisa resolver. Quem atualiza é o time da Wise; daqui a empresa conta a novidade pelo WhatsApp.
export default function RfpPedido() {
  const { id } = useParams();
  const q = useRfpPortal();
  if (q.isLoading) return <EsqueletoTela blocos={["h-96", "h-40", "h-72"]} rotulo="Carregando o pedido" />;
  if (q.error) return <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />;
  const p = q.data?.como_fornecedor.find((x) => x.id === id);
  if (!p && q.data?.como_cliente.some((x) => x.id === id)) return <Navigate to="/parceiro/rfp" replace />;
  if (!p) return <Vazio titulo="Pedido não encontrado">Ele pode ter sido retirado ou não fazer parte da sua empresa.</Vazio>;
  return <Pedido p={p} contato={q.data!.contato} />;
}

const caixa = "rounded-[24px] border border-border bg-card p-5 sm:p-7";
const semProtocolo = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

function Pedido({ p, contato }: { p: PedidoDoFornecedor; contato: Contato }) {
  useEffect(() => definirTituloTela(p.titulo), [p.titulo]);
  const m = p.minha;
  const agora = agoraDoFornecedor(m, p.etapa, p.cliente);
  // A data só aparece enquanto está por vir: depois, a linha de etapas já mostra o dia
  const demoMarcada = noFuturo(m.demonstracao_em, Date.now());
  const local = [p.cliente_cidade, p.cliente_uf].filter(Boolean).join(", ");
  const site = p.cliente_site ? (/^https?:/.test(p.cliente_site) ? p.cliente_site : `https://${p.cliente_site}`) : null;
  const novidade = `Olá! Tenho uma novidade sobre o pedido da ${p.cliente} (${p.titulo}).`;
  return (
    <article className="space-y-5 sm:space-y-6">
      <header className="overflow-hidden rounded-[28px] border border-border bg-card">
        <CapaEmpresa caminho={p.cliente_banner} area="vendas" className="h-28 sm:h-44" />
        <div className="px-5 pb-6 sm:px-8 sm:pb-9">
          <AvatarEmpresa nome={p.cliente} caminho={p.cliente_logo} tamanho="lg" className="relative -mt-10 size-20 rounded-[22px] p-1.5 shadow-md ring-1 ring-border text-xl sm:-mt-14 sm:size-28 sm:rounded-[28px] sm:p-2" />
          <h1 className="mt-4 text-balance break-words font-display text-[1.875rem] font-bold leading-[1.06] tracking-[-0.028em] sm:text-[2.75rem]">{p.cliente}</h1>
          <p className="mt-2 text-base text-muted-foreground sm:text-lg">{p.titulo}. O que falta para fechar?</p>
          {(local || site) && (
            <p className="mt-2 flex flex-wrap items-center gap-x-5 text-[0.9375rem] text-muted-foreground">
              {local && <span className="inline-flex min-h-9 items-center gap-1.5"><MapPin className="size-4" aria-hidden />{local}</span>}
              {site && <a href={site} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 underline-offset-4 hover:text-foreground hover:underline"><ExternalLink className="size-4" aria-hidden />{semProtocolo(site)}<span className="sr-only"> (abre em outra aba)</span></a>}
            </p>
          )}
          <div className="mt-7 border-t border-border pt-7"><LinhaDeEtapas passos={passosDoFornecedor(m)} rotulo={`Andamento com a ${p.cliente}`} /></div>
        </div>
      </header>

      <section aria-labelledby="t-agora" className="flex flex-col gap-5 rounded-[24px] bg-[rgb(var(--wise-500)/0.12)] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div className="min-w-0">
          <h2 id="t-agora" className="text-balance text-xl font-bold leading-tight tracking-[-0.02em] sm:text-2xl">{agora.frase}</h2>
          <p className="mt-1.5 max-w-[56ch] text-[0.9375rem] leading-relaxed">{agora.proximo}</p>
        </div>
        <BotaoContato contato={contato} texto={novidade} rotulo="Contar uma novidade" size="lg" className="shrink-0" />
      </section>

      <div className="grid gap-5 sm:gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-start">
        <section aria-labelledby="t-precisa" className={caixa}>
          <h2 id="t-precisa" className="text-xl font-semibold tracking-[-0.016em]">O que a {p.cliente} precisa</h2>
          <p className="mt-3 max-w-[62ch] whitespace-pre-line text-base leading-relaxed">{p.necessidade}</p>
          {p.requisitos.length > 0 && (
            <ol className="mt-6 divide-y divide-border border-t border-border">
              {p.requisitos.map((r, i) => (
                <li key={i} className="flex gap-4 py-4 last:pb-0">
                  <span aria-hidden className="w-6 shrink-0 font-display text-lg font-bold leading-6 tabular-nums text-menta-400">{i + 1}</span>
                  <span className="min-w-0"><span className="block font-semibold leading-6">{r.titulo}</span>{r.texto && <span className="mt-0.5 block text-[0.9375rem] leading-relaxed text-muted-foreground">{r.texto}</span>}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <div className="space-y-5 sm:space-y-6">
          <section aria-labelledby="t-proposta" className={caixa}>
            <h2 id="t-proposta" className="text-xl font-semibold tracking-[-0.016em]">A sua proposta</h2>
            {m.solucao && <p className="mt-1 text-[0.9375rem] text-muted-foreground">{m.solucao}</p>}
            {m.proposta_valor ? <p className="mt-4 font-display text-2xl font-bold leading-tight tracking-[-0.02em]">{m.proposta_valor}</p>
              : <p className="mt-4 text-[0.9375rem] leading-relaxed text-muted-foreground">{m.proposta_em ? `Enviada em ${data(m.proposta_em)}. O valor ainda não está registrado aqui.` : "Ainda não foi enviada. Quando mandar ao cliente, conte para a Wise."}</p>}
            {m.proposta_resumo && <p className="mt-3 whitespace-pre-line text-[0.9375rem] leading-relaxed">{m.proposta_resumo}</p>}
            {m.proposta_valor && m.proposta_em && <p className="mt-3 text-sm text-muted-foreground">Enviada em {data(m.proposta_em)}</p>}
          </section>
          {(p.prazo_decisao || demoMarcada) && (
            <section aria-labelledby="t-datas" className={caixa}>
              <h2 id="t-datas" className="flex items-center gap-2 text-xl font-semibold tracking-[-0.016em]"><CalendarClock className="size-5 text-muted-foreground" aria-hidden /> Datas</h2>
              <dl className="mt-3 divide-y divide-border text-[0.9375rem]">
                {demoMarcada && <div className="flex flex-wrap justify-between gap-x-4 py-2.5"><dt className="text-muted-foreground">Demonstração</dt><dd className="font-medium">{dataHora(m.demonstracao_em!)}</dd></div>}
                {p.prazo_decisao && <div className="flex flex-wrap justify-between gap-x-4 py-2.5"><dt className="text-muted-foreground">Decisão do cliente até</dt><dd className="font-medium">{data(p.prazo_decisao)}</dd></div>}
              </dl>
            </section>
          )}
          <CartaoContato contato={contato} texto={novidade} />
        </div>
      </div>
    </article>
  );
}
