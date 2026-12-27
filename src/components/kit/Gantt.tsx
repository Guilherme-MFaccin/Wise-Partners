import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";

// Cronograma em barras (01/2027). Uma linha por tarefa, os dias na horizontal, os meses do plano em grupos e o dia de hoje marcado.
// Com o mouse, arraste a barra para mudar as datas ou a ponta direita para mudar só o prazo. No teclado: setas movem um dia, Shift e setas
// mudam só o prazo, Enter abre. No toque, a barra abre a tarefa, e a rolagem lateral fica livre.
export type ItemGantt = {
  id: string; titulo: string; detalhe?: string; inicio: string; fim: string; estado: "feito" | "fazendo" | "a_fazer" | "atrasada";
  /** Prazo combinado no começo, quando mudou */
  original?: string | null; depende?: string[]; travada?: boolean;
};
export type GrupoGantt = { id: string; titulo: string; detalhe?: string; inicio?: string | null; fim?: string | null; itens: ItemGantt[] };

const DIA = 86_400_000;
const n = (s: string) => Date.parse(`${s.slice(0, 10)}T00:00:00Z`) / DIA;
const iso = (d: number) => new Date(d * DIA).toISOString().slice(0, 10);
const CURTO = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", timeZone: "UTC" });
const NOME_MES = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" });
const curto = (d: number) => CURTO.format(new Date(d * DIA)).replace(".", "").replace(" de ", " ");
const LINHA = 44, GRUPO = 40, TOPO = 52;
const COR: Record<ItemGantt["estado"], string> = {
  feito: "bg-primary text-primary-foreground", fazendo: "bg-[hsl(var(--chart-2)/0.25)] text-foreground ring-1 ring-inset ring-[hsl(var(--chart-2))]",
  a_fazer: "bg-foreground/10 text-foreground ring-1 ring-inset ring-foreground/20", atrasada: "bg-destructive/15 text-foreground ring-1 ring-inset ring-destructive",
};
export const ESTADO_GANTT: Record<ItemGantt["estado"], string> = { feito: "Feita", fazendo: "Fazendo", a_fazer: "A fazer", atrasada: "Atrasada" };

export function LegendaGantt({ className }: { className?: string }) {
  return (
    <ul className={cn("flex flex-wrap gap-x-4 gap-y-1.5 text-[0.8125rem] text-muted-foreground", className)} aria-label="O que cada cor quer dizer">
      {(Object.keys(COR) as ItemGantt["estado"][]).map((e) => <li key={e} className="flex items-center gap-1.5"><span aria-hidden className={cn("h-3 w-5 rounded-[4px]", COR[e])} />{ESTADO_GANTT[e]}</li>)}
      <li className="flex items-center gap-1.5"><span aria-hidden className="h-3.5 border-l-2 border-dashed border-foreground/50" />Prazo do plano</li>
    </ul>
  );
}

export function Gantt({ grupos, hoje, rotulo, escala = "semanas", aoAbrir, aoMudar }: {
  grupos: GrupoGantt[]; hoje: string; rotulo: string; escala?: "semanas" | "tudo"; aoAbrir?: (id: string) => void; aoMudar?: (id: string, inicio: string, fim: string) => void;
}) {
  const rolo = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(0);
  const [mov, setMov] = useState<{ id: string; ini: number; fim: number } | null>(null);
  const gesto = useRef<{ x: number; ini: number; fim: number; soFim: boolean; andou: boolean } | null>(null);
  const tecla = useRef<ReturnType<typeof setTimeout>>();

  useLayoutEffect(() => {
    const el = rolo.current;
    if (!el) return;
    const o = new ResizeObserver(() => setLargura(el.clientWidth));
    o.observe(el);
    return () => o.disconnect();
  }, []);

  const { de, ate } = useMemo(() => {
    const ds = grupos.flatMap((g) => [g.inicio, g.fim, ...g.itens.flatMap((i) => [i.inicio, i.fim, i.original])]).filter((x): x is string => !!x).map(n);
    if (!ds.length) ds.push(n(hoje));
    // Começa numa segunda-feira e deixa respiro no fim
    const a = Math.min(...ds) - 2;
    return { de: a - ((new Date(a * DIA).getUTCDay() + 6) % 7), ate: Math.max(...ds) + 6 };
  }, [grupos, hoje]);
  const dias = ate - de + 1;
  const estreito = largura > 0 && largura < 720;
  const nomes = estreito ? 0 : Math.min(320, Math.round(largura * 0.32));
  const px = escala === "tudo" ? Math.max(2.5, (largura - nomes) / dias) : estreito ? 11 : 16;
  const x = (d: number) => (d - de) * px;
  const tela = dias * px;
  const hj = n(hoje);
  const alturaLinha = estreito ? 64 : LINHA;

  // Abre com o dia de hoje à vista
  useEffect(() => {
    const el = rolo.current;
    if (el && largura) el.scrollLeft = Math.max(0, (hj - de) * px - (largura - nomes) * 0.35);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [de, px, nomes, largura > 0]);
  useEffect(() => () => clearTimeout(tecla.current), []);

  const lugar = new Map<string, { y: number; ini: number; fim: number }>();
  let y = TOPO;
  const linhas = grupos.map((g) => {
    const topo = y; y += GRUPO;
    const itens = g.itens.map((i) => {
      const m = mov?.id === i.id ? mov : { ini: n(i.inicio), fim: n(i.fim) };
      const l = { i, y, ini: m.ini, fim: m.fim };
      lugar.set(i.id, l); y += alturaLinha;
      return l;
    });
    return { g, topo, itens };
  });
  const altura = y;

  const semanas = Array.from({ length: Math.ceil(dias / 7) }, (_, i) => de + i * 7);
  const meses: { d: number; nome: string }[] = [];
  for (let d = de; d <= ate; d++) { const dt = new Date(d * DIA); if (d === de || dt.getUTCDate() === 1) meses.push({ d, nome: NOME_MES.format(dt).replace(/^./, (l) => l.toUpperCase()) + (dt.getUTCMonth() === 0 || d === de ? ` ${dt.getUTCFullYear()}` : "") }); }
  const passo = px * 7 < 34 ? Math.ceil(34 / (px * 7)) : 1;

  function soltar(i: ItemGantt, m: { ini: number; fim: number } | null) {
    if (m && (m.ini !== n(i.inicio) || m.fim !== n(i.fim))) aoMudar?.(i.id, iso(m.ini), iso(m.fim));
    setMov(null);
  }

  return (
    <div ref={rolo} role="region" aria-label={rotulo} tabIndex={0}
      className="relative overflow-x-auto overscroll-x-contain rounded-[18px] border border-border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <div className="relative" style={{ width: nomes + tela, height: altura }}>
        {/* Dias: meses e semanas no alto, o plano no fundo */}
        <div aria-hidden className="absolute inset-y-0" style={{ left: nomes, width: tela }}>
          {meses.map((m, k) => <span key={m.d} className="absolute top-2 truncate text-xs font-semibold" style={{ left: x(m.d) + 6, maxWidth: ((meses[k + 1]?.d ?? ate + 1) - m.d) * px - 8 }}>{m.nome}</span>)}
          {semanas.map((s, k) => (
            <span key={s} className="absolute bottom-0 border-l border-foreground/[0.06]" style={{ left: x(s), top: 28 }}>
              {k % passo === 0 && <span className="pl-1.5 text-[0.6875rem] tabular-nums text-muted-foreground">{new Date(s * DIA).getUTCDate()}</span>}
            </span>
          ))}
          {hj >= de && hj <= ate && (
            <span className="absolute bottom-0 z-[3] w-0.5 bg-primary" style={{ left: x(hj) + px / 2 - 1, top: 30 }}>
              <span className="absolute -top-[1.35rem] left-1/2 -translate-x-1/2 rounded-full bg-primary px-2 py-0.5 text-[0.6875rem] font-semibold text-primary-foreground">Hoje</span>
            </span>
          )}
        </div>

        {/* O que depende de quê */}
        <svg aria-hidden className="pointer-events-none absolute top-0 z-[1]" style={{ left: nomes }} width={tela} height={altura}>
          {grupos.flatMap((g) => g.itens.flatMap((i) => (i.depende ?? []).map((id) => {
            const a = lugar.get(id), b = lugar.get(i.id);
            if (!a || !b) return null;
            const meio = estreito ? 46 : alturaLinha / 2, x1 = x(a.fim + 1), y1 = a.y + meio, x2 = x(b.ini), y2 = b.y + meio, dobra = Math.max(x1 + 6, Math.min(x2 - 6, x1 + 6));
            const cedo = b.ini <= a.fim;
            return <path key={`${id}-${i.id}`} d={`M${x1} ${y1} H${dobra} V${cedo ? y2 - 14 : y2} ${cedo ? `H${x2 - 6} V${y2}` : ""} H${x2}`} fill="none" strokeWidth="1.5" className={cedo ? "stroke-warning" : "stroke-foreground/30"} />;
          })))}
        </svg>

        {linhas.map(({ g, topo, itens }) => (
          <section key={g.id} aria-label={g.titulo}>
            <div className="absolute inset-x-0 flex items-center border-y border-border bg-muted/50" style={{ top: topo, height: GRUPO }}>
              {g.inicio && g.fim && <span aria-hidden className="absolute bottom-0 h-1 rounded-full bg-foreground/25" style={{ left: nomes + x(n(g.inicio)), width: (n(g.fim) - n(g.inicio) + 1) * px }} />}
              <h3 className="sticky left-0 z-[5] flex max-w-[min(100%,34rem)] items-baseline gap-2 truncate px-4 text-sm font-semibold">{g.titulo}{g.detalhe && <span className="truncate text-xs font-normal text-muted-foreground">{g.detalhe}</span>}</h3>
            </div>
            <ul>
              {itens.map(({ i, y: yi, ini, fim }) => {
                const w = Math.max((fim - ini + 1) * px, 10);
                const muda = !!aoMudar && !i.travada;
                const datas = `${curto(ini)} a ${curto(fim)}`;
                return (
                  <li key={i.id} className="absolute left-0 w-full border-b border-border" style={{ top: yi, height: alturaLinha }}>
                    <div className={cn("sticky left-0 z-[4] flex h-full items-center", estreito ? "h-7 w-max max-w-[90vw] items-end px-3 [&>button]:rounded-[4px] [&>button]:bg-card [&>button]:pr-1.5" : "border-r border-border bg-card px-4")} style={estreito ? { maxWidth: largura } : { width: nomes }}>
                      <button type="button" tabIndex={-1} onClick={() => aoAbrir?.(i.id)} className="min-w-0 truncate text-left text-[0.8125rem] font-medium [@media(hover:hover)]:hover:underline" title={i.titulo}>{i.titulo}</button>
                    </div>
                    {i.original && n(i.original) !== fim && (
                      <span aria-hidden title={`Prazo do plano: ${curto(n(i.original))}`} className="absolute z-[2] border-l-2 border-dashed border-foreground/50" style={{ left: nomes + x(n(i.original) + 1) - 1, top: estreito ? 31 : 6, bottom: estreito ? 3 : 6 }} />
                    )}
                    <button type="button" data-barra={i.id}
                      aria-label={`${i.titulo}. ${ESTADO_GANTT[i.estado]}. ${datas}${i.detalhe ? `. ${i.detalhe}` : ""}`} aria-keyshortcuts={muda ? "ArrowLeft ArrowRight Shift+ArrowLeft Shift+ArrowRight" : undefined}
                      title={`${i.titulo}\n${datas}${i.detalhe ? `\n${i.detalhe}` : ""}`}
                      onClick={() => { if (!gesto.current?.andou) aoAbrir?.(i.id); gesto.current = null; }}
                      onPointerDown={(e) => {
                        gesto.current = null;
                        if (!muda || e.pointerType !== "mouse" || e.button !== 0) return;
                        e.currentTarget.setPointerCapture(e.pointerId);
                        gesto.current = { x: e.clientX, ini, fim, soFim: e.currentTarget.getBoundingClientRect().right - e.clientX < 9, andou: false };
                      }}
                      onPointerMove={(e) => {
                        const q = gesto.current;
                        if (!q || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
                        if (!q.andou && Math.abs(e.clientX - q.x) < 4) return;
                        q.andou = true;
                        const d = Math.round((e.clientX - q.x) / px);
                        setMov({ id: i.id, ini: q.soFim ? q.ini : q.ini + d, fim: Math.max(q.fim + d, q.soFim ? q.ini : -Infinity) });
                      }}
                      onPointerUp={() => { if (gesto.current?.andou) soltar(i, mov); }}
                      onPointerCancel={() => { gesto.current = null; setMov(null); }}
                      onKeyDown={(e) => {
                        if (!muda || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
                        e.preventDefault();
                        const d = e.key === "ArrowRight" ? 1 : -1;
                        const m = { id: i.id, ini: e.shiftKey ? ini : ini + d, fim: Math.max(fim + d, e.shiftKey ? ini : -Infinity) };
                        setMov(m); clearTimeout(tecla.current); tecla.current = setTimeout(() => soltar(i, m), 700);
                      }}
                      className={cn("absolute z-[2] flex items-center rounded-[8px] text-left text-xs font-medium outline-none focus-visible:z-[6] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
                        COR[i.estado], muda && "[@media(pointer:fine)]:cursor-grab active:cursor-grabbing", mov?.id === i.id && "z-[6] shadow-lg", estreito && "before:absolute before:inset-x-0 before:-top-3 before:bottom-[-0.375rem] before:content-['']")}
                      style={{ left: nomes + x(ini), width: w, top: estreito ? 32 : 9, height: estreito ? 26 : alturaLinha - 18 }}>
                      {mov?.id === i.id && <span role="status" className="absolute bottom-full left-0 mb-1 whitespace-nowrap rounded-[6px] bg-foreground px-2 py-1 text-xs font-semibold text-background">{datas}</span>}
                      {w > 64 && i.detalhe && <span className="truncate px-2" aria-hidden>{i.detalhe}</span>}
                      {muda && <span aria-hidden className="absolute inset-y-0 right-0 hidden w-2 cursor-ew-resize [@media(pointer:fine)]:block" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
