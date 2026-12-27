import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarRange } from "lucide-react";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { toast } from "sonner";
import { ErroCarga } from "@/components/comum/Estados";
import { Segmentado } from "@/components/comum/Visoes";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { Gantt, LegendaGantt, type GrupoGantt } from "@/components/kit/Gantt";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Folha } from "@/components/kit/Folha";
import { empurrar, type TarefaNoTempo } from "@/lib/hub/cronograma";
import { ROTULO_STATUS } from "@/lib/hub/plano";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { diaCurto } from "@/lib/formato";
import { useCronograma, useMudarDatas, useObjetivos, type MudancaData, type TarefaCronograma } from "./dados";

// Cronograma do plano (01/2027): "O que vem primeiro e o que está atrasado?". As mesmas tarefas da aba Tarefas, no tempo. Arrastar muda as
// datas; o prazo combinado no plano fica marcado, para a empresa ver quanto mudou.
export function PainelCronograma({ aoAbrir, semPlano }: { aoAbrir?: (id: string) => void; semPlano?: React.ReactNode }) {
  const q = useCronograma();
  const objetivosQ = useObjetivos();
  const mudar = useMudarDatas();
  const [vendo, setVendo] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  const escala = params.get("escala") === "semanas" ? "semanas" : "tudo";
  const objetivo = params.get("objetivo") ?? "todos";
  const definir = (k: string, v: string | null) => setParams((p) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); return n; }, { replace: true });

  const c = q.data;
  const grupos = useMemo<GrupoGantt[]>(() => {
    if (!c) return [];
    const item = (t: TarefaCronograma) => ({
      id: t.id, titulo: t.titulo, detalhe: t.dono ?? undefined, inicio: t.inicio ?? t.prazo!, fim: t.prazo!, estado: t.atrasada ? "atrasada" as const : t.status, original: t.prazo_plano, depende: t.depende, travada: !t.pode || t.status === "feito",
    });
    const lista = c.tarefas.filter((t) => t.prazo && (objetivo === "todos" || t.objetivo_id === objetivo));
    const usados = new Set<string>();
    const doPlano = c.meses.map((m) => {
      const itens = lista.filter((t) => t.mes === m.mes);
      itens.forEach((t) => usados.add(t.id));
      return { id: `m${m.mes}`, titulo: `Mês ${m.mes}`, detalhe: m.tema ?? undefined, inicio: m.inicio, fim: m.fim, itens: itens.map(item) };
    });
    const outras = lista.filter((t) => !usados.has(t.id));
    return [...doPlano, { id: "outras", titulo: "Criadas pela empresa", itens: outras.map(item) }].filter((g) => g.itens.length);
  }, [c, objetivo]);

  if (q.isLoading) return <EsqueletoTela blocos={["h-11", "h-96"]} rotulo="Carregando o cronograma" />;
  if (q.error) return <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />;
  if (!c?.tarefas.length) {
    return <>{semPlano ?? (
      <section className="rounded-[22px] border border-border bg-card p-6 sm:p-8">
        <CalendarRange className="size-7 text-menta-400" aria-hidden />
        <h2 className="mt-3 text-xl font-semibold tracking-[-0.018em]">Nenhuma tarefa no tempo ainda</h2>
        <p className="mt-1.5 max-w-[60ch] text-[0.9375rem] leading-relaxed text-muted-foreground">Quando o plano for publicado, cada tarefa aparece aqui na semana dela.</p>
      </section>
    )}</>;
  }
  const atrasadas = c.tarefas.filter((t) => t.atrasada).length;
  const semPrazo = c.tarefas.filter((t) => !t.prazo).length;
  const ate = c.tarefas.reduce<string>((m, t) => (t.prazo && t.prazo > m ? t.prazo : m), "");
  const passa = c.fim && ate > c.fim ? differenceInCalendarDays(parseISO(ate), parseISO(c.fim)) : 0;
  const objetivos = (objetivosQ.data ?? []).filter((o) => o.tarefas.total > 0);

  function mudarDatas(id: string, inicio: string, prazo: string) {
    const t = c!.tarefas.find((x) => x.id === id)!;
    const junto = empurrar(c!.tarefas as TarefaNoTempo[], id, prazo);
    const voltar = { label: "Desfazer", onClick: () => mudar.mutate([{ id, inicio: t.inicio, prazo: t.prazo! }]) };
    mudar.mutate([{ id, inicio, prazo }], { onSuccess: () => {
      if (junto.length) toast(junto.length === 1 ? "Uma tarefa depende desta e começaria antes da hora." : `${junto.length} tarefas dependem desta e começariam antes da hora.`, { duration: 10_000, action: { label: "Mudar junto", onClick: () => mudar.mutate(junto) } });
      else toast.success(`Novo prazo: ${diaCurto(prazo)}.`, { action: voltar });
    } });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <p className="text-[0.9375rem] leading-relaxed">
          {atrasadas ? <><span className="font-semibold text-red-300">{atrasadas} {atrasadas === 1 ? "tarefa atrasada" : "tarefas atrasadas"}.</span> </> : <span className="font-semibold">Nada atrasado. </span>}
          <span className="text-muted-foreground">{passa > 0 ? `Do jeito que está, o projeto passa ${passa} ${passa === 1 ? "dia" : "dias"} do prazo final.` : c.fim ? `O projeto termina em ${diaCurto(c.fim)}.` : ""}</span>
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          {objetivos.length > 1 && (
            <Select value={objetivo} onValueChange={(v) => definir("objetivo", v === "todos" ? null : v)}>
              <SelectTrigger className="h-10 sm:w-64" aria-label="Objetivo"><SelectValue /></SelectTrigger>
              <SelectContent className="max-w-[min(24rem,90vw)]"><SelectItem value="todos">Todos os objetivos</SelectItem>{objetivos.map((o) => <SelectItem key={o.id} value={o.id}>{o.titulo}</SelectItem>)}</SelectContent>
            </Select>
          )}
          <Segmentado rotulo="Escala" className="sm:shrink-0 [&_button]:whitespace-nowrap" valor={escala} onChange={(v) => definir("escala", v === "semanas" ? "semanas" : null)} opcoes={[{ id: "tudo", rotulo: "Projeto inteiro" }, { id: "semanas", rotulo: "De perto" }]} />
        </div>
      </div>
      {grupos.length ? <Gantt grupos={grupos} hoje={c.hoje} escala={escala} rotulo="Cronograma do plano" aoAbrir={aoAbrir ?? setVendo} aoMudar={mudarDatas} />
        : <p className="rounded-[18px] border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Nenhuma tarefa com prazo neste objetivo.</p>}
      <DatasDaTarefa key={vendo ?? ""} t={c.tarefas.find((t) => t.id === vendo)} aoFechar={() => setVendo(null)} aoMudar={mudarDatas} />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <LegendaGantt />
        <p className="hidden text-[0.8125rem] text-muted-foreground [@media(pointer:fine)]:block">Arraste a barra para mudar as datas.</p>
      </div>
      {semPrazo > 0 && <p className="text-sm text-muted-foreground">{semPrazo === 1 ? "Uma tarefa sem prazo não aparece aqui." : `${semPrazo} tarefas sem prazo não aparecem aqui.`} Coloque o prazo em Tarefas.</p>}
    </div>
  );
}

/** A tarefa em resumo, para quem não tem a folha completa (a Wise): quem faz, o andamento e as datas */
function DatasDaTarefa({ t, aoFechar, aoMudar }: { t?: TarefaCronograma; aoFechar: () => void; aoMudar: (id: string, inicio: string, prazo: string) => void }) {
  const [inicio, setInicio] = useState(t?.inicio ?? t?.prazo ?? "");
  const [prazo, setPrazo] = useState(t?.prazo ?? "");
  const ok = !!inicio && !!prazo && inicio <= prazo;
  return (
    <Dialog open={!!t} onOpenChange={(v) => !v && aoFechar()}>
      {t && (
        <Folha>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (ok) { aoMudar(t.id, inicio, prazo); aoFechar(); } }}>
            <div className="pr-6"><DialogTitle className="text-xl leading-snug">{t.titulo}</DialogTitle><DialogDescription className="mt-1.5">{[t.atrasada ? "Atrasada" : ROTULO_STATUS[t.status], t.dono ?? "Sem responsável", t.prazo_plano && t.desvio ? `prazo do plano em ${diaCurto(t.prazo_plano)}` : null].filter(Boolean).join(", ")}</DialogDescription></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label htmlFor="dt-i">Começa</Label><Input id="dt-i" type="date" className="h-11" value={inicio} onChange={(e) => setInicio(e.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="dt-f">Prazo</Label><Input id="dt-f" type="date" className="h-11" value={prazo} aria-invalid={!ok} onChange={(e) => setPrazo(e.target.value)} /></div>
            </div>
            <Button type="submit" className="h-11 w-full" disabled={!ok || !t.pode}>Salvar datas</Button>
          </form>
        </Folha>
      )}
    </Dialog>
  );
}
