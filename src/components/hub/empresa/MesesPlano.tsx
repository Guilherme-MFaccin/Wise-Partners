import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { MesPlano } from "@/lib/hub/plano";
import { useRotasHub } from "@/lib/hub/rotas";
import { cn } from "@/lib/utils";
import { diaMes, type Tarefa } from "./dados";
import { Parcial, semFontes, TituloParte } from "./RelatorioPlano";

// Os meses do plano, um de cada vez (26/12/2026). O mês mostra o tema, o que ele resolve e as frentes, com quanto já foi feito em cada uma.
// As tarefas uma a uma ficam só em Tarefas: aqui o link já abre o mês certo. No papel (PDF) saem todos os meses.
// Sem `tarefas` (o parceiro que indicou), o mês mostra quantas são, sem o que já foi feito e sem o link.

/** "A · Divisão de funções" e "1.1 Governança" viram a marca e o nome */
export function separarFrente(nome: string) {
  const m = nome.match(/^([A-Z]|\d+\.\d+)\s*[·:.]?\s+(.+)$/);
  return m ? { marca: m[1], nome: m[2] } : { marca: null, nome };
}

export function MesesPlano({ roteiro, tarefas, atual, carregando, resumo }: { roteiro: MesPlano[]; tarefas: Tarefa[] | null; atual: number | null; carregando: boolean; resumo?: string }) {
  const meses = useMemo(() => [...roteiro].sort((a, b) => a.mes - b.mes), [roteiro]);
  const feitas = useMemo(() => tarefas && new Set(tarefas.filter((t) => t.acao_id && t.status === "feito").map((t) => t.acao_id!)), [tarefas]);
  const [escolhido, setEscolhido] = useState<number | null>(null);
  const aberto = escolhido ?? atual ?? meses[0]?.mes;
  const titulo = meses.length === 1 ? "O mês do plano" : "O que acontece em cada mês";
  if (!meses.length) {
    return <section><TituloParte titulo={titulo} /><Parcial>Este plano ainda não tem o roteiro mês a mês. As tarefas continuam em Tarefas.</Parcial></section>;
  }
  return (
    <section aria-labelledby="plano-meses">
      <TituloParte id="plano-meses" titulo={titulo} texto={semFontes(resumo)} />
      <div className="sombra-cartao overflow-hidden rounded-[24px] border border-border bg-card">
        <div role="group" aria-label="Escolher o mês" className={cn("grid border-b border-border print:hidden", meses.length > 3 ? "grid-cols-3 lg:grid-cols-6" : "auto-cols-fr grid-flow-col")}>
          {meses.map((m) => {
            const ativo = m.mes === aberto;
            return (
              <button key={m.mes} type="button" aria-pressed={ativo} onClick={() => setEscolhido(m.mes)}
                className={cn("relative min-h-[4.25rem] px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-6",
                  ativo ? "bg-primary/[0.09]" : "hover:bg-muted/60")}>
                <span className={cn("block text-[0.9375rem] font-semibold sm:text-base", !ativo && "text-muted-foreground")}>Mês {m.mes}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{atual === m.mes ? "Agora" : m.inicio && m.fim ? `${diaMes(m.inicio)} a ${diaMes(m.fim)}` : ""}</span>
                {ativo && <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-primary" />}
              </button>
            );
          })}
        </div>
        {meses.map((m) => <Mes key={m.mes} m={m} feitas={feitas} carregando={carregando} className={m.mes === aberto ? undefined : "hidden print:grid"} />)}
      </div>
    </section>
  );
}

function Mes({ m, feitas, carregando, className }: { m: MesPlano; feitas: Set<string> | null; carregando: boolean; className?: string }) {
  const rotas = useRotasHub();
  const conta = (ids: { id: string }[]) => ids.filter((a) => feitas?.has(a.id)).length;
  const acoes = m.frentes.flatMap((f) => f.acoes);
  const prontas = conta(acoes);
  const sinais = m.sinais_alerta ?? [];
  const verificar = m.ponto_verificacao;
  const temFecho = !!(m.ritual || m.indicadores_saida?.length || verificar?.condicoes?.length || sinais.length || m.complexidade?.motivo || m.aulas_sem_catalogo);
  return (
    <div className={cn("grid gap-6 p-5 sm:p-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-12", className)}>
      <div className="min-w-0">
        <h3 className="text-balance text-[1.375rem] font-bold leading-[1.15] tracking-[-0.02em] sm:text-[1.625rem]">{m.tema ?? `Mês ${m.mes}`}</h3>
        {m.objetivo_de_negocio && <p className="mt-3 max-w-[52ch] text-[0.9375rem] leading-relaxed text-muted-foreground">{semFontes(m.objetivo_de_negocio)}</p>}
        {feitas && <Link to={`${rotas.tarefas}?mes=${m.mes}`} className="pressionavel mt-5 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-5 text-[0.9375rem] font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card print:hidden">
          Ver as tarefas do mês {m.mes}<ChevronRight className="size-4" aria-hidden />
        </Link>}
      </div>
      <div className="min-w-0">
        <div className="flex items-baseline justify-between gap-3">
          <h4 className="text-[0.9375rem] font-semibold">{m.frentes.length === 1 ? "A frente do mês" : `As ${m.frentes.length} frentes do mês`}</h4>
          {acoes.length > 0 && !carregando && <p className="text-[0.8125rem] tabular-nums text-muted-foreground">{feitas ? `${prontas} de ${acoes.length} tarefas feitas` : `${acoes.length} tarefas`}</p>}
        </div>
        <ul className="mt-2 divide-y divide-border">
          {m.frentes.map((f) => {
            const { marca, nome } = separarFrente(f.nome);
            const n = conta(f.acoes);
            return (
              <li key={f.nome} className="flex items-baseline gap-3 py-3">
                {marca && <span className="w-6 shrink-0 text-sm font-bold tabular-nums text-menta-400">{marca}</span>}
                <span className={cn("min-w-0 flex-1 text-[0.9375rem] leading-snug", !marca && "sm:pl-9")}>{nome}</span>
                {!carregando && <span className="shrink-0 text-[0.8125rem] tabular-nums text-muted-foreground">{!feitas ? f.acoes.length : n === f.acoes.length ? "Pronta" : `${n} de ${f.acoes.length}`}</span>}
              </li>
            );
          })}
        </ul>
      </div>
      {temFecho && (
        <details className="group border-t border-border pt-2 lg:col-span-2">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-[0.9375rem] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            Como saber se o mês {m.mes} deu certo<ChevronDown className="size-5 text-muted-foreground transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
          </summary>
          <dl className="grid gap-x-10 gap-y-5 pb-2 pt-3 text-sm leading-relaxed md:grid-cols-2">
            {!!m.indicadores_saida?.length && <Fecho titulo="O mês fecha bem quando" itens={m.indicadores_saida} />}
            {!!verificar?.condicoes?.length && <Fecho titulo="O que conferir no fim do mês" itens={verificar.condicoes} nota={verificar.se_nao_atingir && `Se não atingir: ${verificar.se_nao_atingir}`} />}
            {sinais.length > 0 && <Fecho titulo="Sinais de que algo saiu do caminho" itens={sinais} />}
            {m.ritual && <Fecho titulo="Rotina do mês" itens={[m.ritual]} />}
            {m.complexidade?.motivo && <Fecho titulo={`Dificuldade${m.complexidade.nivel ? ` ${m.complexidade.nivel.toLowerCase()}` : ""}`} itens={[m.complexidade.motivo]} />}
            {m.aulas_sem_catalogo && <Fecho titulo="O que não tem aula" itens={[m.aulas_sem_catalogo]} />}
          </dl>
        </details>
      )}
    </div>
  );
}

function Fecho({ titulo, itens, nota }: { titulo: string; itens: string[]; nota?: string }) {
  return (
    <div className="min-w-0">
      <dt className="font-semibold">{titulo}</dt>
      {itens.length === 1 ? <dd className="mt-1 text-muted-foreground">{semFontes(itens[0])}</dd>
        : <dd className="mt-1"><ul className="list-disc space-y-1 pl-4 text-muted-foreground">{itens.map((x) => <li key={x}>{semFontes(x)}</li>)}</ul></dd>}
      {nota && <dd className="mt-1.5 text-muted-foreground">{nota}</dd>}
    </div>
  );
}
