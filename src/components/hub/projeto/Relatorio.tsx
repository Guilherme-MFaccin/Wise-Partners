import type { ReactNode } from "react";
import { FileDown } from "lucide-react";
import { ErroCarga } from "@/components/comum/Estados";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { imprimir } from "@/components/hub/empresa/Devolutiva";
import { Button } from "@/components/ui/button";
import { data, diaCurto, moedaInteira, numeroBr } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { Barra } from "./Objetivos";
import { SITUACAO, medida, mesCurto, useCronograma, useEmpresaDoProjeto, useObjetivos, useProjeto, useVendas, variacao, type TarefaCronograma, type Vendas } from "./dados";

// Relatório do projeto (01/2027), em uma folha para a reunião com os sócios: "O que mudou desde o começo?". Sai em PDF pela impressão.
const reais = (v: number | null) => (v === null ? "Sem dado" : moedaInteira(Math.round(v)));

// O relatório é para uma reunião: mostra só as próximas, o resto está no cronograma
const PROXIMAS = 12;

export function RelatorioProjeto() {
  const { lider } = useEmpresaDoProjeto();
  const pQ = useProjeto(), oQ = useObjetivos(), cQ = useCronograma(), vQ = useVendas();
  const erro = pQ.error ?? oQ.error ?? cQ.error ?? (lider ? vQ.error : null);
  if (pQ.isLoading || oQ.isLoading || cQ.isLoading || (lider && vQ.isLoading)) return <EsqueletoTela blocos={["h-32", "h-52", "h-72"]} rotulo="Montando o relatório" />;
  if (erro || !pQ.data) return <ErroCarga erro={erro} aoTentar={() => { pQ.refetch(); oQ.refetch(); cQ.refetch(); if (lider) vQ.refetch(); }} />;
  const p = pQ.data, objetivos = oQ.data ?? [], tarefas = cQ.data?.tarefas ?? [], v = vQ.data;
  if (!p.plano) return <p className="rounded-[18px] border border-dashed border-border p-6 text-[0.9375rem] text-muted-foreground">O relatório fica pronto depois que o plano for publicado.</p>;
  const feitas = tarefas.filter((t) => t.status === "feito");
  const abertas = tarefas.filter((t) => t.status !== "feito").sort((a, b) => (a.prazo ?? "9999").localeCompare(b.prazo ?? "9999"));
  const cresceu = p.vendas?.variacao ?? null;

  return (
    <article className="space-y-8 rounded-[22px] border border-border bg-card p-5 sm:p-9 print:border-0 print:p-0">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-balance text-2xl font-semibold tracking-[-0.022em] sm:text-3xl">{p.empresa}</h2>
          <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted-foreground">
            {p.fase === "fechamento" ? "Projeto concluído" : `Mês ${p.plano.mes ?? 1} de ${p.plano.meses}`}{p.plano.inicio && p.plano.fim && `, de ${data(p.plano.inicio)} a ${data(p.plano.fim)}`}. Relatório de {data(p.hoje)}.
          </p>
        </div>
        <Button variant="outline" className="h-11 shrink-0 self-start print:hidden" onClick={imprimir}><FileDown />Baixar PDF</Button>
      </header>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-6 border-y border-border py-6 lg:grid-cols-4">
        <Numero rotulo="do tempo do projeto" valor={`${p.plano.tempo ?? 0}%`} />
        <Numero rotulo={`das tarefas feitas, ${p.tarefas.feitas} de ${p.tarefas.total}`} valor={`${p.tarefas.pct ?? 0}%`} />
        <Numero rotulo="de avanço nos objetivos" valor={`${p.objetivos.pct ?? 0}%`} />
        <Numero rotulo="no faturamento por mês" valor={cresceu !== null ? variacao(cresceu) : "Sem dado"} destaque={cresceu !== null && cresceu > 0} />
      </dl>

      {v?.tem_dados && <Parte titulo="Vendas antes e agora"><AntesEAgora v={v} /></Parte>}

      {objetivos.length > 0 && (
        <Parte titulo="Objetivos">
          <ul className="space-y-6">
            {objetivos.map((o) => (
              <li key={o.id} className="break-inside-avoid">
                <div className="flex items-baseline justify-between gap-4"><h4 className="text-pretty font-semibold leading-snug">{o.titulo}</h4><p className="shrink-0 text-sm tabular-nums"><span className="font-semibold">{o.pct ?? 0}%</span> <span className="text-muted-foreground max-sm:hidden">{SITUACAO[o.situacao].rotulo}</span></p></div>
                <Barra pct={o.pct ?? 0} rotulo={`Avanço: ${o.titulo}`} className="mt-2 h-1.5" />
                {o.resultados.length > 0 && (
                  <ul className="mt-2.5 space-y-1 text-sm">
                    {o.resultados.map((r) => (
                      <li key={r.id} className="flex items-baseline justify-between gap-4"><span className="min-w-0 text-muted-foreground">{r.titulo}</span>
                        <span className="shrink-0 text-right tabular-nums">{r.reservado ? "Reservado" : r.atual === null ? (r.tipo === "entrega" ? "A fazer" : "Sem medida") : medida(r.atual, r)}{r.tipo === "numero" && r.meta !== null && !r.reservado && <span className="text-muted-foreground">, meta {medida(r.meta, r)}</span>}</span></li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </Parte>
      )}

      <div className="grid gap-8 lg:grid-cols-2">
        <Parte titulo={`O que foi feito (${feitas.length})`}><Lista itens={feitas} vazio="Nenhuma tarefa concluída ainda." /></Parte>
        <Parte titulo={`O que vem agora (${abertas.length})`}><Lista itens={abertas.slice(0, PROXIMAS)} vazio="Todas as tarefas do plano estão feitas." prazo />
          {abertas.length > PROXIMAS && <p className="mt-3 text-sm text-muted-foreground">Estas são as {PROXIMAS} primeiras. As outras {abertas.length - PROXIMAS} estão no cronograma.</p>}
        </Parte>
      </div>
      <p className="border-t border-border pt-5 text-sm leading-relaxed text-muted-foreground">Os números de vendas foram lançados pela empresa. Antes é a média dos meses anteriores ao plano, até 12; agora é a média dos meses já fechados com o plano. Outros fatores, como a época do ano, também mexem nas vendas.</p>
    </article>
  );
}

function Parte({ titulo, children }: { titulo: string; children: ReactNode }) {
  return <section><h3 className="mb-4 text-lg font-semibold tracking-[-0.012em]">{titulo}</h3>{children}</section>;
}
function Numero({ valor, rotulo, destaque }: { valor: string; rotulo: string; destaque?: boolean }) {
  return <div className="flex flex-col-reverse justify-end"><dt className="mt-1.5 text-sm leading-snug text-muted-foreground">{rotulo}</dt><dd className={cn("font-display text-3xl font-bold leading-none tracking-[-0.03em] tabular-nums sm:text-4xl", destaque && "text-menta-400", valor === "Sem dado" && "text-xl text-muted-foreground sm:text-2xl")}>{valor}</dd></div>;
}

function AntesEAgora({ v }: { v: Vendas }) {
  const { antes: a, depois: d, variacao: x } = v;
  const pct = (n: number | null) => (n === null ? "Sem dado" : `${numeroBr(n)}%`), nu = (n: number | null) => (n === null ? "Sem dado" : numeroBr(n));
  const linhas: [string, "faturamento" | "por_vendedor" | "vendedores" | "ticket" | "conversao", (n: number | null) => string, (n: number) => string][] = [
    ["Faturamento por mês", "faturamento", reais, variacao], ["Faturamento por vendedor", "por_vendedor", reais, variacao], ["Vendedores", "vendedores", nu, (n) => `${n > 0 ? "+" : ""}${numeroBr(n)}`],
    ["Ticket médio", "ticket", reais, variacao], ["Propostas que fecham", "conversao", pct, (n) => `${n > 0 ? "+" : ""}${numeroBr(n)} pontos`],
  ];
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm tabular-nums sm:text-[0.9375rem]">
        <thead><tr className="border-b border-border text-right text-muted-foreground"><th scope="col" className="py-2 text-left font-medium">Média por mês</th><th scope="col" className="px-2 font-medium">Antes{a && <span className="block text-xs font-normal">{mesCurto(a.de!)} a {mesCurto(a.ate!)}</span>}</th><th scope="col" className="px-2 font-medium">Agora{d && <span className="block text-xs font-normal">{mesCurto(d.de!)} a {mesCurto(d.ate!)}</span>}</th><th scope="col" className="font-medium max-sm:hidden">Mudou</th></tr></thead>
        <tbody>
          {linhas.map(([t, k, f, g]) => (
            <tr key={k} className="border-b border-border text-right"><th scope="row" className="py-2.5 pr-2 text-left font-normal">{t}</th><td className="px-2 text-muted-foreground">{a ? f(a[k] ?? null) : ""}</td><td className="pl-2 font-semibold sm:px-2">{d ? f(d[k] ?? null) : ""}{x && x[k] !== null && <span className="block font-normal text-muted-foreground sm:hidden">{g(x[k]!)}</span>}</td><td className="max-sm:hidden">{x && x[k] !== null ? g(x[k]!) : ""}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Lista({ itens, vazio, prazo }: { itens: TarefaCronograma[]; vazio: string; prazo?: boolean }) {
  if (!itens.length) return <p className="text-sm text-muted-foreground">{vazio}</p>;
  return (
    <ul className="divide-y divide-border text-sm">
      {itens.map((t) => (
        <li key={t.id} className="flex break-inside-avoid items-baseline justify-between gap-4 py-2 first:pt-0">
          <span className="min-w-0 leading-snug">{t.titulo}{t.dono && prazo && <span className="block text-[0.8125rem] text-muted-foreground">{t.dono}</span>}</span>
          {prazo ? <span className={cn("shrink-0 tabular-nums", t.atrasada ? "text-red-300" : "text-muted-foreground")}>{t.prazo ? diaCurto(t.prazo) : "Sem prazo"}</span> : t.mes ? <span className="shrink-0 text-muted-foreground">Mês {t.mes}</span> : null}
        </li>
      ))}
    </ul>
  );
}
