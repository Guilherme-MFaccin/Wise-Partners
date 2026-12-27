import { ChevronRight } from "lucide-react";
import { numeroBr } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { plural, useAbrirLista, type DadosTime, type Mediana, type Pessoa } from "./dados";
import { Heroi, Indicadores, Legenda, Poucos, Secao } from "./Partes";

// Time: a carteira de cada gerente e consultor, as tarefas no prazo e quem está esperando resposta.
const dias = (m: Mediana) => (m.dias === null ? null : m.dias < 1 ? "menos de 1 dia" : `${numeroBr(m.dias)} ${m.dias === 1 ? "dia" : "dias"}`);
const PARTES = [{ k: "no_prazo", nome: "Feitas no prazo", cor: "--chart-1", lista: "tarefas_no_prazo" }, { k: "com_atraso", nome: "Feitas com atraso", cor: "--chart-muted", lista: "tarefas_com_atraso" }, { k: "vencidas", nome: "Vencidas hoje", cor: "--chart-3", lista: "tarefas_vencidas" }] as const;

export function VisaoTime({ d, dias: periodo }: { d: DadosTime; dias: string }) {
  const feitas = d.feitas.no_prazo + d.feitas.com_atraso;
  const max = Math.max(1, ...d.pessoas.map((p) => p.no_prazo + p.com_atraso + p.vencidas));
  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <Heroi className="lg:col-span-5" rotulo="Tarefas vencidas hoje" valor={d.vencidas.toLocaleString("pt-BR")} lista="tarefas_vencidas">
        <p className="text-[0.9375rem] leading-relaxed">{d.abertas ? `Outras ${plural(d.abertas, "está aberta e no prazo", "estão abertas e no prazo")}.` : "Nenhuma outra está aberta."}</p>
        <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">
          {!feitas ? "Nenhuma tarefa com prazo foi concluída no período." : d.feitas.taxa !== null ? `Em ${periodo}, ${d.feitas.taxa}% das ${feitas.toLocaleString("pt-BR")} tarefas concluídas ficaram prontas no prazo${d.feitas.taxa_anterior !== null ? `. Antes, eram ${d.feitas.taxa_anterior}%` : ""}.` : `Em ${periodo}, ${d.feitas.no_prazo} de ${feitas} tarefas ficaram prontas no prazo.`}
        </p>
      </Heroi>
      <Indicadores className="lg:col-span-7" itens={[
        { rotulo: "Conversas esperando resposta", valor: String(d.esperando), detalhe: "a última mensagem não é da Wise", lista: "conversas_esperando", alerta: d.esperando > 0 },
        { rotulo: "Clientes sem o primeiro contato", valor: String(d.sem_contato), detalhe: "indicados que a Wise ainda não chamou", lista: "clientes_sem_contato", alerta: d.sem_contato > 0 },
        { rotulo: "Até o primeiro contato", valor: dias(d.contato) ?? "Poucos casos", lista: "primeiro_contato", detalhe: d.contato.dias === null ? `${plural(d.contato.casos, "caso", "casos")} no período. A conta começa com 3.` : `tempo do meio, em ${d.contato.casos} clientes indicados` },
        { rotulo: "Empresas sem responsável", valor: String(d.sem_dono), detalhe: "ninguém do time cuida delas", lista: "empresas_dono", item: "ninguem", alerta: d.sem_dono > 0 },
      ]} />

      <Secao className="lg:col-span-12" titulo={!d.pessoas[0]?.vencidas ? "Ninguém tem tarefa vencida" : d.pessoas[0].vencidas === d.pessoas[1]?.vencidas ? "Mais de uma pessoa tem tarefa vencida" : `${d.pessoas[0].nome} tem mais tarefas vencidas: ${d.pessoas[0].vencidas}`} texto={`Tarefas concluídas em ${periodo} e as que passaram do prazo hoje. Os outros números são de hoje.`}
        tabela={{ cabecalho: ["Pessoa", "Empresas", "Clientes", "No prazo", "Com atraso", "Vencidas", "Conversas"], linhas: d.pessoas.map((p) => [p.nome, p.empresas, p.clientes, p.no_prazo, p.com_atraso, p.vencidas, p.esperando]) }}>
        {!d.pessoas.length ? <Poucos>Ninguém do time tem empresa, cliente ou tarefa.</Poucos> : (
          <>
            <Legenda itens={PARTES.map((x) => ({ nome: x.nome, cor: x.cor }))} />
            <ul className="divide-y divide-border">{d.pessoas.map((p) => <LinhaPessoa key={p.id ?? "ninguem"} p={p} max={max} />)}</ul>
          </>
        )}
      </Secao>
    </div>
  );
}

function LinhaPessoa({ p, max }: { p: Pessoa; max: number }) {
  const abrir = useAbrirLista();
  const item = p.id ?? "ninguem";
  const soma = p.no_prazo + p.com_atraso + p.vencidas;
  const numeros = [
    { nome: "Empresas", v: p.empresas, lista: "empresas_dono" }, { nome: "Clientes", v: p.clientes, lista: "clientes_dono" },
    { nome: "Vencidas", v: p.vencidas, lista: "tarefas_vencidas" }, { nome: "Conversas", v: p.esperando, lista: "conversas_esperando" },
  ];
  return (
    <li className="grid gap-x-8 gap-y-4 py-5 first:pt-2 last:pb-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-center">
      <div className="min-w-0">
        <p className="text-[1rem] font-semibold leading-snug">{p.nome}</p>
        <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">{p.id === null ? "Empresas e clientes que ainda não têm alguém do time" : <>{p.papel === "consultor" ? "Consultoria" : "Gestão"}{dias(p.contato) ? `, primeiro contato em ${dias(p.contato)}` : ""}</>}</p>
        {soma > 0 ? (
          <div className="mt-3 flex items-center gap-3">
            <span className="flex h-3 min-w-0 flex-1 rounded-[4px] bg-muted" aria-hidden>
              <span className="flex h-full gap-0.5" style={{ width: `${(100 * soma) / max}%` }}>
                {PARTES.map((x) => p[x.k] > 0 && <span key={x.k} className="h-full min-w-1.5 rounded-[4px]" style={{ flex: p[x.k], background: `hsl(var(${x.cor}))` }} />)}
              </span>
            </span>
            <span className="flex shrink-0 flex-wrap justify-end text-[0.8125rem] tabular-nums text-muted-foreground">
              {p.no_prazo > 0 && <Fatia aoAbrir={() => abrir("tarefas_no_prazo", item)}>{p.no_prazo} no prazo</Fatia>}
              {p.com_atraso > 0 && <Fatia aoAbrir={() => abrir("tarefas_com_atraso", item)}>{p.com_atraso} com atraso</Fatia>}
              {!p.no_prazo && !p.com_atraso && "nenhuma concluída"}
            </span>
          </div>
        ) : <p className="mt-2 text-[0.8125rem] text-muted-foreground">Nenhuma tarefa concluída nem vencida.</p>}
      </div>
      <ul className="grid grid-cols-4 gap-1">
        {numeros.map((n) => (
          <li key={n.nome}>
            <button type="button" disabled={!n.v} onClick={() => abrir(n.lista, item)} aria-label={`${n.nome} de ${p.nome}: ${n.v}`} className="group w-full rounded-[12px] px-1 py-2 text-center transition-colors duration-100 active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none [@media(hover:hover)]:hover:bg-muted/60">
              <span className={cn("block text-[1.25rem] font-semibold leading-tight tabular-nums", !n.v && "text-muted-foreground")}>{n.v.toLocaleString("pt-BR")}</span>
              <span className="mt-0.5 flex items-center justify-center text-[0.75rem] text-muted-foreground">{n.nome}{n.v > 0 && <ChevronRight className="hidden size-3 sm:block" aria-hidden />}</span>
            </button>
          </li>
        ))}
      </ul>
    </li>
  );
}

const Fatia = ({ aoAbrir, children }: { aoAbrir: () => void; children: React.ReactNode }) => (
  <button type="button" onClick={aoAbrir} className="min-h-8 rounded-[8px] px-1.5 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(hover:hover)]:hover:underline">{children}</button>
);
