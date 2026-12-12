import { useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  AFIRMACOES, CRITERIOS, ESCALA, NIVEIS, PILARES, TOTAL_PERGUNTAS, chaveResposta, nomeCriterio, nomePilar, type ResultadoMatriz,
} from "@/lib/diagnostico";
import { cn } from "@/lib/utils";

// Matriz 5x5 na reunião de diagnóstico (11/12/2026): o decisor dá a nota de 1 a 5 para cada afirmação e o consultor marca.
// O resultado é calculado no banco quando as 25 notas estão preenchidas (gatilho de diagnosticos_lead).
export function MatrizEditor({ notas, onChange, resultado, desabilitado }: {
  notas: Record<string, number>;
  onChange: (chave: string, nota: number) => void;
  resultado: ResultadoMatriz | null;
  desabilitado?: boolean;
}) {
  const feitas = Object.keys(notas).filter((k) => notas[k] >= 1 && notas[k] <= 5).length;
  const [aberto, setAberto] = useState<string | null>(() => PILARES.find((p) => CRITERIOS.some((c) => !notas[chaveResposta(p.chave, c.chave)]))?.chave ?? null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="text-muted-foreground">Leia cada frase para o decisor e marque a nota que ele der.</p>
        <p className="tabular-nums font-medium">{feitas} de {TOTAL_PERGUNTAS} notas</p>
      </div>

      <ul className="space-y-2">
        {PILARES.map((p) => {
          const n = CRITERIOS.filter((c) => notas[chaveResposta(p.chave, c.chave)]).length;
          const estaAberto = aberto === p.chave;
          return (
            <li key={p.chave} className="rounded-[12px] border border-white/10">
              <button type="button" aria-expanded={estaAberto} onClick={() => setAberto(estaAberto ? null : p.chave)}
                className="pressionavel flex min-h-11 w-full items-center gap-3 rounded-[12px] px-3 py-2 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{p.nome}</span>
                  <span className="block text-xs text-muted-foreground">{p.dica}</span>
                </span>
                <span className={cn("shrink-0 text-xs tabular-nums", n === 5 ? "text-menta-400" : "text-muted-foreground")}>{n} de 5</span>
                <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none", estaAberto && "rotate-180")} aria-hidden />
              </button>
              {estaAberto && (
                <ol className="space-y-3 border-t border-white/10 p-3">
                  {CRITERIOS.map((c) => {
                    const k = chaveResposta(p.chave, c.chave);
                    return (
                      <li key={k}>
                        <fieldset className="grid gap-2 md:grid-cols-[minmax(0,1fr)_16rem] md:items-center md:gap-4" disabled={desabilitado}>
                          <legend className="sr-only">{p.nome}, {c.nome}</legend>
                          <p className="text-sm leading-snug">
                            <span className="mb-0.5 block text-xs font-medium text-muted-foreground">{c.nome}</span>
                            {AFIRMACOES[p.chave][c.chave]}
                          </p>
                          <div className="grid grid-cols-5 gap-1" role="radiogroup" aria-label={`Nota para ${c.nome} em ${p.nome}`}>
                            {ESCALA.map((e) => {
                              const marcado = notas[k] === e.nota;
                              return (
                                <label key={e.nota} title={e.rotulo}
                                  className={cn("pressionavel flex min-h-10 cursor-pointer items-center justify-center rounded-[10px] border text-sm font-semibold tabular-nums transition-colors focus-within:ring-2 focus-within:ring-ring",
                                    marcado ? "border-menta-500 bg-menta-500/15 text-foreground" : "border-white/15 text-muted-foreground hover:border-white/40 hover:text-foreground")}>
                                  <input type="radio" name={k} value={e.nota} checked={marcado} onChange={() => onChange(k, e.nota)} className="sr-only" />
                                  {e.nota}<span className="sr-only">, {e.rotulo}</span>
                                </label>
                              );
                            })}
                          </div>
                        </fieldset>
                      </li>
                    );
                  })}
                </ol>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground">
        Escala: {ESCALA.map((e) => `${e.nota} ${e.rotulo.toLowerCase()}`).join(", ")}.
      </p>

      {resultado ? <ResultadoMatrizCard r={resultado} />
        : feitas > 0 && <p className="rounded-[10px] bg-muted/60 p-3 text-sm text-muted-foreground">O resultado aparece quando as 25 notas estiverem marcadas. Faltam {TOTAL_PERGUNTAS - feitas}.</p>}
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
              <div className="mt-1 h-1.5 rounded-full bg-white/10">
                <div className={cn("h-1.5 rounded-full", fragil ? "bg-menta-500" : "bg-neutro-300")} style={{ width: `${Math.max(i.percentual, 2)}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
