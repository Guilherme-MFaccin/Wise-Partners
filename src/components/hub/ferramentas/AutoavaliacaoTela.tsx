import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Clock, History, ListChecks, RotateCcw } from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { mensagemErro } from "@/lib/erros";
import { useRotasHub } from "@/lib/hub/rotas";
import { cn } from "@/lib/utils";
import {
  ConfigAutoavaliacao, ResultadoAutoavaliacao, semPermissao, textoNota, useAutoavaliacao, useRespostas, useResponder,
  type Autoavaliacao, type Config, type ResultadoAvaliacao,
} from "./dados";
import { GraficoPilares } from "./GraficoPilares";
import { AvisoParcial, Cartao, dataCurta, SemPermissao, VoltarFerramentas } from "./Partes";

// Autoavaliação rápida: a configuração (perguntas, pilares e níveis) vem de diagnosticos_rapidos e a pontuação é do banco
// (responder_diagnostico_rapido). Uma pergunta por vez, com progresso, voltar e avançar; depois, nota, nível, resumo e pilares.
const PERGUNTA = "Em que ponto a sua empresa está e por onde começar?";

export function AutoavaliacaoTela({ slug }: { slug: string }) {
  const consulta = useAutoavaliacao(slug);
  const rotas = useRotasHub();
  const lida = useMemo(() => (consulta.data ? ConfigAutoavaliacao.safeParse(consulta.data.config) : null), [consulta.data]);

  if (consulta.isLoading) {
    return (
      <Moldura titulo="Autoavaliação">
        <div className="space-y-3" aria-hidden><Skeleton className="h-40 w-full rounded-[14px]" /><Skeleton className="h-24 w-full rounded-[14px]" /></div>
      </Moldura>
    );
  }
  if (consulta.error) {
    return (
      <Moldura titulo="Autoavaliação">
        {semPermissao(consulta.error)
          ? <SemPermissao texto="O seu acesso não permite abrir as autoavaliações. Fale com quem administra a conta da empresa." />
          : <ErroCarga erro={consulta.error} aoTentar={() => consulta.refetch()} />}
      </Moldura>
    );
  }
  if (!consulta.data) {
    return (
      <Moldura titulo="Autoavaliação">
        <Vazio titulo="Esta autoavaliação não está disponível">
          Ela pode ter sido retirada pela Wise. <Link to={rotas.ferramentas} className="font-medium text-menta-400 hover:underline">Ver as ferramentas</Link>
        </Vazio>
      </Moldura>
    );
  }
  if (!lida?.success) {
    return (
      <Moldura titulo={consulta.data.titulo}>
        <Vazio titulo="Esta autoavaliação ainda não tem perguntas prontas">
          A configuração está incompleta. Avise o time da Wise para revisar.
        </Vazio>
      </Moldura>
    );
  }
  return <Fluxo av={consulta.data} config={lida.data} />;
}

function Moldura({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-4xl">
      <VoltarFerramentas />
      <Cabecalho titulo={titulo} descricao={PERGUNTA} />
      {children}
    </div>
  );
}

type Visto = { resultado: ResultadoAvaliacao; data: string | null; anterior: { resultado: ResultadoAvaliacao; data: string } | null; id: string | null };

function Fluxo({ av, config }: { av: Autoavaliacao; config: Config }) {
  const historico = useRespostas(av.id);
  const responder = useResponder();
  const [fase, setFase] = useState<"inicio" | "perguntas" | "resultado">("inicio");
  const [indice, setIndice] = useState(0);
  const [escolhas, setEscolhas] = useState<Record<string, number>>({});
  const [visto, setVisto] = useState<Visto | null>(null);
  const [todos, setTodos] = useState(false);

  // Respostas anteriores já validadas; as que vierem fora do formato ficam de fora (estado parcial)
  const anteriores = useMemo(() => {
    const lista = historico.data ?? [];
    const boas = lista.flatMap((r) => {
      const p = ResultadoAutoavaliacao.safeParse(r.resultado);
      return p.success ? [{ id: r.id, data: r.created_at, resultado: p.data }] : [];
    });
    return { boas, ruins: lista.length - boas.length };
  }, [historico.data]);

  const perguntas = config.questions;
  const nomePilar = (id?: string | null) => config.pillars.find((p) => p.id === id)?.label ?? null;

  function comecar() {
    setEscolhas({});
    setIndice(0);
    setVisto(null);
    responder.reset();
    setFase("perguntas");
  }

  function concluir() {
    const respostas = Object.fromEntries(perguntas.map((q) => [q.id, q.options[escolhas[q.id]]?.score ?? 0]));
    const ultima = anteriores.boas[0];
    responder.mutate({ slug: av.slug, respostas }, {
      onSuccess: (r) => {
        setVisto({ resultado: r, data: null, id: null, anterior: ultima ? { resultado: ultima.resultado, data: ultima.data } : null });
        setFase("resultado");
      },
    });
  }

  function ver(i: number) {
    const r = anteriores.boas[i];
    const ant = anteriores.boas[i + 1];
    setVisto({ resultado: r.resultado, data: r.data, id: r.id, anterior: ant ? { resultado: ant.resultado, data: ant.data } : null });
    setFase("resultado");
    const reduzir = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduzir ? "auto" : "smooth" });
  }

  const ultima = anteriores.boas[0];

  return (
    <Moldura titulo={av.titulo}>
      {fase === "perguntas" ? (
        <Perguntas
          config={config}
          indice={indice}
          escolhas={escolhas}
          nomePilar={nomePilar}
          enviando={responder.isPending}
          erro={responder.error}
          aoEscolher={(qid, i) => setEscolhas((e) => ({ ...e, [qid]: i }))}
          aoIr={setIndice}
          aoConcluir={concluir}
          aoSair={() => setFase("inicio")}
        />
      ) : fase === "resultado" && visto ? (
        <>
          <ResultadoCartao av={av} config={config} visto={visto} />
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={comecar}><RotateCcw aria-hidden /> Responder de novo</Button>
            <Button variant="outline" onClick={() => setFase("inicio")}>Fechar resultado</Button>
          </div>
        </>
      ) : (
        <Cartao aria-labelledby="av-intro">
          <h2 id="av-intro" className="text-[1.25rem] font-semibold tracking-[-0.017em]">
            {ultima ? `Última resposta em ${dataCurta(ultima.data)}: ${textoNota(ultima.resultado, av.modo)}` : "Antes de começar"}
          </h2>
          {av.objetivo && <p className="mt-2 max-w-[68ch] text-sm leading-relaxed text-muted-foreground">{av.objetivo}</p>}
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            <li className="flex items-center gap-1.5"><ListChecks className="h-4 w-4" aria-hidden /> {perguntas.length} {perguntas.length === 1 ? "pergunta" : "perguntas"}</li>
            {av.minutos ? <li className="flex items-center gap-1.5"><Clock className="h-4 w-4" aria-hidden /> Cerca de {av.minutos} min</li> : null}
            {config.pillars.length > 0 && <li>Pilares: {config.pillars.map((p) => p.label).join(", ")}</li>}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={comecar}>{ultima ? "Responder de novo" : "Começar"} <ArrowRight aria-hidden /></Button>
            {ultima && <Button variant="outline" onClick={() => ver(0)}>Ver o último resultado</Button>}
          </div>
        </Cartao>
      )}

      {fase !== "perguntas" && (
        <Cartao aria-labelledby="av-historico" className="mt-6">
          <h2 id="av-historico" className="flex items-center gap-2 text-[1.0625rem] font-semibold tracking-[-0.01em]">
            <History className="h-4 w-4 text-muted-foreground" aria-hidden /> Respostas anteriores
          </h2>
          {historico.isLoading ? (
            <div className="mt-4 space-y-3" aria-hidden>{[0, 1].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : historico.error ? (
            <div className="mt-4">
              {semPermissao(historico.error)
                ? <SemPermissao texto="O seu acesso não permite ver as respostas anteriores." />
                : <ErroCarga erro={historico.error} aoTentar={() => historico.refetch()} />}
            </div>
          ) : !anteriores.boas.length && !anteriores.ruins ? (
            <p className="mt-2 text-sm text-muted-foreground">Nenhuma resposta ainda. Ao terminar, o resultado fica guardado aqui para comparar depois.</p>
          ) : (
            <>
              {anteriores.ruins > 0 && (
                <div className="mt-3"><AvisoParcial>{anteriores.ruins === 1 ? "Uma resposta antiga não pôde ser lida" : `${anteriores.ruins} respostas antigas não puderam ser lidas`} e ficou fora da lista.</AvisoParcial></div>
              )}
              <ul className="mt-2 divide-y divide-white/10">
                {anteriores.boas.slice(0, todos ? undefined : 5).map((r, i) => {
                  const atual = fase === "resultado" && visto?.id === r.id;
                  return (
                    <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
                      <span className="w-24 shrink-0 text-sm text-muted-foreground">{dataCurta(r.data)}</span>
                      <span className="text-base font-semibold tabular-nums">{textoNota(r.resultado, av.modo)}</span>
                      {r.resultado.nivel && <Pilula tom={tomNivel(config, r.resultado.nivel)}>{r.resultado.nivel}</Pilula>}
                      <Button size="sm" variant={atual ? "secondary" : "ghost"} className="ml-auto" disabled={atual} onClick={() => ver(i)}>
                        {atual ? "Aberto" : "Ver"}
                      </Button>
                    </li>
                  );
                })}
              </ul>
              {anteriores.boas.length > 5 && (
                <Button variant="ghost" size="sm" className="mt-2" onClick={() => setTodos((v) => !v)} aria-expanded={todos}>
                  {todos ? "Mostrar só as recentes" : `Ver todas as ${anteriores.boas.length}`}
                </Button>
              )}
            </>
          )}
        </Cartao>
      )}
    </Moldura>
  );
}

// Tom do nível pela posição na escala: o mais baixo em alerta, o mais alto em menta, os do meio em azul
function tomNivel(config: Config, nivel: string): "alerta" | "menta" | "info" | "neutro" {
  const ordem = [...config.levels].sort((a, b) => a.min - b.min);
  const i = ordem.findIndex((l) => l.label === nivel);
  if (i < 0 || ordem.length < 2) return "neutro";
  if (i === 0) return "alerta";
  if (i === ordem.length - 1) return "menta";
  return "info";
}

function Perguntas({ config, indice, escolhas, nomePilar, enviando, erro, aoEscolher, aoIr, aoConcluir, aoSair }: {
  config: Config; indice: number; escolhas: Record<string, number>; nomePilar: (id?: string | null) => string | null;
  enviando: boolean; erro: unknown; aoEscolher: (qid: string, i: number) => void; aoIr: (i: number) => void; aoConcluir: () => void; aoSair: () => void;
}) {
  const total = config.questions.length;
  const q = config.questions[indice];
  const ultima = indice === total - 1;
  const respondida = escolhas[q.id] !== undefined;
  const respondidas = config.questions.filter((x) => escolhas[x.id] !== undefined).length;
  const titulo = useRef<HTMLLegendElement>(null);
  const porToque = useRef(false);
  const avancar = useRef<number>();
  const pilar = nomePilar(q.pillar ?? q.step);

  // A cada pergunta nova o foco vai para o enunciado (leitor de tela e teclado)
  useEffect(() => {
    titulo.current?.focus({ preventScroll: true });
    return () => window.clearTimeout(avancar.current);
  }, [indice]);

  function escolher(i: number) {
    aoEscolher(q.id, i);
    // Toque ou clique numa opção avança sozinho; pelas setas do teclado, não (a pessoa ainda está percorrendo as opções)
    if (porToque.current && !ultima) {
      window.clearTimeout(avancar.current);
      avancar.current = window.setTimeout(() => aoIr(indice + 1), 260);
    }
    porToque.current = false;
  }

  return (
    <Cartao aria-labelledby="av-pergunta" className="mx-auto max-w-2xl">
      <div className="flex items-center justify-between gap-3 text-xs font-medium text-muted-foreground">
        <span className="tabular-nums">Pergunta {indice + 1} de {total}</span>
        {pilar && <span>{pilar}</span>}
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Progresso"
        aria-valuemin={0} aria-valuemax={total} aria-valuenow={respondidas} aria-valuetext={`${respondidas} de ${total} respondidas`}>
        <div className="h-full rounded-full bg-primary transition-[width] duration-300 ease-saida motion-reduce:transition-none"
          style={{ width: `${(respondidas / total) * 100}%` }} />
      </div>

      <fieldset key={q.id} className="mt-6 animate-in fade-in-0 slide-in-from-right-2 duration-200">
        <legend id="av-pergunta" ref={titulo} tabIndex={-1}
          className="text-[1.25rem] font-semibold leading-snug tracking-[-0.017em] focus-visible:outline-none sm:text-[1.375rem]">
          {q.text}
        </legend>
        <div className="mt-5 grid gap-2">
          {q.options.map((o, i) => {
            const marcada = escolhas[q.id] === i;
            return (
              <label key={i} onPointerDown={() => { porToque.current = true; }}
                className={cn(
                  "pressionavel flex min-h-12 cursor-pointer items-center gap-3 rounded-[12px] border border-white/10 bg-background px-4 py-3 text-[0.9375rem] transition-colors hover:border-white/25",
                  "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                  marcada && "border-menta-500 bg-menta-500/10 hover:border-menta-500",
                )}>
                <input type="radio" name={q.id} className="sr-only" checked={marcada} onChange={() => escolher(i)} />
                <span aria-hidden className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 border-white/25 transition-colors",
                  marcada && "border-menta-500 bg-menta-500")}>
                  {marcada && <span className="h-2 w-2 rounded-full bg-primary-foreground" />}
                </span>
                <span className="min-w-0">{o.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {erro ? (
        <p role="alert" className="mt-4 text-sm text-red-300">{semPermissao(erro) ? "O seu acesso não permite enviar esta autoavaliação." : mensagemErro(erro)}</p>
      ) : null}

      <div className="mt-6 flex items-center justify-between gap-2">
        <Button variant="ghost" onClick={() => (indice === 0 ? aoSair() : aoIr(indice - 1))}>
          <ArrowLeft aria-hidden /> {indice === 0 ? "Sair" : "Voltar"}
        </Button>
        {ultima ? (
          <Button onClick={aoConcluir} disabled={respondidas < total || enviando}>
            {enviando ? "Calculando..." : "Ver resultado"}
          </Button>
        ) : (
          <Button onClick={() => aoIr(indice + 1)} disabled={!respondida}>Avançar <ArrowRight aria-hidden /></Button>
        )}
      </div>
      {ultima && respondidas < total && (
        <p className="mt-3 text-right text-xs text-muted-foreground">Falta responder {total - respondidas} {total - respondidas === 1 ? "pergunta" : "perguntas"}. Use Voltar para completar.</p>
      )}
    </Cartao>
  );
}

function ResultadoCartao({ av, config, visto }: { av: Autoavaliacao; config: Config; visto: Visto }) {
  const r = visto.resultado;
  const n = Math.round(r.nota);
  // Pilares na ordem da configuração
  const ordem = config.pillars.map((p) => p.id);
  const pilares = r.pilares.map((p) => ({ id: p.id ?? "", rotulo: p.rotulo ?? p.id ?? "", nota: p.nota ?? 0 })).sort((a, b) => {
    const ia = ordem.indexOf(a.id), ib = ordem.indexOf(b.id);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  const niveis = [...config.levels].sort((a, b) => a.min - b.min);
  const ant = visto.anterior;
  const delta = ant ? n - Math.round(ant.resultado.nota) : null;

  return (
    <Cartao aria-labelledby="av-resultado" className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-8">
      <div className="min-w-0">
        <h2 id="av-resultado" className="text-sm font-medium text-muted-foreground">
          {visto.data ? `Resultado de ${dataCurta(visto.data)}` : "Seu resultado"}
        </h2>
        <p className="mt-2 flex items-baseline gap-2">
          <span className="font-display text-[3rem] font-bold leading-none tracking-[-0.02em] tabular-nums">
            {av.modo === "percentual" ? `${n}%` : n}
          </span>
          {av.modo !== "percentual" && <span className="text-base text-muted-foreground tabular-nums">de {Math.round(r.maximo)}</span>}
        </p>
        {ant && delta !== null && (
          <p className="mt-2 text-xs text-muted-foreground tabular-nums">
            {delta === 0 ? "Igual" : delta > 0 ? `${delta} ${av.modo === "percentual" ? "p.p." : delta === 1 ? "ponto" : "pontos"} acima` : `${Math.abs(delta)} ${av.modo === "percentual" ? "p.p." : Math.abs(delta) === 1 ? "ponto" : "pontos"} abaixo`}
            {" "}da resposta de {dataCurta(ant.data)} ({textoNota(ant.resultado, av.modo)})
          </p>
        )}
        {r.nivel && (
          <div className="mt-4">
            <Pilula tom={tomNivel(config, r.nivel)} className="text-sm">{r.nivel}</Pilula>
          </div>
        )}
        {r.resumo && <p className="mt-3 max-w-[60ch] text-[0.9375rem] leading-relaxed">{r.resumo}</p>}
        {niveis.length > 1 && (
          <ol className="mt-5 flex gap-1" aria-label="Escala de níveis">
            {niveis.map((l) => {
              const atual = l.label === r.nivel;
              return (
                <li key={l.label} className="min-w-0 flex-1" aria-current={atual ? "step" : undefined}>
                  <span className={cn("block h-1.5 rounded-full", atual ? "bg-primary" : "bg-muted")} />
                  <span className={cn("mt-1.5 block truncate text-[0.6875rem]", atual ? "font-semibold text-foreground" : "text-muted-foreground")}>{l.label}</span>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      {pilares.length > 0 ? <GraficoPilares pilares={pilares} /> : (
        <p className="text-sm text-muted-foreground">Esta autoavaliação não separa as perguntas por pilar.</p>
      )}
    </Cartao>
  );
}
