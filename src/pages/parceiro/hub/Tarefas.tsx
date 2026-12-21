import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Chips } from "@/components/comum/Chips";
import { ErroCarga } from "@/components/comum/Estados";
import { Segmentado } from "@/components/comum/Visoes";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { mesesDoPlano, type StatusTarefa } from "@/lib/hub/plano";
import {
  donoDe, mesAtual, ordemTarefas, useAtualizarTarefa, useDadosEmpresa, usePlanosEmpresa, useResumoEmpresa, useTarefasEmpresa, type Tarefa,
} from "@/components/hub/empresa/dados";
import { DetalheTarefa, ListaDonos, NovaTarefaDialog } from "@/components/hub/empresa/DetalheTarefa";
import { EsqueletoCartoes, SemAcesso, SemPlano } from "@/components/hub/empresa/Partes";
import { CartaoTarefa, QuadroTarefas } from "@/components/hub/empresa/QuadroTarefas";
import { ContasProvider, SeletorConta, useContas } from "@/components/hub/empresa/contas";

// Tarefas da empresa cliente (antigo Wise Hub, 11/12/2026).
// Pergunta da tela: "Quem faz o quê e até quando?"
// Saem do plano publicado (uma por ação) e a empresa cria as próprias. Filtros na URL (mês, andamento, responsável, visão)
// e o detalhe aberto por ?tarefa=. A empresa muda andamento, dono, prazo e notas; o resto da tarefa do plano vem do plano.
// Contas por unidade (22/12/2026, migração 90): cada cartão mostra a logo e as 7 letras da conta dona. A conta principal vê
// todas e filtra por conta (?conta=); as outras contas veem só as suas e as da empresa toda.

type FiltroStatus = "todas" | "abertas" | StatusTarefa;
const STATUS_FILTRO: { id: FiltroStatus; rotulo: string }[] = [
  { id: "abertas", rotulo: "Abertas" }, { id: "a_fazer", rotulo: "A fazer" }, { id: "fazendo", rotulo: "Fazendo" }, { id: "feito", rotulo: "Feitas" }, { id: "todas", rotulo: "Todas" },
];
const SEM_DONO = "__sem";

export default function Tarefas() {
  return <ContasProvider><TarefasDaConta /></ContasProvider>;
}

function TarefasDaConta() {
  const { perfil } = useAuth();
  const { contas, principal } = useContas();
  const lider = !!perfil?.is_responsavel_parceiro;
  const [params, setParams] = useSearchParams();
  const tarefasQ = useTarefasEmpresa();
  const planosQ = usePlanosEmpresa();
  const dadosQ = useDadosEmpresa();
  const resumoQ = useResumoEmpresa(dadosQ.data?.caminho);
  const mudar = useAtualizarTarefa();
  const [criando, setCriando] = useState(false);

  const visao = params.get("visao") === "lista" ? "lista" : "quadro";
  const mes = params.get("mes") ?? "todos";
  const status = (params.get("status") as FiltroStatus) || (visao === "quadro" ? "todas" : "abertas");
  const dono = params.get("dono") ?? "todos";
  const aberta = params.get("tarefa");
  const filtraConta = lider && contas.length > 1;
  const conta = filtraConta ? params.get("conta") ?? "todas" : "todas";

  function definir(mudancas: Record<string, string | null>) {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(mudancas)) { if (v == null) p.delete(k); else p.set(k, v); }
    setParams(p, { replace: true });
  }

  const plano = planosQ.data?.publicado ?? null;
  const temaMes = (m: number) => plano?.conteudo?.roteiro?.find((r) => r.mes === m)?.tema;
  // Quem não é a conta principal trabalha só nas próprias tarefas e nas da empresa toda
  const todas = useMemo(() => (tarefasQ.data ?? []).filter((t) => lider || !t.responsavel_perfil_id || t.responsavel_perfil_id === perfil?.id),
    [tarefasQ.data, lider, perfil?.id]);
  const donos = useMemo(() => [...new Set(todas.map(donoDe).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "pt-BR")), [todas]);
  const meses = useMemo(() => [...new Set(todas.map((t) => t.mes).filter((m): m is number => m != null))].sort((a, b) => a - b), [todas]);

  // Mês e responsável primeiro; o andamento por último, para os contadores das pílulas
  const base = todas.filter((t) =>
    (conta === "todas" || (t.responsavel_perfil_id ?? principal?.id) === conta) &&
    (mes === "todos" || (mes === "propria" ? !t.plano_id : String(t.mes) === mes)) &&
    (dono === "todos" || (dono === SEM_DONO ? !donoDe(t) : donoDe(t) === dono)));
  const passa = (t: Tarefa, s: FiltroStatus) => s === "todas" || (s === "abertas" ? t.status !== "feito" : t.status === s);
  const visiveis = visao === "quadro" ? base : base.filter((t) => passa(t, status));
  const filtrando = conta !== "todas" || mes !== "todos" || dono !== "todos" || (visao === "lista" && status !== "abertas");

  function mudarStatus(t: Tarefa, s: StatusTarefa) {
    mudar.mutate({ id: t.id, mudanca: { status: s } });
    if (s === "feito") toast.success("Tarefa concluída.", { action: { label: "Desfazer", onClick: () => mudar.mutate({ id: t.id, mudanca: { status: t.status } }) } });
  }
  const abrir = (id: string) => definir({ tarefa: id });
  const tarefaAberta = aberta ? todas.find((t) => t.id === aberta) ?? null : null;

  const cabecalho = (
    <Cabecalho titulo="Tarefas" descricao="Quem faz o quê e até quando?"
      acoes={perfil?.parceiro_id ? <Button onClick={() => setCriando(true)}><Plus />Criar tarefa</Button> : undefined} />
  );

  if (!perfil?.parceiro_id) return <>{cabecalho}<SemAcesso /></>;
  if (tarefasQ.isLoading) return <>{cabecalho}<EsqueletoCartoes linhas={5} className="[&>div]:h-16" /></>;
  if (tarefasQ.error) return <>{cabecalho}<ErroCarga erro={tarefasQ.error} aoTentar={() => tarefasQ.refetch()} /></>;

  // Sem nenhuma tarefa: ou o plano ainda não saiu, ou a empresa ainda não criou nenhuma
  if (todas.length === 0) {
    return (
      <div className="space-y-6">
        {cabecalho}
        {!plano && !planosQ.isLoading
          ? <SemPlano gerando={!!resumoQ.data?.gerando} caminho={dadosQ.data?.caminho} consultor={dadosQ.data?.consultor?.nome} />
          : (
            <section className="rounded-[14px] border border-dashed border-white/15 p-8 text-center">
              <p className="font-semibold">Nenhuma tarefa por aqui</p>
              <p className="mx-auto mt-1 max-w-[52ch] text-sm text-muted-foreground">As ações do plano viram tarefas quando ele é publicado. Você também pode criar as suas.</p>
              <Button className="mt-4" onClick={() => setCriando(true)}><Plus />Criar tarefa</Button>
            </section>
          )}
        <ListaDonos donos={donos} />
        <NovaTarefaDialog aberto={criando} aoFechar={() => setCriando(false)} />
      </div>
    );
  }

  const semDono = todas.filter((t) => t.status !== "feito" && !donoDe(t)).length;
  const semPrazo = todas.filter((t) => t.status !== "feito" && !t.prazo).length;

  return (
    <div className="space-y-5">
      {cabecalho}

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {filtraConta && (
            <SeletorConta rotulo="Conta" valor={conta} todas="Todas as contas" className="col-span-2 h-9 sm:w-64"
              aoMudar={(v) => definir({ conta: v === "todas" ? null : v })} />
          )}
          <Select value={mes} onValueChange={(v) => definir({ mes: v === "todos" ? null : v })}>
            <SelectTrigger aria-label="Mês do plano" className="h-9 sm:w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os meses</SelectItem>
              {meses.map((m) => <SelectItem key={m} value={String(m)}>Mês {m}{temaMes(m) ? `: ${temaMes(m)}` : ""}</SelectItem>)}
              {todas.some((t) => !t.plano_id) && <SelectItem value="propria">Criadas pela empresa</SelectItem>}
            </SelectContent>
          </Select>
          <Select value={dono} onValueChange={(v) => definir({ dono: v === "todos" ? null : v })}>
            <SelectTrigger aria-label="Responsável" className="h-9 sm:w-56"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todas as pessoas</SelectItem>
              {donos.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
              <SelectItem value={SEM_DONO}>Sem responsável</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Segmentado rotulo="Visão" className="w-full md:w-56" valor={visao}
          opcoes={[{ id: "quadro", rotulo: "Quadro" }, { id: "lista", rotulo: "Lista" }]}
          onChange={(v) => definir({ visao: v === "quadro" ? null : v, status: null })} />
      </div>

      {visao === "lista" && (
        <Chips rotulo="Andamento" valor={status} onChange={(v) => definir({ status: v === "abertas" ? null : v })}
          opcoes={STATUS_FILTRO.map((s) => ({ ...s, n: base.filter((t) => passa(t, s.id)).length }))} />
      )}

      {(semDono > 0 || semPrazo > 0) && (
        <p className="rounded-[10px] bg-warning/10 px-3 py-2 text-sm text-warning">
          {[semDono ? `${semDono} ${semDono === 1 ? "tarefa aberta está" : "tarefas abertas estão"} sem responsável` : null,
            semPrazo ? `${semPrazo} sem prazo` : null].filter(Boolean).join(" e ")}. Abra a tarefa para definir.
        </p>
      )}

      {visiveis.length === 0 ? (
        <section className="rounded-[14px] border border-dashed border-white/15 p-8 text-center">
          <p className="font-semibold">{!filtrando ? (visao === "lista" ? "Tudo feito por aqui" : "Nenhuma tarefa ainda") : "Nenhuma tarefa com esses filtros"}</p>
          <p className="mt-1 text-sm text-muted-foreground">{!filtrando ? (visao === "lista" ? "Todas as tarefas estão concluídas." : "As tarefas do plano aparecem aqui quando ele for publicado.") : filtraConta ? "Mude a conta, o mês, o responsável ou o andamento." : "Mude o mês, o responsável ou o andamento."}</p>
          {filtrando && <Button variant="outline" size="sm" className="mt-4" onClick={() => definir({ conta: null, mes: null, dono: null, status: null })}>Limpar filtros</Button>}
        </section>
      ) : visao === "quadro" ? (
        <QuadroTarefas tarefas={visiveis} abrir={abrir} mudarStatus={mudarStatus} />
      ) : (
        <Lista tarefas={visiveis} temaMes={temaMes} atual={plano ? mesAtual(plano.inicio, undefined, mesesDoPlano(plano.conteudo)) : null} abrir={abrir} mudarStatus={mudarStatus} />
      )}

      <ListaDonos donos={donos} />
      <DetalheTarefa t={tarefaAberta} aberta={!!tarefaAberta} aoFechar={() => definir({ tarefa: null })} donos={donos} temaMes={temaMes} />
      <NovaTarefaDialog aberto={criando} aoFechar={() => setCriando(false)} mesInicial={/^\d$/.test(mes) ? Number(mes) : null} meses={mesesDoPlano(plano?.conteudo)}
        contaInicial={conta !== "todas" ? conta : null} />
    </div>
  );
}

// Lista agrupada por mês do plano; as criadas pela empresa sem mês ficam num grupo próprio no fim
function Lista({ tarefas, temaMes, atual, abrir, mudarStatus }: {
  tarefas: Tarefa[]; temaMes: (m: number) => string | undefined; atual: number | null; abrir: (id: string) => void; mudarStatus: (t: Tarefa, s: StatusTarefa) => void;
}) {
  const grupos = useMemo(() => {
    const m = new Map<string, Tarefa[]>();
    for (const t of tarefas) {
      const k = t.mes != null ? String(t.mes) : "sem";
      m.set(k, [...(m.get(k) ?? []), t]);
    }
    return [...m.entries()].sort(([a], [b]) => (a === "sem" ? 1 : b === "sem" ? -1 : Number(a) - Number(b)))
      .map(([k, ts]) => ({ k, ts: [...ts].sort(ordemTarefas) }));
  }, [tarefas]);
  return (
    <div className="space-y-5">
      {grupos.map(({ k, ts }) => {
        const n = Number(k);
        const titulo = k === "sem" ? "Sem mês definido" : `Mês ${n}${temaMes(n) ? `: ${temaMes(n)}` : ""}`;
        return (
          <section key={k} aria-labelledby={`grupo-${k}`}>
            <h2 id={`grupo-${k}`} className="mb-2 flex items-baseline gap-2 px-1 text-sm font-semibold">
              {titulo}
              {atual === n && <span className="text-xs font-medium text-menta-400">mês atual</span>}
              <span className="ml-auto text-xs font-normal tabular-nums text-muted-foreground">{ts.length}</span>
            </h2>
            <ul className="sombra-cartao divide-y divide-white/10 overflow-hidden rounded-[14px] border border-white/10 bg-card">
              {ts.map((t) => <li key={t.id}><CartaoTarefa t={t} abrir={abrir} mudarStatus={mudarStatus} /></li>)}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
