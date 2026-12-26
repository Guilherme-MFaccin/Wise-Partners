import { useEffect } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { CalendarClock, ChevronRight } from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { AvatarEmpresa } from "@/components/catalogo/Componentes";
import { BotaoContato } from "@/components/app-parceiro/FalarComWise";
import type { Contato } from "@/components/app-parceiro/dados";
import { Dobra, Dobras } from "@/components/kit/Dobra";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { LinhaDeEtapas } from "@/components/kit/LinhaDeEtapas";
import { LinhaDoTempo } from "@/components/kit/LinhaDoTempo";
import { andamentoDaCompra, fraseDaEmpresa, nomeDoServico, ordenarConcorrentes, passosDaCompra } from "@/components/rfp/contratacao";
import { useRfpPortal, type ParticipanteDoCliente, type PedidoDoCliente } from "@/components/rfp/funil";
import { encerrado, passosDoFornecedor } from "@/components/rfp/trilha";
import { data } from "@/lib/formato";
import { definirTituloTela } from "@/lib/tituloTela";
import { cn } from "@/lib/utils";

// Um serviço que a empresa está contratando (26/12/2026): em que passo está, as propostas lado a lado e, fechado em dobras, o que foi
// pedido e o que já aconteceu. Quem atualiza é o time da Wise.
export default function Contratacao() {
  const { id } = useParams();
  const q = useRfpPortal();
  if (q.isLoading) return <EsqueletoTela blocos={["h-48", "h-28", "h-72"]} rotulo="Carregando a contratação" />;
  if (q.error) return <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />;
  const p = q.data?.como_cliente.find((x) => x.id === id);
  if (!p && q.data?.como_fornecedor.some((x) => x.id === id)) return <Navigate to={`/parceiro/rfp/${id}`} replace />;
  if (!p) return <Vazio titulo="Contratação não encontrada">Ela pode ter sido retirada ou não fazer parte da sua empresa.</Vazio>;
  return <Detalhe p={p} contato={q.data!.contato} />;
}

const caixa = "rounded-[24px] border border-border bg-card p-5 sm:p-7";

function Detalhe({ p, contato }: { p: PedidoDoCliente; contato: Contato }) {
  const nome = nomeDoServico(p.titulo);
  useEffect(() => definirTituloTela(nome), [nome]);
  const { frase, agora } = andamentoDaCompra(p.etapa);
  const passos = passosDaCompra(p);
  const empresas = ordenarConcorrentes(p.participantes);
  return (
    <article className="space-y-6 sm:space-y-8">
      <div>
        <Cabecalho titulo={nome} descricao="Quem está concorrendo e o que falta para contratar?" />
        {passos.length > 0 && <div className={caixa}><LinhaDeEtapas passos={passos} rotulo={`Andamento da contratação de ${nome}`} /></div>}
      </div>

      <section aria-labelledby="t-agora" className="flex flex-col gap-5 rounded-[24px] bg-[rgb(var(--wise-500)/0.12)] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div className="min-w-0">
          <h2 id="t-agora" className="text-balance text-xl font-bold leading-tight tracking-[-0.02em] sm:text-2xl">{frase}</h2>
          <p className="mt-1.5 max-w-[56ch] text-[0.9375rem] leading-relaxed">{agora}</p>
          {p.prazo_decisao && p.etapa !== "contratado" && p.etapa !== "cancelado" && (
            <p className="mt-3 flex items-center gap-2 text-[0.9375rem] font-medium"><CalendarClock className="size-4 shrink-0" aria-hidden /> Decisão até {data(p.prazo_decisao)}</p>
          )}
        </div>
        <BotaoContato contato={contato} texto={`Olá! Quero falar sobre a contratação de ${nome}.`} rotulo={p.etapa === "decisao" ? "Contar a minha escolha" : "Falar com a Wise"} size="lg" className="shrink-0" />
      </section>

      <section aria-labelledby="t-empresas">
        <h2 id="t-empresas" className="mb-4 text-xl font-semibold tracking-[-0.016em]">{empresas.length > 1 ? `${empresas.length} empresas concorrendo` : "Quem pode atender"}</h2>
        {empresas.length ? (
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{empresas.map((x) => <Empresa key={x.id} x={x} />)}</ul>
        ) : <p className={cn(caixa, "text-[0.9375rem] text-muted-foreground")}>A Wise está escolhendo as empresas que vão concorrer. Elas aparecem aqui.</p>}
      </section>

      <Dobras>
        <Dobra titulo="O que a sua empresa pediu">
          <p className="max-w-[68ch] whitespace-pre-line text-[0.9375rem]">{p.necessidade}</p>
          {p.requisitos.length > 0 && (
            <ol className="mt-4 max-w-[68ch] list-decimal space-y-3 pl-5 text-[0.9375rem] marker:font-semibold">
              {p.requisitos.map((r, i) => <li key={i} className="pl-1"><span className="font-medium text-foreground">{r.titulo}</span>{r.texto && <span className="block">{r.texto}</span>}</li>)}
            </ol>
          )}
          {p.investimento && <p className="mt-4 text-[0.9375rem]">Investimento previsto: <span className="font-medium text-foreground">{p.investimento}</span></p>}
        </Dobra>
        {p.historico.length > 0 && (
          <Dobra titulo="O que já aconteceu">
            <ol className="max-w-[68ch] space-y-4 text-[0.9375rem]">
              {p.historico.map((h, i) => (
                <li key={i}><p className="font-medium text-foreground">{h.titulo}</p>{h.texto && <p className="mt-0.5 whitespace-pre-line">{h.texto}</p>}<p className="mt-0.5 text-[0.8125rem]">{data(h.data)}</p></li>
              ))}
            </ol>
          </Dobra>
        )}
      </Dobras>
      {p.consultor && <p className="text-[0.9375rem] text-muted-foreground">Quem acompanha esta contratação pela Wise: <span className="font-medium text-foreground">{p.consultor.nome}</span></p>}
    </article>
  );
}

// Uma empresa que concorre: quem é, quanto custa e em que pé está. As datas de cada passo ficam na dobra.
function Empresa({ x }: { x: ParticipanteDoCliente }) {
  const fora = encerrado(x) && x.situacao !== "escolhido";
  return (
    <li className={cn("flex flex-col rounded-[24px] border bg-card", x.situacao === "escolhido" ? "border-menta-500" : "border-border")}>
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <AvatarEmpresa nome={x.nome} caminho={x.logo_caminho} tamanho="lg" className={cn("rounded-[16px] !border-border p-1", fora && "opacity-60 grayscale")} />
          <div className="min-w-0">
            <h3 className="break-words text-lg font-semibold leading-tight tracking-[-0.014em]">{x.nome}</h3>
            <p className="mt-0.5 text-[0.875rem] leading-snug text-muted-foreground">{fraseDaEmpresa(x)}</p>
          </div>
        </div>
        {x.solucao && <p className="mt-4 text-[0.9375rem] text-muted-foreground">{x.solucao}</p>}
        <p className={cn("mt-2 text-balance font-display text-xl font-bold leading-tight tracking-[-0.018em]", !x.proposta_valor && "font-sans text-[0.9375rem] font-normal tracking-normal text-muted-foreground")}>
          {x.proposta_valor ?? (x.proposta_em ? "Proposta recebida. O valor ainda não está registrado aqui." : "Ainda sem proposta")}
        </p>
        {x.proposta_resumo && <p className="mt-2 whitespace-pre-line text-[0.9375rem] leading-relaxed">{x.proposta_resumo}</p>}
        {x.pagina && (
          <Link to={`/parceiro/catalogo/${x.pagina}`} className="-mb-2 mt-auto inline-flex min-h-11 w-fit items-center gap-1 pt-3 text-[0.9375rem] font-semibold text-menta-400 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Conhecer a empresa<span className="sr-only">: {x.nome}</span> <ChevronRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>
      <Dobras className="rounded-none rounded-b-[23px] border-0 border-t"><Dobra titulo="Passo a passo"><div className="text-foreground"><LinhaDoTempo passos={passosDoFornecedor(x)} rotulo={`Passos com a ${x.nome}`} /></div></Dobra></Dobras>
    </li>
  );
}
