import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AFIRMACOES, CRITERIOS, ESCALA, NIVEIS, PILARES, TOTAL_PERGUNTAS, chaveResposta, nomeCriterio, nomePilar, type ChavePilar, type ResultadoMatriz,
} from "@/lib/diagnostico";
import { cn } from "@/lib/utils";
import { notasDoPilar, notasMarcadas } from "./progresso";

// Matriz 5x5 na reunião de diagnóstico: o consultor lê a frase, escuta e marca a nota de 1 a 5 pela evidência (01/2027: só ele marca).
// Um pilar por vez, com botões grandes, para usar no tablet. O resultado é calculado no banco quando as 25 notas estão marcadas.
// notasCliente: só nos diagnósticos antigos, que guardavam também a nota do cliente. Aparece ao lado, sem poder mudar.
export function MatrizEditor({ notas, onChange, resultado, desabilitado, notasCliente }: {
  notas: Record<string, number>;
  onChange: (chave: string, nota: number) => void;
  resultado: ResultadoMatriz | null;
  desabilitado?: boolean;
  notasCliente?: Record<string, number>;
}) {
  const [pilar, setPilar] = useState<ChavePilar>(() => PILARES.find((p) => notasDoPilar(notas, p.chave) < CRITERIOS.length)?.chave ?? PILARES[0].chave);
  const p = PILARES.find((x) => x.chave === pilar)!;
  const total = notasMarcadas(notas), completo = notasDoPilar(notas, pilar) === CRITERIOS.length;
  // O próximo pilar com nota faltando, a partir deste
  const i = PILARES.indexOf(p);
  const proximo = [...PILARES.slice(i + 1), ...PILARES.slice(0, i)].find((x) => notasDoPilar(notas, x.chave) < CRITERIOS.length);
  const ir = (c: ChavePilar) => { setPilar(c); requestAnimationFrame(() => document.getElementById("matriz-topo")?.scrollIntoView({ block: "start", behavior: "smooth" })); };

  return (
    <div id="matriz-topo" className="scroll-mt-24 space-y-5">
      <div>
        <p className="flex items-baseline gap-2" aria-live="polite">
          <span className="text-3xl font-bold tabular-nums tracking-[-0.03em]">{total}</span><span className="text-[0.9375rem] text-muted-foreground">de {TOTAL_PERGUNTAS} notas marcadas</span>
        </p>
        <div aria-hidden className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-menta-500 transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(100 * total) / TOTAL_PERGUNTAS}%` }} />
        </div>
      </div>

      <div role="tablist" aria-label="Pilares" className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1 [scrollbar-width:none] md:grid md:grid-cols-5">
        {PILARES.map((x) => {
          const n = notasDoPilar(notas, x.chave), aqui = x.chave === pilar;
          return (
            <button key={x.chave} type="button" role="tab" aria-selected={aqui} aria-label={`${x.nome}: ${n} de ${CRITERIOS.length} notas`} onClick={() => setPilar(x.chave)}
              className={cn("pressionavel min-h-14 min-w-[7.25rem] shrink-0 rounded-[14px] border px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                aqui ? "border-menta-500 bg-menta-500/10" : "border-border hover:bg-muted/60")}>
              <span className="block text-sm font-semibold leading-tight">{x.nome.split(" ")[0]}</span>
              <span className={cn("mt-0.5 flex items-center gap-1 text-xs tabular-nums", n === CRITERIOS.length ? "text-menta-400" : "text-muted-foreground")}>{n === CRITERIOS.length && <Check className="size-3.5" aria-hidden />}{n} de {CRITERIOS.length}</span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel" aria-label={p.nome}>
        <h3 className="text-base font-semibold tracking-[-0.012em]">{p.nome}</h3>
        <p className="mt-0.5 text-sm text-muted-foreground">{p.dica}</p>
        <ol className="mt-3 divide-y divide-border border-y border-border">
          {CRITERIOS.map((c) => {
            const k = chaveResposta(p.chave, c.chave), cliente = notasCliente?.[k];
            return (
              <li key={k} className="py-5">
                <fieldset disabled={desabilitado} className="grid gap-3 md:grid-cols-[minmax(0,1fr)_19rem] md:items-center md:gap-6">
                  <legend className="sr-only">{p.nome}, {c.nome}</legend>
                  <p className="text-[0.9375rem] leading-relaxed"><span className="mb-0.5 block text-[0.8125rem] font-medium leading-snug text-muted-foreground">{c.nome}</span>{AFIRMACOES[p.chave][c.chave]}</p>
                  <div>
                    <Notas nome={k} valor={notas[k]} descricao={`Nota para ${c.nome} em ${p.nome}`} onChange={(n) => onChange(k, n)} />
                    <p className="mt-1.5 min-h-4 text-xs text-muted-foreground">
                      {ESCALA.find((e) => e.nota === notas[k])?.rotulo ?? (desabilitado ? "Sem nota" : "Marque de 1 a 5")}{typeof cliente === "number" && `. O cliente disse ${cliente ? cliente : "que não sabia"}`}
                    </p>
                  </div>
                </fieldset>
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{ESCALA.map((e) => `${e.nota}: ${e.rotulo.toLowerCase()}`).join(". ")}.</p>
        {proximo && !desabilitado && (
          <Button variant={completo ? "default" : "outline"} className="mt-4 h-12 w-full sm:w-auto sm:px-6" onClick={() => ir(proximo.chave)}>Ir para {proximo.nome}<ArrowRight aria-hidden /></Button>
        )}
      </div>
      {resultado && <ResultadoMatrizCard r={resultado} />}
    </div>
  );
}

// Uma fileira de notas de 1 a 5, com área de toque de 48 pixels
function Notas({ nome, valor, descricao, onChange }: { nome: string; valor: number | undefined; descricao: string; onChange: (n: number) => void }) {
  return (
    <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label={descricao}>
      {ESCALA.map((e) => (
        <label key={e.nota} title={e.rotulo}
          className={cn("pressionavel flex min-h-12 cursor-pointer items-center justify-center rounded-[12px] border text-base font-semibold tabular-nums transition-colors focus-within:ring-2 focus-within:ring-ring has-[:disabled]:cursor-default",
            valor === e.nota ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground has-[:disabled]:opacity-50 [@media(hover:hover)]:hover:border-foreground/40 [@media(hover:hover)]:hover:text-foreground")}>
          <input type="radio" name={nome} value={e.nota} checked={valor === e.nota} onChange={() => onChange(e.nota)} className="sr-only" />
          {e.nota}<span className="sr-only">, {e.rotulo}</span>
        </label>
      ))}
    </div>
  );
}

export function ResultadoMatrizCard({ r }: { r: ResultadoMatriz }) {
  const nivel = NIVEIS[r.nivel];
  return (
    <section className="rounded-[14px] border border-white/10 bg-muted/40 p-4" aria-label="Resultado da Matriz 5x5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Resultado da Matriz</p>
          <p className="text-lg font-semibold">Nível {nivel?.nome ?? r.nivel}</p>
        </div>
        <p className="font-display text-3xl font-bold tabular-nums">{r.percentual}%</p>
      </div>
      {nivel && <p className="mt-2 max-w-[68ch] text-sm text-muted-foreground">{nivel.texto}</p>}
      <div className="mt-4 grid gap-5 md:grid-cols-2">
        <Barras titulo="Por pilar" itens={r.pilares.map((p) => ({ chave: p.chave, nome: nomePilar(p.chave), percentual: p.percentual, media: p.media }))} destaque={r.pilar_mais_fragil} />
        <Barras titulo="Por critério" itens={r.criterios.map((c) => ({ chave: c.chave, nome: nomeCriterio(c.chave), percentual: c.percentual, media: c.media }))} />
      </div>
    </section>
  );
}

function Barras({ titulo, itens, destaque }: { titulo: string; itens: { chave: string; nome: string; percentual: number; media: number }[]; destaque?: string }) {
  return (
    <div>
      <h4 className="mb-2 text-xs font-medium text-muted-foreground">{titulo}</h4>
      <ul className="space-y-2.5">
        {itens.map((i) => {
          const fragil = i.chave === destaque;
          return (
            <li key={i.chave}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className={cn("min-w-0", fragil && "font-semibold")}>
                  {i.nome}{fragil && <span className="ml-2 text-xs font-normal text-menta-400">mais frágil</span>}
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">{i.media.toLocaleString("pt-BR")} · {i.percentual}%</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-foreground/10">
                <div className={cn("h-1.5 rounded-full", fragil ? "bg-menta-500" : "bg-neutro-300")} style={{ width: `${Math.max(i.percentual, 2)}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
