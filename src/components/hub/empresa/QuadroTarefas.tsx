import { useMemo, useState } from "react";
import {
  DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import { PlayCircle, Sparkles } from "lucide-react";
import { ROTULO_STATUS, type StatusTarefa } from "@/lib/hub/plano";
import { cn } from "@/lib/utils";
import { donoDe, type Tarefa } from "./dados";
import { BotaoConcluir, SeloPrazo } from "./Partes";
import { SeloConta, useContaDaTarefa } from "./contas";

// Tarefas da empresa: o cartão (usado na lista e no quadro) e o quadro por andamento, com arrastar entre as colunas
// (mouse, toque com espera curta e teclado). Cada cartão abre o detalhe; o círculo conclui sem abrir.

export function CartaoTarefa({ t, abrir, mudarStatus, arrastando, compacto, mostrarConta = true }: {
  t: Tarefa; abrir: (id: string) => void; mudarStatus: (t: Tarefa, s: StatusTarefa) => void; arrastando?: boolean; compacto?: boolean;
  /** Falso no quadro de uma conta só (Equipe), onde o selo repetiria a mesma conta em todos os cartões */
  mostrarConta?: boolean;
}) {
  const dono = donoDe(t);
  const conta = useContaDaTarefa(t);
  const feita = t.status === "feito";
  return (
    <div className={cn("relative flex items-start gap-3 bg-card text-left", compacto ? "rounded-[10px] border border-white/10 p-3 hover:border-white/20" : "px-4 py-3 hover:bg-white/[0.03]",
      arrastando && "rotate-1 sombra-flutuante")}>
      <BotaoConcluir t={t} aoMudar={(f) => mudarStatus(t, f ? "feito" : "a_fazer")} className="relative z-10 mt-0.5" />
      <div className="min-w-0 flex-1">
        {/* O título abre a tarefa; a área clicável cobre o cartão inteiro */}
        <button type="button" onClick={() => abrir(t.id)}
          className={cn("block w-full text-left text-[0.9375rem] font-medium leading-snug outline-none [overflow-wrap:anywhere] after:absolute after:inset-0 after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring",
            compacto ? "after:rounded-[10px]" : "", feita && "text-muted-foreground line-through")}>
          {t.titulo}
        </button>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          {/* A conta dona da tarefa (logo e 7 letras), para cada unidade achar a sua no quadro */}
          {mostrarConta && conta && <SeloConta conta={conta} className="max-w-[8.5rem]" />}
          <SeloPrazo t={t} />
          <span className={cn("text-xs", dono ? "text-muted-foreground" : "text-warning")}>{dono ?? "Sem responsável"}</span>
          {!compacto && t.status === "fazendo" && <span className="text-xs font-medium text-sky-300">Fazendo</span>}
          {!compacto && !t.plano_id && <span className="text-xs text-muted-foreground">Criada pela empresa</span>}
          {(t.conteudo || t.aula_codigo === "IMS") && (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><PlayCircle className="size-3.5 text-menta-400" aria-hidden />Com vídeo</span>
          )}
          {t.sugestao?.passos?.length && t.status !== "feito" ? <Sparkles className="h-3.5 w-3.5 text-menta-400" aria-label="Tem passo a passo" /> : null}
        </div>
      </div>
    </div>
  );
}

const COLUNAS: StatusTarefa[] = ["a_fazer", "fazendo", "feito"];
const PONTO: Record<StatusTarefa, string> = { a_fazer: "bg-white/30", fazendo: "bg-sky-300", feito: "bg-primary" };

function Arrastavel({ t, children }: { t: Tarefa; children: React.ReactNode }) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: t.id });
  return <div ref={setNodeRef} {...listeners} {...attributes} role="group" aria-label={t.titulo} aria-roledescription="tarefa arrastável" className={cn("touch-manipulation rounded-[10px] outline-none focus-visible:ring-2 focus-visible:ring-ring", isDragging && "opacity-40")}>{children}</div>;
}

function Coluna({ status, n, children }: { status: StatusTarefa; n: number; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section ref={setNodeRef} aria-label={`${ROTULO_STATUS[status]}, ${n} ${n === 1 ? "tarefa" : "tarefas"}`}
      className={cn("flex w-[82vw] max-w-[320px] shrink-0 flex-col rounded-[14px] border border-white/10 bg-white/[0.02] transition-colors md:w-auto md:max-w-none md:shrink",
        isOver && "border-primary/60 bg-primary/5")}>
      <header className="flex items-center gap-2 px-3 py-2.5">
        <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", PONTO[status])} aria-hidden />
        <h3 className="text-sm font-semibold">{ROTULO_STATUS[status]}</h3>
        <span className="text-xs tabular-nums text-muted-foreground">{n}</span>
      </header>
      <div className="flex min-h-24 flex-col gap-2 px-2 pb-2">{children}</div>
    </section>
  );
}

export function QuadroTarefas({ tarefas, abrir, mudarStatus, mostrarConta = true }: {
  tarefas: Tarefa[]; abrir: (id: string) => void; mudarStatus: (t: Tarefa, s: StatusTarefa) => void; mostrarConta?: boolean;
}) {
  const [ativa, setAtiva] = useState<Tarefa | null>(null);
  const sensores = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );
  const porId = useMemo(() => new Map(tarefas.map((t) => [t.id, t])), [tarefas]);
  function soltar(e: DragEndEvent) {
    setAtiva(null);
    const t = porId.get(String(e.active.id));
    const destino = e.over?.id as StatusTarefa | undefined;
    if (t && destino && destino !== t.status) mudarStatus(t, destino);
  }
  return (
    <DndContext sensors={sensores} onDragStart={(e) => setAtiva(porId.get(String(e.active.id)) ?? null)} onDragEnd={soltar} onDragCancel={() => setAtiva(null)}
      accessibility={{ screenReaderInstructions: { draggable: "Para mudar o andamento, aperte espaço, use as setas para escolher a coluna e aperte espaço de novo para soltar." } }}>
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:px-6 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
        {COLUNAS.map((s) => {
          const lista = tarefas.filter((t) => t.status === s);
          return (
            <Coluna key={s} status={s} n={lista.length}>
              {lista.length === 0 && <p className="px-2 py-6 text-center text-xs text-muted-foreground">Arraste uma tarefa para cá</p>}
              {lista.map((t) => <Arrastavel key={t.id} t={t}><CartaoTarefa t={t} abrir={abrir} mudarStatus={mudarStatus} compacto mostrarConta={mostrarConta} /></Arrastavel>)}
            </Coluna>
          );
        })}
      </div>
      <DragOverlay dropAnimation={null}>{ativa && <div className="w-72"><CartaoTarefa t={ativa} abrir={() => {}} mudarStatus={() => {}} compacto arrastando mostrarConta={mostrarConta} /></div>}</DragOverlay>
    </DndContext>
  );
}
