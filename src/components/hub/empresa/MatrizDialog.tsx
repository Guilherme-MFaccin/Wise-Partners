import { useEffect, useRef, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AFIRMACOES, CRITERIOS, ESCALA, NIVEIS, PILARES, TOTAL_PERGUNTAS, chaveResposta, nomePilar, type ResultadoMatriz } from "@/lib/diagnostico";
import { cn } from "@/lib/utils";
import { useReavaliar } from "./dados";

// Refazer a autoavaliação (Matriz 5x5), 11/12/2026: 25 afirmações em 5 passos, um por pilar, escala de 1 a 5.
// O resultado é calculado no banco (reavaliar_empresa) e entra no histórico da empresa.

export function MatrizDialog({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const reavaliar = useReavaliar();
  const [passo, setPasso] = useState(0);
  const [resp, setResp] = useState<Record<string, number>>({});
  const [resultado, setResultado] = useState<ResultadoMatriz | null>(null);
  const topo = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (aberto) { setPasso(0); setResp({}); setResultado(null); }
  }, [aberto]);
  useEffect(() => { topo.current?.scrollIntoView({ block: "start" }); }, [passo]);

  const pilar = PILARES[passo];
  const respondidasNoPasso = CRITERIOS.filter((c) => resp[chaveResposta(pilar.chave, c.chave)]).length;
  const total = Object.keys(resp).length;
  const ultimo = passo === PILARES.length - 1;

  function avancar() {
    if (respondidasNoPasso < CRITERIOS.length) return;
    if (!ultimo) { setPasso((p) => p + 1); return; }
    reavaliar.mutate(resp, { onSuccess: (r) => setResultado(r) });
  }

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && !reavaliar.isPending && aoFechar()}>
      <DialogContent className="flex max-h-[calc(100dvh-1.5rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        {resultado ? (
          <div className="space-y-4 p-6" aria-live="polite">
            <DialogHeader className="text-left">
              <DialogTitle>Autoavaliação registrada</DialogTitle>
              <DialogDescription>O resultado entrou no histórico da empresa, ao lado das avaliações anteriores.</DialogDescription>
            </DialogHeader>
            <p className="flex items-baseline gap-3">
              <span className="font-display text-5xl font-bold leading-none tabular-nums">{resultado.percentual}%</span>
              <span className="text-lg font-semibold">{NIVEIS[resultado.nivel]?.nome ?? resultado.nivel}</span>
            </p>
            {NIVEIS[resultado.nivel] && <p className="max-w-[60ch] text-sm leading-relaxed text-muted-foreground">{NIVEIS[resultado.nivel].texto}</p>}
            <p className="text-sm">Pilar mais frágil agora: <span className="font-semibold">{nomePilar(resultado.pilar_mais_fragil)}</span></p>
            <div className="flex justify-end"><Button onClick={aoFechar}>Ver a evolução</Button></div>
          </div>
        ) : (
          <>
            <DialogHeader className="space-y-2 border-b border-white/10 p-5 pr-12 text-left">
              <p className="text-xs font-medium tabular-nums text-muted-foreground">Passo {passo + 1} de {PILARES.length}. {total} de {TOTAL_PERGUNTAS} respondidas</p>
              <DialogTitle className="text-xl">{pilar.nome}</DialogTitle>
              <DialogDescription>{pilar.dica} Responda pensando em como a empresa funciona hoje, não em como gostaria.</DialogDescription>
              <div className="flex gap-1 pt-1" aria-hidden>
                {PILARES.map((p, i) => <span key={p.chave} className={cn("h-1 flex-1 rounded-full", i < passo ? "bg-primary" : i === passo ? "bg-primary/50" : "bg-white/[0.1]")} />)}
              </div>
            </DialogHeader>

            <div className="flex-1 overflow-y-auto p-5">
              <div ref={topo} />
              <ol className="space-y-6">
                {CRITERIOS.map((c, i) => {
                  const k = chaveResposta(pilar.chave, c.chave);
                  return (
                    <li key={k}>
                      <fieldset>
                        <legend className="text-[0.9375rem] font-medium leading-snug">
                          <span className="mr-1 tabular-nums text-muted-foreground">{passo * CRITERIOS.length + i + 1}.</span>{AFIRMACOES[pilar.chave][c.chave]}
                        </legend>
                        <div role="radiogroup" aria-label={`Nota para: ${AFIRMACOES[pilar.chave][c.chave]}`} className="mt-2.5 grid grid-cols-5 gap-1.5">
                          {ESCALA.map((e) => {
                            const marcado = resp[k] === e.nota;
                            return (
                              <button key={e.nota} type="button" role="radio" aria-checked={marcado} title={e.rotulo}
                                onClick={() => setResp((r) => ({ ...r, [k]: e.nota }))}
                                className={cn("pressionavel flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-[10px] border px-1 py-1.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                  marcado ? "border-primary bg-primary text-primary-foreground" : "border-white/15 hover:border-white/30 hover:bg-white/[0.04]")}>
                                <span className="text-base font-bold tabular-nums leading-none">{e.nota}</span>
                                <span className={cn("hidden text-[11px] leading-tight sm:block", !marcado && "text-muted-foreground")}>{e.rotulo}</span>
                              </button>
                            );
                          })}
                        </div>
                      </fieldset>
                    </li>
                  );
                })}
              </ol>
              <p className="mt-5 text-xs text-muted-foreground sm:hidden">1 não acontece, 2 raramente, 3 às vezes, 4 quase sempre, 5 sempre, e medimos.</p>
            </div>

            <div className="flex items-center gap-2 border-t border-white/10 p-4">
              {passo > 0 && <Button type="button" variant="outline" onClick={() => setPasso((p) => p - 1)} disabled={reavaliar.isPending}>Voltar</Button>}
              <span className="ml-auto text-xs tabular-nums text-muted-foreground">{respondidasNoPasso} de {CRITERIOS.length} neste passo</span>
              <Button type="button" onClick={avancar} disabled={respondidasNoPasso < CRITERIOS.length || reavaliar.isPending}>
                {reavaliar.isPending ? <Loader2 className="animate-spin" /> : ultimo ? <Check /> : null}
                {ultimo ? "Enviar avaliação" : "Próximo"}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
