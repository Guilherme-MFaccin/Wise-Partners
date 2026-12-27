import { lazy, Suspense, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, FileText, Lock, TrendingUp, Upload } from "lucide-react";
import { ErroCarga } from "@/components/comum/Estados";
import { Segmentado } from "@/components/comum/Visoes";
import { Bloco, EsqueletoTela } from "@/components/kit/Esqueleto";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { moedaInteira, numeroBr } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { mesCurto, mesLongo, useCompartilhar, useEmpresaDoProjeto, useVendas, variacao, type Vendas } from "./dados";
import { LancarVendas } from "./LancarVendas";
import type { Metrica } from "./GraficosVendas";

// Resultados da empresa (01/2027): "A empresa está vendendo mais do que antes do plano?". O faturamento médio por mês antes e depois, a
// eficiência do time e cada vendedor. As contas vêm prontas do banco; a tela só mostra.
const BarrasDeVendas = lazy(() => import("./GraficosVendas"));
const cartao = "sombra-cartao rounded-[22px] border border-border bg-card";
const reais = (v: number | null | undefined) => (v === null || v === undefined ? "Sem dado" : moedaInteira(Math.round(v)));
const pontos = (v: number) => `${v > 0 ? "+" : v < 0 ? "-" : ""}${numeroBr(Math.abs(v))}`;

export function PainelVendas({ relatorio }: { relatorio?: string }) {
  const q = useVendas();
  const { lider, wise } = useEmpresaDoProjeto();
  const [lancar, setLancar] = useState<{ mes?: string } | null>(null);
  if (!lider) return <SoLideranca />;
  if (q.isLoading) return <EsqueletoTela blocos={["h-52", "h-28", "h-80"]} rotulo="Carregando os resultados" />;
  if (q.error || !q.data) return <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />;
  const v = q.data;
  const janela = <LancarVendas aberto={!!lancar} aoFechar={() => setLancar(null)} vendas={v} mes={lancar?.mes} />;

  if (!v.tem_dados) return <>{<SemVendas v={v} wise={wise} aoLancar={() => setLancar({})} />}{janela}</>;
  return (
    <div className="space-y-5">
      <Principal v={v} acoes={<>
        <Button className="h-11" onClick={() => setLancar({})}><Upload />Lançar vendas</Button>
        {relatorio && <Button variant="outline" className="h-11" asChild><Link to={relatorio}><FileText />Ver o relatório</Link></Button>}
      </>} />
      <Apoio v={v} />
      <Grafico v={v} aoLancar={(mes) => setLancar({ mes })} />
      <Vendedores v={v} />
      {!wise && v.parceiro && <Compartilhar v={v} />}
      {janela}
    </div>
  );
}

function SoLideranca() {
  return (
    <section className="flex flex-col items-start gap-3 rounded-[22px] border border-dashed border-border p-6">
      <Lock className="size-5 text-muted-foreground" aria-hidden />
      <h2 className="text-lg font-semibold">Só a conta principal vê o faturamento</h2>
      <p className="max-w-[60ch] text-[0.9375rem] leading-relaxed text-muted-foreground">Os objetivos, o cronograma e as tarefas continuam abertos para todas as contas da empresa.</p>
      <Button asChild variant="outline"><Link to="/parceiro/tarefas">Ver as tarefas</Link></Button>
    </section>
  );
}

function SemVendas({ v, wise, aoLancar }: { v: Vendas; wise: boolean; aoLancar: () => void }) {
  return (
    <section className={cn(cartao, "grid gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]")}>
      <div>
        <TrendingUp className="size-7 text-menta-400" aria-hidden />
        <h2 className="mt-3 text-balance text-2xl font-semibold tracking-[-0.02em]">{wise ? "A empresa ainda não lançou as vendas" : "Comece pelo retrato de antes"}</h2>
        <p className="mt-2 max-w-[52ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
          {v.inicio_plano ? "Mande as vendas dos 12 meses antes do plano e dos meses de agora." : "Mande as vendas dos últimos 12 meses, mesmo antes de o plano começar."} Sem o antes, não dá para provar o quanto a empresa cresceu.
        </p>
        <Button size="lg" className="mt-6 h-12 px-6 text-base" onClick={aoLancar}><Upload />Lançar as vendas</Button>
      </div>
      <div className="self-center">
        <h3 className="font-semibold">O que você passa a ver</h3>
        <ul className="mt-3 divide-y divide-border">
          {[["Faturamento", "A média por mês, antes e depois do plano."], ["Time", "Quantos vendem e quanto cada um traz."], ["Eficiência", "O valor médio da venda e quantas propostas viram pedido."]].map(([t, d]) => (
            <li key={t} className="py-3 first:pt-0"><p className="text-[0.9375rem] font-medium">{t}</p><p className="text-sm leading-relaxed text-muted-foreground">{d}</p></li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const periodo = (p: NonNullable<Vendas["antes"]>) => (p.de === p.ate ? mesCurto(p.de) : `${mesCurto(p.de)} a ${mesCurto(p.ate)}`);

function Principal({ v, acoes }: { v: Vendas; acoes: ReactNode }) {
  const d = v.variacao?.faturamento ?? null;
  const { antes: a, depois: p } = v;
  return (
    <section className={cn(cartao, "p-6 sm:p-8")} aria-labelledby="t-fat">
      <h2 id="t-fat" className="text-[0.9375rem] font-medium text-muted-foreground">Faturamento médio por mês</h2>
      {a && p ? (
        <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-4 sm:gap-x-9">
          <div><p className="font-display text-2xl font-bold leading-none tracking-[-0.02em] tabular-nums text-muted-foreground sm:text-3xl">{reais(a.faturamento)}</p><p className="mt-2 text-sm text-muted-foreground">Antes, {periodo(a)}</p></div>
          <ArrowRight className="mb-7 size-6 text-muted-foreground max-sm:hidden" aria-label="para" />
          <div><p className="font-display text-4xl font-bold leading-none tracking-[-0.03em] tabular-nums sm:text-5xl">{reais(p.faturamento)}</p><p className="mt-2 text-sm text-muted-foreground">Com o plano, {periodo(p)}</p></div>
          {d !== null && <p className={cn("mb-6 rounded-full px-3.5 py-1.5 text-lg font-bold tabular-nums", d >= 0 ? "bg-primary/15 text-menta-400" : "bg-warning/15 text-warning")}>{variacao(d)}</p>}
        </div>
      ) : (
        <>
          <p className="mt-3 font-display text-4xl font-bold leading-none tracking-[-0.03em] tabular-nums sm:text-5xl">{reais((a ?? p)?.faturamento)}</p>
          <p className="mt-2.5 max-w-[58ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
            {a ? `${periodo(a)}, antes do plano. ${v.mes_plano ? `Quando ${mesLongo(v.mes_plano)} fechar, a comparação começa.` : "Este é o ponto de partida."}`
              : "Com o plano. Faltam os meses de antes para comparar: mande as vendas do ano anterior ao plano."}
          </p>
        </>
      )}
      {a && p && p.meses < 3 && <p className="mt-4 max-w-[62ch] text-sm leading-relaxed text-muted-foreground">Ainda {p.meses === 1 ? "é só um mês fechado" : `são só ${p.meses} meses fechados`} com o plano. A comparação fica mais firme a partir do terceiro.</p>}
      <div className="mt-6 flex flex-wrap gap-2 print:hidden">{acoes}</div>
    </section>
  );
}

function Apoio({ v }: { v: Vendas }) {
  const agora = v.referencia === "depois" ? v.depois : v.antes, antes = v.referencia === "depois" ? v.antes : null;
  if (!agora) return null;
  const d = v.variacao;
  const itens = [
    { t: "Faturamento por vendedor", v: reais(agora.por_vendedor), a: antes && antes.por_vendedor !== null ? reais(antes.por_vendedor) : null, d: d?.por_vendedor ?? null, f: variacao, falta: agora.por_vendedor === null },
    { t: "Vendedores por mês", v: agora.vendedores === null ? "Sem dado" : numeroBr(Math.round(agora.vendedores * 10) / 10), a: antes && antes.vendedores !== null ? numeroBr(antes.vendedores) : null, d: d?.vendedores ?? null, f: pontos, falta: agora.vendedores === null, neutro: true },
    { t: "Ticket médio", v: reais(agora.ticket), a: antes && antes.ticket !== null ? reais(antes.ticket) : null, d: d?.ticket ?? null, f: variacao, falta: agora.ticket === null },
    { t: "Propostas que fecham", v: agora.conversao === null ? "Sem dado" : `${numeroBr(agora.conversao)}%`, a: antes && antes.conversao !== null ? `${numeroBr(antes.conversao)}%` : null, d: d?.conversao ?? null, f: (x: number) => `${pontos(x)} ${Math.abs(x) === 1 ? "ponto" : "pontos"}`, falta: agora.conversao === null },
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {itens.map((i) => (
        <div key={i.t} className={cn(cartao, "flex min-w-0 flex-col rounded-[18px] p-4 sm:p-5")}>
          <dt className="text-sm leading-snug text-muted-foreground">{i.t}</dt>
          <dd className="mt-auto pt-3">
            <span className={cn("block font-display text-xl font-bold leading-tight tracking-[-0.02em] tabular-nums sm:text-2xl", i.falta && "text-base text-muted-foreground sm:text-lg")}>{i.v}</span>
            <span className="mt-1 block text-[0.8125rem] leading-snug text-muted-foreground">
              {i.falta ? "Lance junto das vendas" : i.a ? <>antes {i.a}{i.d !== null && <span className={cn("ml-1.5 whitespace-nowrap font-semibold tabular-nums", i.neutro || i.d === 0 ? "text-foreground" : i.d > 0 ? "text-menta-400" : "text-warning")}>{i.f(i.d)}</span>}</> : v.referencia === "antes" ? "antes do plano" : ""}
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

const METRICAS: { id: Metrica; rotulo: string }[] = [{ id: "valor", rotulo: "Faturamento" }, { id: "por_vendedor", rotulo: "Por vendedor" }, { id: "ticket", rotulo: "Ticket" }, { id: "conversao", rotulo: "Fechamento" }];

function Grafico({ v, aoLancar }: { v: Vendas; aoLancar: (mes: string) => void }) {
  const [params, setParams] = useSearchParams();
  const [tabela, setTabela] = useState(false);
  const opcoes = METRICAS.filter((m) => m.id === "valor" || v.serie.some((p) => p[m.id] !== null));
  const metrica = opcoes.find((m) => m.id === params.get("ver"))?.id ?? "valor";
  const fechados = v.serie.filter((p) => !p.parcial);
  const melhor = fechados.reduce<Vendas["serie"][number] | null>((m, p) => ((p[metrica] ?? -1) > (m?.[metrica] ?? -1) ? p : m), null);
  const escreve = (x: number | null) => (x === null ? "Sem dado" : metrica === "conversao" ? `${numeroBr(x)}%` : reais(x));
  const titulo = melhor ? `${mesLongo(melhor.mes)} foi o melhor mês: ${escreve(melhor[metrica])}` : "Mês a mês";
  return (
    <section className={cn(cartao, "p-5 sm:p-6")} aria-labelledby="t-graf">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <h2 id="t-graf" className="text-balance text-lg font-semibold tracking-[-0.012em] first-letter:uppercase">{titulo}</h2>
        {opcoes.length > 1 && <Segmentado rotulo="O que ver no gráfico" valor={metrica} opcoes={opcoes} className="max-sm:grid max-sm:grid-cols-2 sm:shrink-0 [&_button]:min-h-9 [&_button]:whitespace-nowrap"
          onChange={(m) => setParams((p) => { const x = new URLSearchParams(p); if (m === "valor") x.delete("ver"); else x.set("ver", m); return x; }, { replace: true })} />}
      </div>
      <div className="mt-4">
        {tabela ? (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Vendas mês a mês">
            <table className="w-full min-w-[34rem] text-sm tabular-nums">
              <thead><tr className="border-b border-border text-left text-muted-foreground">{["Mês", "Faturamento", "Meta", "Vendedores", "Vendas", "Propostas"].map((t, i) => <th key={t} scope="col" className={cn("py-2 font-medium", i && "text-right")}>{t}</th>)}</tr></thead>
              <tbody>
                {[...v.serie].reverse().map((p) => (
                  <tr key={p.mes} className="border-b border-border">
                    <th scope="row" className="py-1 text-left font-medium"><button type="button" onClick={() => aoLancar(p.mes)} className="min-h-9 rounded-[6px] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={`Editar ${mesLongo(p.mes)}`}>{mesCurto(p.mes)}{p.parcial && <span className="font-normal text-muted-foreground"> em andamento</span>}</button></th>
                    <td className="text-right">{reais(p.valor)}</td><td className="text-right text-muted-foreground">{p.meta ? reais(p.meta) : ""}</td><td className="text-right">{p.vendedores ?? ""}</td><td className="text-right">{p.vendas ?? ""}</td><td className="text-right">{p.propostas ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Suspense fallback={<Bloco className="h-[240px] border-0 sm:h-[300px]" />}><BarrasDeVendas serie={v.serie} metrica={metrica} inicio={v.mes_plano} resumo={`${METRICAS.find((m) => m.id === metrica)!.rotulo} mês a mês. ${titulo}`} /></Suspense>}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.8125rem] text-muted-foreground">
        {!tabela && <>
          {v.antes && <span className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-[3px] bg-[hsl(var(--chart-muted))]" />Antes do plano</span>}
          {v.serie.some((p) => p.fase === "depois") && <span className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-[3px] bg-[hsl(var(--chart-1))]" />Com o plano</span>}
          {metrica === "valor" && v.serie.some((p) => p.meta) && <span className="flex items-center gap-1.5"><span aria-hidden className="w-4 border-t-2 border-dashed border-[hsl(var(--chart-3))]" />Meta</span>}
        </>}
        <button type="button" aria-expanded={tabela} onClick={() => setTabela(!tabela)} className="ml-auto min-h-10 rounded-[6px] text-sm font-medium text-menta-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring print:hidden">{tabela ? "Ver o gráfico" : "Ver os números e editar"}</button>
      </div>
    </section>
  );
}

function Vendedores({ v }: { v: Vendas }) {
  const lista = v.vendedores.filter((x) => x.nome);
  if (!lista.length) {
    return <p className="rounded-[18px] border border-dashed border-border p-5 text-[0.9375rem] leading-relaxed text-muted-foreground">As vendas foram lançadas sem o nome de quem vendeu. Mande por vendedor para ver a eficiência do time.</p>;
  }
  const depois = v.referencia === "depois";
  const maior = Math.max(...lista.map((x) => (depois ? x.depois : x.antes) ?? 0), 1);
  const topo = lista[0];
  return (
    <section className={cn(cartao, "p-5 sm:p-6")} aria-labelledby="t-vend">
      <h2 id="t-vend" className="text-lg font-semibold tracking-[-0.012em]">{lista.length > 1 && topo.parte ? `${topo.nome} responde por ${numeroBr(Math.round(topo.parte))}% das vendas` : "Cada vendedor"}</h2>
      <p className="mt-1 text-sm text-muted-foreground">Média por mês {depois ? "com o plano" : "antes do plano"}.</p>
      <ul className="mt-4 divide-y divide-border">
        {lista.map((x) => {
          const valor = depois ? x.depois : x.antes;
          return (
            <li key={x.nome} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 py-3.5 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_8.5rem_5rem]">
              <p className="truncate text-[0.9375rem] font-medium" title={x.nome}>{x.nome}</p>
              <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
                <div aria-hidden className="h-2.5 rounded-full bg-foreground/10"><div className="h-full origin-left rounded-full bg-primary" style={{ width: `${((valor ?? 0) / maior) * 100}%` }} /></div>
                <p className="mt-1.5 text-[0.8125rem] text-muted-foreground">{[x.ticket !== null && `ticket de ${reais(x.ticket)}`, x.conversao !== null && `fecha ${numeroBr(x.conversao)}% das propostas`].filter(Boolean).join(", ")}</p>
              </div>
              <p className="text-right text-[0.9375rem] font-semibold tabular-nums">{valor === null ? <span className="text-sm font-normal text-muted-foreground">Não vendeu</span> : reais(valor)}</p>
              <p className="text-right text-sm tabular-nums max-sm:col-span-2 max-sm:text-left max-sm:empty:hidden">{!depois ? "" : x.variacao !== null ? <span className={cn("font-semibold", x.variacao >= 0 ? "text-menta-400" : "text-warning")}>{variacao(x.variacao)}<span className="sr-only"> sobre antes do plano</span></span> : x.antes === null ? <span className="text-muted-foreground">Novo</span> : ""}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Compartilhar({ v }: { v: Vendas }) {
  const mudar = useCompartilhar();
  return (
    <section className={cn(cartao, "flex items-start gap-4 p-5 sm:items-center sm:p-6")}>
      <div className="min-w-0 flex-1">
        <Label htmlFor="comp" className="text-[0.9375rem] font-semibold">Mostrar a evolução para {v.parceiro}</Label>
        <p className="mt-1 max-w-[62ch] text-sm leading-relaxed text-muted-foreground">O parceiro vê só o percentual de crescimento. Valores em reais e nomes de vendedores nunca aparecem para ele.</p>
      </div>
      <Switch id="comp" checked={mudar.isPending ? mudar.variables : !!v.compartilha} disabled={mudar.isPending} onCheckedChange={(x) => mudar.mutate(x)} />
    </section>
  );
}
