import { useEffect, useRef, useState } from "react";
import { Clock, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { mensagemErro } from "@/lib/erros";
import { dataHora } from "@/lib/formato";
import { Button } from "@/components/ui/button";
import { Escolha } from "@/components/kit/Escolha";
import { cn } from "@/lib/utils";
import { FIGURAS, FiguraDaPergunta } from "./FigurasProva";
import { HORAS_NOVA_TENTATIVA, liberaNovaTentativaEm, type Pergunta, type Tentativa, type Trilha } from "@/components/capacitacao-parceiro/dados";

type Resultado = { nota: number; aprovado: boolean; acertos: number; total: number; nota_minima: number };
type Respostas = Record<string, number>;

function lerRespostas(chave: string, perguntas: Pergunta[]): Respostas {
  try {
    const v = JSON.parse(localStorage.getItem(chave) ?? "{}") as Respostas;
    return Object.fromEntries(perguntas.filter((p) => Number.isInteger(v[p.id]) && v[p.id] < p.opcoes.length).map((p) => [p.id, v[p.id]]));
  } catch { return {}; }
}

// A prova do curso, uma pergunta por vez, com um esquema que ajuda a entender o que se pergunta (28/12/2026). As respostas ficam guardadas neste aparelho até o envio: dá para parar e voltar depois.
// Quem corrige é o banco (corrigir_teste); aqui não há gabarito.
export function Prova({ trilha, perguntas, tentativa, aoAprovar, aoTentar, aoRever }: {
  trilha: Trilha; perguntas: Pergunta[]; tentativa: Tentativa | null; aoAprovar: () => void; aoTentar: () => void; aoRever: () => void;
}) {
  const { perfil } = useAuth();
  const chave = `wp-prova-${perfil?.id}-${trilha.id}-${trilha.versao}`;
  const [respostas, setRespostas] = useState<Respostas>(() => lerRespostas(chave, perguntas));
  const [n, setN] = useState(() => { const i = perguntas.findIndex((p) => respostas[p.id] === undefined); return i < 0 ? perguntas.length - 1 : i; });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const mudou = useRef(false);
  // A pergunta nova volta para o alto da tela: no celular, quem toca em Próxima está no fim da anterior
  useEffect(() => {
    if (!mudou.current) return;
    titulo.current?.closest("section")?.scrollIntoView({ block: "start" });
    titulo.current?.focus({ preventScroll: true });
  }, [n, resultado]);

  function guardar(r: Respostas) {
    setRespostas(r);
    try { if (Object.keys(r).length) localStorage.setItem(chave, JSON.stringify(r)); else localStorage.removeItem(chave); } catch { /* sem armazenamento: segue só na tela */ }
  }
  const ir = (i: number) => { mudou.current = true; setErro(null); setN(i); };

  async function enviar() {
    setEnviando(true);
    setErro(null);
    const { data, error } = await supabase.rpc("corrigir_teste", { p_trilha: trilha.id, p_respostas: respostas });
    setEnviando(false);
    if (error) return setErro(mensagemErro(error));
    const r = data as unknown as Resultado;
    mudou.current = true;
    guardar({});
    setN(0);
    if (r.aprovado) return aoAprovar();
    setResultado(r);
    aoTentar();
  }

  const libera = liberaNovaTentativaEm(tentativa);
  if (resultado || libera) {
    const nota = Number(resultado?.nota ?? tentativa?.nota ?? 0).toLocaleString("pt-BR", { maximumFractionDigits: 0 });
    const quando = libera ?? new Date(Date.now() + HORAS_NOVA_TENTATIVA * 3_600_000);
    return (
      <Quadro>
        <p className="font-display text-5xl font-bold leading-none tracking-[-0.03em] tabular-nums">{nota}%</p>
        <h2 id="t-prova" ref={titulo} tabIndex={-1} className="mt-4 text-2xl font-semibold tracking-[-0.02em] outline-none">Ainda não foi desta vez</h2>
        <p className="mt-2 max-w-[52ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
          {resultado ? `Você acertou ${resultado.acertos} de ${resultado.total}. ` : ""}Para passar são {trilha.nota_minima}%. As aulas têm tudo o que cai na prova: veja e tente de novo.
        </p>
        <p className="mt-4 flex items-center gap-2 text-[0.9375rem]"><Clock className="size-4 text-muted-foreground" aria-hidden /> A prova abre de novo em {dataHora(quando)}</p>
        <Button size="lg" className="mt-6 h-12 w-full text-base sm:w-auto sm:px-8" onClick={aoRever}>Ver as aulas</Button>
      </Quadro>
    );
  }

  const p = perguntas[n];
  if (!p) return <Quadro><p className="text-[0.9375rem] text-muted-foreground">A prova deste curso ainda está em preparação.</p></Quadro>;
  const ultima = n === perguntas.length - 1;
  const respondida = respostas[p.id] !== undefined;
  const temFigura = !!p.figura && p.figura in FIGURAS;
  return (
    <Quadro>
      <div className="h-1.5 overflow-hidden rounded-full bg-foreground/15" aria-hidden>
        <div className="h-full origin-left rounded-full bg-menta-500 transition-transform duration-300 ease-out motion-reduce:transition-none" style={{ transform: `scaleX(${(n + 1) / perguntas.length})` }} />
      </div>
      <div className={cn(temFigura && "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-x-9")}>
      <div className="min-w-0">
        <p className="mt-5 text-sm font-medium text-muted-foreground">Pergunta {n + 1} de {perguntas.length}</p>
        <h2 id="t-prova" ref={titulo} tabIndex={-1} className="mt-1.5 text-pretty text-xl font-semibold leading-snug tracking-[-0.015em] outline-none sm:text-[1.625rem] sm:leading-[1.2] sm:tracking-[-0.02em]">{p.enunciado}</h2>
        {temFigura && <FiguraDaPergunta key={p.id} chave={p.figura} escolhida={respondida ? p.opcoes[respostas[p.id]] : null} className="mt-5" />}
      </div>
      <div className="min-w-0">
      <div className="mt-5">
        <Escolha key={p.id} rotulo={p.enunciado} valor={respondida ? String(respostas[p.id]) : ""} aoMudar={(v) => guardar({ ...respostas, [p.id]: Number(v) })}
          opcoes={p.opcoes.map((o, i) => ({ valor: String(i), titulo: o }))} />
      </div>
      {erro && <p role="alert" className="mt-4 text-sm text-destructive">{erro}</p>}
      <div className="mt-6 flex gap-2">
        {n > 0 && <Button size="lg" variant="ghost" className="h-12" disabled={enviando} onClick={() => ir(n - 1)}>Voltar</Button>}
        <Button size="lg" className="h-12 flex-1 text-base" disabled={!respondida || enviando} onClick={() => ultima ? enviar() : ir(n + 1)}>
          {enviando && <Loader2 className="animate-spin" aria-hidden />} {ultima ? "Enviar respostas" : "Próxima"}
        </Button>
      </div>
      {n === 0 && !respondida && (
        <p className="mt-4 text-sm text-muted-foreground">
          Para passar são {trilha.nota_minima}% de acertos. As respostas ficam guardadas neste aparelho.{" "}
          <button type="button" onClick={aoRever} className="font-medium text-foreground underline underline-offset-4">Ver as aulas antes</button>
        </p>
      )}
      </div>
      </div>
    </Quadro>
  );
}

function Quadro({ children }: { children: React.ReactNode }) {
  return <section id="prova" aria-label="Prova final" className="scroll-mt-20 rounded-[22px] border border-border bg-card p-5 sm:p-8">{children}</section>;
}
