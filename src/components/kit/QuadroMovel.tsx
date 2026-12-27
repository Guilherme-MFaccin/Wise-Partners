import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type Announcements,
} from "@dnd-kit/core";
import { BotaoI } from "@/components/kit/BotaoI";
import { cn } from "@/lib/utils";

// Quadro de gerir (01/2027): o mesmo desenho do Kanban de acompanhar, para quem muda as coisas de lugar (o time da Wise). O cartão é
// arrastado com o mouse, ou com um toque longo no celular; pelo teclado, a troca é no menu do próprio cartão. `fixa`: a coluna anda sozinha,
// por um fato (aceite, prova, indicação), e não recebe cartão. Quem decide se a mudança vale é a tela, em `aoMover`.
export type ColunaMovel<T> = { id: string; titulo: string; itens: T[]; ajuda?: ReactNode; fixa?: boolean };

export function QuadroMovel<T>({ rotulo, colunas, chave, nome, cartao, podeMover, aoMover, vazio = "Ninguém aqui" }: {
  rotulo: string; colunas: ColunaMovel<T>[]; chave: (x: T) => string; nome: (x: T) => string; cartao: (x: T, solto?: boolean) => ReactNode;
  podeMover?: (x: T) => boolean; aoMover?: (x: T, coluna: string) => void; vazio?: string;
}) {
  const trilho = useRef<HTMLDivElement>(null);
  const [levando, setLevando] = useState<T | null>(null);
  const primeira = colunas.findIndex((c) => c.itens.length > 0);
  const assinatura = colunas.map((c) => c.id).join();
  useEffect(() => {
    const t = trilho.current;
    const alvo = t?.children[0]?.children[primeira] as HTMLElement | undefined;
    if (t && alvo && t.scrollWidth > t.clientWidth) t.scrollLeft = alvo.offsetLeft - parseFloat(getComputedStyle(t).scrollPaddingLeft || "0");
    // Só na abertura e na troca de modelo: mover um cartão não pode mexer na rolagem
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assinatura]);
  const sensores = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );
  const achar = (id: string | number) => colunas.flatMap((c) => c.itens).find((x) => chave(x) === id) ?? null;
  const quem = (id: string | number) => { const x = achar(id); return x ? nome(x) : "Cartão"; };
  const onde = (id: string | number) => colunas.find((c) => c.id === id)?.titulo ?? "outra coluna";
  const avisos: Announcements = {
    onDragStart: ({ active }) => `${quem(active.id)} selecionado para mudar de coluna.`,
    onDragOver: ({ active, over }) => (over ? `${quem(active.id)} sobre ${onde(over.id)}.` : `${quem(active.id)} fora das colunas.`),
    onDragEnd: ({ active, over }) => (over ? `${quem(active.id)} solto em ${onde(over.id)}.` : `${quem(active.id)} não mudou de coluna.`),
    onDragCancel: ({ active }) => `${quem(active.id)} não mudou de coluna.`,
  };

  return (
    <DndContext sensors={sensores} autoScroll={{ threshold: { x: 0.08, y: 0.12 }, acceleration: 5 }}
      onDragStart={(ev) => setLevando(achar(ev.active.id))} onDragCancel={() => setLevando(null)}
      onDragEnd={(ev) => {
        setLevando(null);
        const x = achar(ev.active.id);
        if (!x || !ev.over || !aoMover) return;
        const destino = String(ev.over.id);
        if (!colunas.find((c) => c.id === destino)?.itens.includes(x)) aoMover(x, destino);
      }}
      accessibility={{ announcements: avisos, screenReaderInstructions: { draggable: "Use o menu do cartão para mudar de coluna pelo teclado." } }}>
      <div ref={trilho} role="region" aria-label={rotulo} tabIndex={0}
        className="relative -mx-4 snap-x snap-mandatory scroll-px-4 overflow-x-auto overscroll-x-contain px-4 pb-2 [scrollbar-width:thin] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:-mx-6 sm:snap-none sm:scroll-px-6 sm:px-6">
        <ol className="grid w-max grid-flow-col gap-3">
          {colunas.map((c) => (
            <Coluna key={c.id} id={c.id} titulo={c.titulo} larga={c.itens.length > 0} recebe={!!aoMover && !c.fixa}>
              <div className="flex min-h-[3.5rem] items-start justify-between gap-2 px-2 pb-3 pt-1.5">
                <div className="flex min-w-0 items-start gap-1">
                  <h2 id={`m-${c.id}`} className="min-w-0 text-balance pt-0.5 text-[0.9375rem] font-semibold leading-tight tracking-[-0.01em]">{c.titulo}</h2>
                  {c.ajuda && <BotaoI sobre={c.titulo}>{c.ajuda}</BotaoI>}
                </div>
                {c.itens.length > 0 && <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-full bg-foreground/[0.08] px-1.5 text-xs font-semibold tabular-nums">{c.itens.length}<span className="sr-only">{c.itens.length === 1 ? " cartão" : " cartões"}</span></span>}
              </div>
              {c.itens.length ? (
                <ul className="space-y-2.5">{c.itens.map((x) => (
                  <li key={chave(x)}><Levavel id={chave(x)} ativo={!!aoMover && (podeMover?.(x) ?? true)}>{cartao(x)}</Levavel></li>
                ))}</ul>
              ) : <p className="px-2 pb-3 text-[0.8125rem] text-muted-foreground">{vazio}</p>}
            </Coluna>
          ))}
        </ol>
      </div>
      <DragOverlay dropAnimation={null}>
        {levando ? <div className="sombra-flutuante w-[14rem] cursor-grabbing rounded-[18px]">{cartao(levando, true)}</div> : null}
      </DragOverlay>
    </DndContext>
  );
}

function Coluna({ id, titulo, larga, recebe, children }: { id: string; titulo: string; larga: boolean; recebe: boolean; children: ReactNode }) {
  const { setNodeRef, isOver, active } = useDroppable({ id, disabled: !recebe });
  return (
    <li ref={setNodeRef} aria-label={titulo} className={cn(
      "flex min-w-0 snap-start flex-col rounded-[22px] bg-foreground/[0.035] p-2.5 ring-2 ring-transparent transition-[box-shadow,background-color,opacity] duration-150 motion-reduce:transition-none dark:bg-foreground/[0.05] lg:min-h-[26rem]",
      larga ? "w-[15rem]" : "w-[10rem]", active && !recebe && "opacity-50", isOver && "bg-menta-500/[0.08] ring-menta-500/70")}>{children}</li>
  );
}

function Levavel({ id, ativo, children }: { id: string; ativo: boolean; children: ReactNode }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id, disabled: !ativo });
  return <div ref={setNodeRef} {...listeners} className={cn(ativo && "cursor-grab select-none [-webkit-touch-callout:none]", isDragging && "opacity-40")}>{children}</div>;
}

// Cartão com menu: o corpo abre a página, o menu fica no canto e o rodapé recebe os botões. Link e menu são irmãos, nunca um dentro do outro.
export function CartaoMovel({ corpo, menu, rodape, aviso, feito }: { corpo: ReactNode; menu?: ReactNode; rodape?: ReactNode; aviso?: boolean; feito?: boolean }) {
  return (
    <article className={cn("sombra-cartao relative rounded-[18px] border border-border bg-card", aviso && "border-foreground/30", feito && "border-menta-500/60 bg-menta-500/[0.07]")}>
      {corpo}
      {menu && <div className="absolute right-1.5 top-1.5" onPointerDown={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()} onTouchStart={(e) => e.stopPropagation()}>{menu}</div>}
      {rodape && <div className="border-t border-border px-3.5 py-2.5 text-[0.8125rem] text-muted-foreground">{rodape}</div>}
    </article>
  );
}
