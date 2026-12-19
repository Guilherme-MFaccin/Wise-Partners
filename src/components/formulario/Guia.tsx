// Explicação do "i" de cada pergunta (19/12/2026): painel com diagrama de exemplo, 2 ou 3 parágrafos (por que,
// como responder, onde buscar e o bom caminho), fontes com ícone e a comparação entre resposta vaga e resposta que ajuda.
// O conteúdo vem do questionário (pergunta.guia e etapa.guia_frases); sem ele, o painel mostra só o "por que perguntamos".
import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowDown, ArrowRight, Brain, Calculator, CalendarDays, Check, Contact, Database, FileSpreadsheet, FileText, Globe,
  Info, Landmark, MessageCircle, Users, X,
} from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Guia, GuiaFrases, VisualGuia } from "@shared/diagnostico360";

const ICONES = {
  sistema: Database, crm: Contact, planilha: FileSpreadsheet, banco: Landmark, contador: Calculator, whatsapp: MessageCircle,
  equipe: Users, internet: Globe, documento: FileText, agenda: CalendarDays, memoria: Brain,
} as const;
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const COR = (i: number) => `hsl(var(--chart-${(i % 5) + 1}))`;

function useCelular() {
  const q = "(max-width: 639px)";
  const [cel, setCel] = useState(() => typeof window !== "undefined" && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const f = () => setCel(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return cel;
}

function Caixa({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-[12px] border border-white/10 bg-white/[0.04] px-3 py-2", className)}>{children}</div>;
}

/** Diagrama de exemplo. Tudo é texto de verdade (lido pelo leitor de tela), sem imagem. */
export function Visual({ v }: { v: VisualGuia }) {
  let corpo: ReactNode = null;
  if (v.tipo === "conta") {
    corpo = (
      <div className="flex flex-wrap items-center gap-2">
        {v.itens.map((it, i) => {
          // O sinal anda junto com a caixa seguinte, para nunca ficar sozinho no fim da linha.
          if ("op" in it && it.op) return null;
          const ant = v.itens[i - 1];
          const op = ant && "op" in ant ? ant.op : null;
          const caixa = (
            <Caixa className={cn(i === v.itens.length - 1 && "border-primary/60 bg-primary/10")}>
              <p className="text-[12px] leading-tight text-neutro-300">{"rotulo" in it ? it.rotulo : ""}</p>
              <p className="text-[17px] font-semibold tabular-nums">{"valor" in it ? it.valor : ""}</p>
            </Caixa>
          );
          return op ? (
            <span key={i} className="flex items-center gap-2">
              <span className="px-0.5 text-[22px] font-semibold text-primary" aria-label={{ "+": "mais", "−": "menos", "×": "vezes", "÷": "dividido por", "=": "igual a" }[op]}>{op}</span>
              {caixa}
            </span>
          ) : <span key={i} className="flex">{caixa}</span>;
        })}
      </div>
    );
  } else if (v.tipo === "fluxo") {
    corpo = (
      <ol className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center">
        {v.passos.map((p, i) => (
          <li key={i} className="flex items-center gap-1.5 sm:contents">
            <span className={cn("flex items-center gap-2 rounded-full border px-3 py-1.5 text-[14px]",
              v.destaque === i ? "border-primary bg-primary/15 font-semibold" : "border-white/15 bg-white/[0.04]")}>
              <span className="text-[12px] tabular-nums text-neutro-300">{i + 1}</span>{p}
              {v.destaque === i && <span className="sr-only"> (a pergunta fala deste passo)</span>}
            </span>
            {i < v.passos.length - 1 && (
              <>
                <ArrowDown className="ml-4 h-4 w-4 text-neutro-300 sm:hidden" aria-hidden />
                <ArrowRight className="hidden h-4 w-4 text-neutro-300 sm:block" aria-hidden />
              </>
            )}
          </li>
        ))}
      </ol>
    );
  } else if (v.tipo === "escada") {
    corpo = (
      <ol className="space-y-1.5">
        {v.niveis.map((n, i) => (
          <li key={i} style={{ marginLeft: `${i * 6}%` }}
            className={cn("rounded-[12px] border px-3 py-2", v.ideal === i ? "border-primary/70 bg-primary/10" : "border-white/10 bg-white/[0.04]")}>
            <p className="flex flex-wrap items-center gap-2 text-[14px] font-semibold">
              <span className="tabular-nums text-neutro-300">{i + 1}.</span>{n.rotulo}
              {v.ideal === i && <span className="rounded-full bg-primary px-2 py-0.5 text-[12px] font-semibold text-primary-foreground">O bom caminho</span>}
            </p>
            {n.d && <p className="text-[13px] leading-snug text-neutro-300">{n.d}</p>}
          </li>
        ))}
      </ol>
    );
  } else if (v.tipo === "divisao") {
    corpo = (
      <div className="space-y-2">
        <div className="flex h-4 w-full overflow-hidden rounded-full" aria-hidden>
          {v.partes.map((p, i) => <span key={i} style={{ width: `${p.pct}%`, background: COR(i) }} className="h-full border-r border-card last:border-r-0" />)}
        </div>
        <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
          {v.partes.map((p, i) => (
            <li key={i} className="flex items-center gap-2 text-[14px]">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: COR(i) }} aria-hidden />
              <span className="min-w-0 flex-1">{p.rotulo}</span><span className="tabular-nums text-neutro-300">{p.pct}%</span>
            </li>
          ))}
        </ul>
      </div>
    );
  } else if (v.tipo === "meses") {
    const altura = { fraco: "30%", normal: "60%", forte: "100%" } as const;
    corpo = (
      <div>
        <ul className="grid h-24 grid-cols-12 items-end gap-1">
          {v.valores.map((m, i) => (
            <li key={i} className="flex h-full flex-col justify-end">
              <span className="block rounded-t-[4px]" aria-hidden
                style={{ height: altura[m], background: m === "forte" ? COR(0) : m === "normal" ? "hsl(var(--chart-muted))" : "hsl(var(--chart-3))" }} />
              <span className="sr-only">{MESES[i]}: {m}</span>
            </li>
          ))}
        </ul>
        <div className="mt-1 grid grid-cols-12 gap-1 text-center text-[11px] text-neutro-300" aria-hidden>{MESES.map((m) => <span key={m}>{m}</span>)}</div>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-neutro-300" aria-hidden>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: COR(0) }} />Forte</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: "hsl(var(--chart-muted))" }} />Normal</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: "hsl(var(--chart-3))" }} />Fraco</span>
        </p>
      </div>
    );
  } else if (v.tipo === "lista") {
    corpo = (
      <dl className="divide-y divide-white/10 rounded-[12px] border border-white/10 bg-white/[0.04]">
        {v.linhas.map((l, i) => (
          <div key={i} className="grid grid-cols-1 gap-0.5 px-3 py-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-3">
            <dt className="text-[13px] text-neutro-300">{l.rotulo}</dt><dd className="text-[14px] font-medium">{l.valor}</dd>
          </div>
        ))}
      </dl>
    );
  }
  if (!corpo) return null;
  return (
    <figure className="space-y-3 rounded-[16px] border border-white/10 bg-white/[0.02] p-4">
      {v.titulo && <figcaption className="text-[13px] font-semibold text-neutro-300">{v.titulo}</figcaption>}
      {corpo}
    </figure>
  );
}

function Comparacao({ vago, bom }: { vago?: string; bom?: string }) {
  if (!vago && !bom) return null;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {vago && (
        <div className="rounded-[14px] border border-dashed border-white/20 p-3">
          <p className="mb-1 flex items-center gap-1.5 text-[13px] font-semibold text-neutro-300"><X className="h-4 w-4" aria-hidden />Resposta vaga</p>
          <p className="text-[14px] leading-snug text-neutro-300">{vago}</p>
        </div>
      )}
      {bom && (
        <div className="rounded-[14px] border border-primary/60 bg-primary/10 p-3">
          <p className="mb-1 flex items-center gap-1.5 text-[13px] font-semibold"><Check className="h-4 w-4 text-primary" aria-hidden />Resposta que ajuda</p>
          <p className="text-[14px] leading-snug">{bom}</p>
        </div>
      )}
    </div>
  );
}

function Corpo({ porque, guia, frases }: { porque?: string; guia?: Guia | GuiaFrases; frases?: { nome: string; texto: string; criterio?: string }[] }) {
  const g = guia as Guia | undefined;
  return (
    <div className="space-y-5">
      {g?.visual && <Visual v={g.visual} />}
      {porque && !g?.paragrafos?.length && <p className="text-[15px] leading-relaxed">{porque}</p>}
      {!!guia?.paragrafos?.length && (
        <div className="space-y-3 text-[15px] leading-relaxed text-neutro-100">{guia.paragrafos.map((p, i) => <p key={i}>{p}</p>)}</div>
      )}
      {frases && frases.some((f) => f.criterio) && (
        <section className="space-y-2">
          <h3 className="text-[15px] font-semibold">Quando marcar 4 ou 5</h3>
          <ul className="space-y-2">
            {frases.map((f) => f.criterio && (
              <li key={f.nome} className="rounded-[12px] border border-white/10 bg-white/[0.04] p-3">
                <p className="text-[13px] text-neutro-300">{f.nome}</p>
                <p className="text-[14px] font-medium leading-snug">{f.texto}</p>
                <p className="mt-1 text-[14px] leading-snug text-neutro-300">{f.criterio}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!!g?.onde?.length && (
        <section className="space-y-2">
          <h3 className="text-[15px] font-semibold">Onde buscar</h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {g.onde.map((o, i) => {
              const Ic = ICONES[o.icone as keyof typeof ICONES] ?? FileText;
              return (
                <li key={i} className="flex items-center gap-3 rounded-[12px] border border-white/10 bg-white/[0.04] p-3 text-[14px] leading-snug">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary"><Ic className="h-[18px] w-[18px]" aria-hidden /></span>
                  {o.texto}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {g && <Comparacao vago={g.vago} bom={g.bom} />}
    </div>
  );
}

/** Botão "i" no canto da pergunta (ou do bloco de frases) que abre o painel com a explicação. */
export function BotaoGuia({ titulo, porque, guia, frases, rotulo = "Como responder" }: {
  titulo: string; porque?: string; guia?: Guia | GuiaFrases; frases?: { nome: string; texto: string; criterio?: string }[]; rotulo?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const cel = useCelular();
  if (!porque && !guia) return null;
  return (
    <Sheet open={aberto} onOpenChange={setAberto}>
      <button type="button" onClick={() => setAberto(true)} aria-haspopup="dialog"
        className="-m-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-neutro-300 transition-colors hover:bg-white/[0.06] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <Info className="h-5 w-5" aria-hidden /><span className="sr-only">{rotulo}: {titulo}</span>
      </button>
      <SheetContent side={cel ? "bottom" : "right"}
        className={cn("flex flex-col gap-0 overflow-hidden p-0", cel ? "max-h-[88dvh] rounded-t-[22px]" : "w-full sm:max-w-xl")}>
        <SheetHeader className="space-y-1 border-b border-white/10 px-5 pb-4 pr-12 pt-5 text-left">
          <p className="text-[13px] font-semibold text-primary">{rotulo}</p>
          <SheetTitle className="text-[19px] leading-snug">{titulo}</SheetTitle>
          {porque && guia?.paragrafos?.length ? <SheetDescription className="text-[14px] leading-snug text-neutro-300">{porque}</SheetDescription>
            : <SheetDescription className="sr-only">Explicação da pergunta</SheetDescription>}
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
          <Corpo porque={porque} guia={guia} frases={frases} />
        </div>
        <div className="border-t border-white/10 px-5 py-3">
          <SheetClose asChild><Button className="h-11 w-full rounded-full">Entendi</Button></SheetClose>
        </div>
      </SheetContent>
    </Sheet>
  );
}
