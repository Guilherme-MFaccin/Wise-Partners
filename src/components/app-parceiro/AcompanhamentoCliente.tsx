import { useState } from "react";
import { AlertCircle, CheckCircle2, Circle, CircleDashed, Lock, type LucideIcon } from "lucide-react";
import { Anel } from "@/components/kit/Anel";
import { diaCurto, haQuanto } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { Pilula } from "@/components/comum/Selos";
import { Barra } from "@/components/hub/projeto/Objetivos";
import { SITUACAO, variacao } from "@/components/hub/projeto/dados";
import type { Acompanhamento, TarefaDoCliente } from "./dados";

// Acompanhamento do programa do cliente (28/12/2026), como o consultor vê: aulas, tarefas e o quadro. O parceiro vê só o título de cada
// tarefa; a descrição, o passo a passo e as aulas não saem do banco (parceiro_cliente).
// daWise: a mesma vista na página do cliente do gerente, com a observação de que o resto está na aba Plano.
const COLUNAS: { id: string; titulo: string; icone: LucideIcon; tom: string; serve: (t: TarefaDoCliente) => boolean }[] = [
  { id: "atrasada", titulo: "Atrasadas", icone: AlertCircle, tom: "text-warning", serve: (t) => t.atrasada },
  { id: "a_fazer", titulo: "A fazer", icone: Circle, tom: "text-muted-foreground", serve: (t) => t.status === "a_fazer" && !t.atrasada },
  { id: "fazendo", titulo: "Fazendo", icone: CircleDashed, tom: "text-foreground", serve: (t) => t.status === "fazendo" && !t.atrasada },
  { id: "feito", titulo: "Feitas", icone: CheckCircle2, tom: "text-menta-400", serve: (t) => t.status === "feito" },
];
const cartao = "rounded-[22px] border border-border bg-card p-5 sm:p-6";

export function AcompanhamentoCliente({ a, cliente, daWise }: { a: Acompanhamento; cliente: string; daWise?: boolean }) {
  const { aulas, tarefas } = a;
  return (
    <section aria-labelledby="t-acomp" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <h2 id="t-acomp" className="text-xl font-semibold tracking-[-0.018em] sm:text-2xl">Acompanhamento ao vivo</h2>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <span aria-hidden className="size-2 rounded-full bg-menta-500" />{a.ultima_atividade ? `Última atividade ${haQuanto(a.ultima_atividade)}` : "O cliente ainda não começou"}
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={cn(cartao, "flex items-center gap-5 sm:gap-7")}>
          <Anel pct={aulas.pct ?? 0} rotulo="Aulas assistidas" />
          <div className="min-w-0">
            <h3 className="text-lg font-semibold leading-snug tracking-[-0.012em]">das aulas assistidas</h3>
            <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted-foreground">{aulas.vistas} de {aulas.total} do programa.{aulas.abertas > aulas.vistas && ` Começou outras ${aulas.abertas - aulas.vistas}.`}</p>
          </div>
        </div>
        <div className={cn(cartao, "flex flex-col justify-center")}>
          <dl className="grid grid-cols-3 gap-3">
            <Numero valor={tarefas.feitas} rotulo={tarefas.feitas === 1 ? "tarefa feita" : "tarefas feitas"} />
            <Numero valor={tarefas.atrasadas} rotulo={tarefas.atrasadas === 1 ? "atrasada" : "atrasadas"} alerta={tarefas.atrasadas > 0} />
            <Numero valor={tarefas.total} rotulo="no total" apagado />
          </dl>
          <div role="progressbar" aria-label="Tarefas feitas" aria-valuemin={0} aria-valuemax={tarefas.total} aria-valuenow={tarefas.feitas} aria-valuetext={`${tarefas.feitas} de ${tarefas.total}`} className="mt-5 h-2 overflow-hidden rounded-full bg-foreground/10">
            <div className="h-full rounded-full bg-menta-500" style={{ width: `${tarefas.pct ?? 0}%` }} />
          </div>
          {tarefas.proximo_prazo && <p className="mt-3 text-sm text-muted-foreground">Próximo prazo: {diaCurto(tarefas.proximo_prazo)}</p>}
        </div>
      </div>
      {a.projeto && <Projeto p={a.projeto} cliente={cliente} />}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4" role="group" aria-label={`Tarefas de ${cliente}`}>
        {COLUNAS.map(({ serve, ...c }) => <Coluna key={c.id} {...c} itens={a.quadro.filter(serve)} />)}
      </div>
      <p className="flex items-start gap-2 px-1 text-sm leading-relaxed text-muted-foreground"><Lock className="mt-0.5 size-4 shrink-0" aria-hidden /> {daWise ? "O parceiro vê o mesmo, só com o título das tarefas. O plano completo e as vendas em reais estão na aba Plano." : "Você vê só o título das tarefas. O passo a passo e as aulas ficam entre a Wise e o cliente."}</p>
    </section>
  );
}

// Aonde o projeto quer chegar e quanto falta (01/2027). Em reais, nada: o crescimento vem em percentual e só se a empresa deixar
function Projeto({ p, cliente }: { p: NonNullable<Acompanhamento["projeto"]>; cliente: string }) {
  const r = p.resultado;
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <div className={cartao}>
        <h3 className="text-lg font-semibold tracking-[-0.012em]">Os objetivos do projeto</h3>
        {p.objetivos.length ? (
          <ul className="mt-4 space-y-5">
            {p.objetivos.map((o) => (
              <li key={o.titulo}>
                <div className="flex items-start justify-between gap-4"><p className="min-w-0 text-pretty text-[0.9375rem] font-medium leading-snug">{o.titulo}</p><Pilula tom={SITUACAO[o.situacao].tom}>{SITUACAO[o.situacao].rotulo}</Pilula></div>
                <div className="mt-2 flex items-center gap-3"><Barra pct={o.pct ?? 0} rotulo={`Avanço: ${o.titulo}`} className="flex-1" /><span className="w-11 shrink-0 text-right text-sm font-semibold tabular-nums">{o.pct ?? 0}%</span></div>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-[0.9375rem] text-muted-foreground">O cliente ainda não tem objetivos definidos.</p>}
      </div>
      <div className={cn(cartao, "flex flex-col gap-6")}>
        <div>
          <h3 className="text-lg font-semibold tracking-[-0.012em]">{p.fase === "fechamento" ? "Projeto concluído" : "Tempo do projeto"}</h3>
          <Barra pct={p.tempo ?? 0} rotulo="Tempo do projeto" className="mt-3" />
          {p.inicio && p.fim && <p className="mt-2 text-sm text-muted-foreground">De {diaCurto(p.inicio)} a {diaCurto(p.fim)}</p>}
        </div>
        <div className="border-t border-border pt-5">
          <h3 className="text-lg font-semibold tracking-[-0.012em]">Vendas desde o começo</h3>
          {r?.variacao != null ? (
            <><p className={cn("mt-2 font-display text-4xl font-bold leading-none tracking-[-0.03em] tabular-nums", r.variacao >= 0 ? "text-menta-400" : "text-warning")}>{variacao(r.variacao)}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">no faturamento médio por mês, {r.meses === 1 ? "no primeiro mês fechado" : `em ${r.meses} meses fechados`}.</p></>
          ) : <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{r ? "Ainda não há meses suficientes para comparar." : `${cliente} decide se mostra o crescimento, sempre em percentual. Ainda não liberou.`}</p>}
        </div>
      </div>
    </div>
  );
}

function Numero({ valor, rotulo, alerta, apagado }: { valor: number; rotulo: string; alerta?: boolean; apagado?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col-reverse justify-end">
      <dt className="mt-1.5 text-sm leading-tight text-muted-foreground">{rotulo}</dt>
      <dd className={cn("font-display text-4xl font-bold leading-none tracking-[-0.03em] tabular-nums sm:text-5xl", alerta && "text-warning", apagado && "text-muted-foreground")}>{valor}</dd>
    </div>
  );
}

const MOSTRA = 5;
function Coluna({ id, titulo, icone: Icone, tom, itens }: { id: string; titulo: string; icone: LucideIcon; tom: string; itens: TarefaDoCliente[] }) {
  const [todas, setTodas] = useState(false);
  const visiveis = todas ? itens : itens.slice(0, MOSTRA);
  return (
    <section aria-labelledby={`q-${id}`} className={cn("flex min-w-0 flex-col rounded-[22px] bg-foreground/[0.035] p-2.5 dark:bg-foreground/[0.05]", itens.length === 0 && "max-md:hidden")}>
      <h3 id={`q-${id}`} className="flex items-center gap-2 px-2 pb-3 pt-1.5 text-[0.9375rem] font-semibold tracking-[-0.01em]">
        <Icone className={cn("size-4 shrink-0", tom)} aria-hidden /><span className="flex-1">{titulo}</span>
        {itens.length > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-foreground/[0.08] px-1.5 text-xs tabular-nums">{itens.length}</span>}
      </h3>
      {itens.length === 0 ? <p className="px-2 pb-3 text-[0.8125rem] text-muted-foreground">Nenhuma agora</p> : (
        <ul className="space-y-2">
          {visiveis.map((t, i) => (
            <li key={`${t.titulo}-${i}`} className={cn("sombra-cartao rounded-[14px] border border-border bg-card px-3.5 py-3", t.atrasada && "border-warning/50")}>
              <p className="text-pretty text-sm font-medium leading-snug">{t.titulo}</p>
              {(t.quantas > 1 || (t.prazo && t.status !== "feito")) && (
                <p className="mt-1 text-[0.8125rem] text-muted-foreground">{[t.prazo && t.status !== "feito" && `Prazo ${diaCurto(t.prazo)}`, t.quantas > 1 && `${t.quantas} vezes`].filter(Boolean).join(", ")}</p>
              )}
            </li>
          ))}
        </ul>
      )}
      {itens.length > MOSTRA && (
        <button type="button" aria-expanded={todas} onClick={() => setTodas(!todas)} className="pressionavel mt-2 min-h-11 rounded-[14px] text-sm font-semibold transition-colors hover:bg-foreground/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {todas ? "Mostrar menos" : `Ver mais ${itens.length - MOSTRA}`}
        </button>
      )}
    </section>
  );
}
