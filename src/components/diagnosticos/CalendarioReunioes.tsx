import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Vazio } from "@/components/comum/Estados";
import { cn } from "@/lib/utils";

// Calendário das reuniões de diagnóstico (30/11/2026): o mês em grade no computador e a agenda por dia no celular.
// Cada reunião abre o cartão do cliente na lista. As mesmas reuniões aparecem em Tarefas, na data marcada.
export type Reuniao = { id: string; quando: string; empresa: string; parceiro: string | null; feita: boolean };

const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const chaveDia = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export function CalendarioReunioes({ reunioes, aoAbrir }: { reunioes: Reuniao[]; aoAbrir: (id: string) => void }) {
  const hoje = new Date();
  const [mes, setMes] = useState(() => new Date(hoje.getFullYear(), hoje.getMonth(), 1));
  const porDia = useMemo(() => {
    const m = new Map<string, Reuniao[]>();
    for (const r of [...reunioes].sort((a, b) => a.quando.localeCompare(b.quando))) {
      const k = chaveDia(new Date(r.quando));
      m.set(k, [...(m.get(k) ?? []), r]);
    }
    return m;
  }, [reunioes]);
  const inicioGrade = new Date(mes.getFullYear(), mes.getMonth(), 1 - mes.getDay());
  const dias = Array.from({ length: 42 }, (_, i) => new Date(inicioGrade.getFullYear(), inicioGrade.getMonth(), inicioGrade.getDate() + i));
  const semanas = dias[35].getMonth() === mes.getMonth() ? 6 : 5;
  const doMes = dias.filter((d) => d.getMonth() === mes.getMonth() && porDia.has(chaveDia(d)));
  const ir = (delta: number) => setMes((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));
  const item = (r: Reuniao) => (
    <button key={r.id} type="button" onClick={() => aoAbrir(r.id)}
      className={cn("pressionavel block w-full rounded-[8px] px-2 py-1 text-left text-xs hover:bg-white/10",
        r.feita ? "bg-white/5 text-muted-foreground" : "bg-menta-500/15 text-foreground")}>
      <span className="font-semibold tabular-nums">{hora(r.quando)}</span> <span className="break-words">{r.empresa}</span>
    </button>
  );

  return (
    <section aria-label="Calendário das reuniões de diagnóstico" className="rounded-[18px] border border-white/10 bg-card p-3 sm:p-4">
      <header className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{MESES[mes.getMonth()][0].toUpperCase() + MESES[mes.getMonth()].slice(1)} de {mes.getFullYear()}</h2>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" aria-label="Mês anterior" onClick={() => ir(-1)}><ChevronLeft /></Button>
          <Button variant="outline" size="sm" onClick={() => setMes(new Date(hoje.getFullYear(), hoje.getMonth(), 1))}>Hoje</Button>
          <Button variant="ghost" size="icon" aria-label="Próximo mês" onClick={() => ir(1)}><ChevronRight /></Button>
        </div>
      </header>

      {/* Computador: grade do mês */}
      <div className="hidden md:block">
        <div className="grid grid-cols-7 gap-1 pb-1 text-center text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
          {DIAS.map((d) => <div key={d}>{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {dias.slice(0, semanas * 7).map((d) => {
            const k = chaveDia(d);
            const doDia = porDia.get(k) ?? [];
            const fora = d.getMonth() !== mes.getMonth();
            return (
              <div key={k} className={cn("min-h-[96px] rounded-[10px] border p-1.5", fora ? "border-transparent opacity-40" : "border-white/10",
                k === chaveDia(hoje) && "border-menta-500/60")}>
                <p className={cn("mb-1 text-xs tabular-nums", k === chaveDia(hoje) ? "font-bold text-menta-400" : "text-muted-foreground")}>{d.getDate()}</p>
                <div className="space-y-1">{doDia.map(item)}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Celular: agenda do mês por dia */}
      <div className="md:hidden">
        {doMes.length === 0 ? (
          <Vazio titulo="Nenhuma reunião neste mês">Quando alguém marcar uma reunião de diagnóstico, ela aparece aqui e em Tarefas.</Vazio>
        ) : (
          <ol className="space-y-3">
            {doMes.map((d) => (
              <li key={chaveDia(d)}>
                <p className="mb-1 text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  {DIAS[d.getDay()]}, {d.getDate()} de {MESES[d.getMonth()]}
                </p>
                <div className="space-y-1">{(porDia.get(chaveDia(d)) ?? []).map(item)}</div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
