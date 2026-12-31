import { useEffect, useRef, type ReactNode } from "react";
import { Link, Navigate, useLocation, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight, ChevronLeft, CircleAlert, Clock, Flag, Play, Sparkles, UserRound } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Chips } from "@/components/comum/Chips";
import { Vazio } from "@/components/comum/Estados";
import { Sequencia, frase, nomeDaBase } from "@/components/kit/EtapaDoGuia";
import { TextoParaCopiar } from "@/components/kit/TextoParaCopiar";
import { Button } from "@/components/ui/button";
import { chegamDeCem, GRUPOS_GUIA, linkDoGuia, PROCESSOS_GUIA, type EtapaGuia, type ModeloGuia, type ProcessoGuia } from "@/lib/guia";
import { secoesInternas, temCarteira } from "@/lib/navegacao";
import { cn } from "@/lib/utils";

// Pergunta da tela: como se faz cada coisa no Wise Partners, etapa por etapa?
// O índice mostra os processos; cada processo é um capítulo com o mapa do caminho e uma parte por etapa. O "Saiba mais" do "i" de cada coluna
// abre o capítulo já na etapa (#id). O texto inteiro vem de src/lib/guia: aqui não se escreve regra nenhuma.
const calmo = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function Guia() {
  const { processo } = useParams();
  const { cuidaDaRotina, perfil } = useAuth();
  const processos = PROCESSOS_GUIA.filter((p) => (!p.rotina || cuidaDaRotina) && (!p.carteira || temCarteira(perfil)));
  if (!processo) return <Indice processos={processos} />;
  const p = processos.find((x) => x.id === processo);
  if (!p) return <Navigate to="/app/guia" replace />;
  // O botão que leva ao quadro só aparece para quem tem o quadro no menu
  const abre = secoesInternas(perfil).some((s) => s.abas.some((a) => a.to === p.onde.to.split("?")[0]));
  return <Processo key={p.id} p={p} processos={processos} abre={abre} quem={perfil?.nome?.trim().split(/\s+/)[0] ?? "a equipe"} />;
}

function Indice({ processos }: { processos: ProcessoGuia[] }) {
  return (
    <div>
      <Cabecalho titulo="Guia" descricao="Como se faz cada coisa no Wise Partners, etapa por etapa?" />
      <div className="space-y-10">
        {GRUPOS_GUIA.map((g) => {
          const lista = processos.filter((p) => p.grupo === g.id);
          return lista.length > 0 && (
            <section key={g.id} aria-labelledby={`g-${g.id}`}>
              <h2 id={`g-${g.id}`} className="text-[1.375rem] font-semibold tracking-[-0.019em]">{g.id}</h2>
              <p className="mt-1 text-[0.9375rem] text-muted-foreground">{g.texto}</p>
              <ul className={cn("mt-4 grid gap-4 sm:grid-cols-2", lista.length === 4 ? "xl:grid-cols-4" : "xl:grid-cols-3")}>{lista.map((p) => (
                <li key={p.id} className="grid">
                  <Link to={linkDoGuia(p.id)} className="pressionavel sombra-cartao flex flex-col overflow-hidden rounded-[22px] border border-border bg-card transition-colors hover:border-foreground/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <img src={`/menu/${p.foto}.webp`} alt="" width={560} height={200} loading="lazy" decoding="async" className="h-28 w-full object-cover" />
                    <span className="flex flex-1 flex-col p-5">
                      <span className="text-lg font-semibold tracking-[-0.014em]">{p.nome}</span>
                      <span className="mt-1 flex-1 text-[0.9375rem] leading-snug text-muted-foreground">{p.pergunta}</span>
                      <Riscas n={p.modelos[0].etapas.length} />
                    </span>
                  </Link>
                </li>
              ))}</ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
const Riscas = ({ n }: { n: number }) => (
  <span className="mt-4 flex items-center gap-2 text-[0.8125rem] text-muted-foreground"><span aria-hidden className="flex flex-1 gap-1">{Array.from({ length: n }, (_, i) => <span key={i} className="h-1 flex-1 rounded-full bg-menta-500/50" />)}</span>{n} etapas</span>
);

function Processo({ p, processos, abre, quem }: { p: ProcessoGuia; processos: ProcessoGuia[]; abre: boolean; quem: string }) {
  const [params, setParams] = useSearchParams();
  const { hash, key } = useLocation();
  const modelo = p.modelos.find((m) => m.id === params.get("modelo")) ?? p.modelos[0];
  const alvo = decodeURIComponent(hash.slice(1));
  const partes = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!alvo) return;
    // Espera a tela montar (o banner e as fotos têm altura fixa) e leva o foco junto, para o teclado e o leitor de tela continuarem dali
    const id = requestAnimationFrame(() => {
      const el = document.getElementById(alvo);
      if (!el || !partes.current?.contains(el)) return;
      el.scrollIntoView({ block: "start", behavior: calmo() ? "auto" : "smooth" });
      el.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(id);
  }, [alvo, key, modelo.id]);
  const i = processos.indexOf(p), proximo = processos[i + 1];
  const ir = (id: string) => ({ search: params.toString(), hash: id });
  return (
    <div>
      <Link to="/app/guia" className="mb-3 inline-flex min-h-11 items-center gap-1 rounded-[10px] text-[0.9375rem] font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ChevronLeft className="size-4" aria-hidden />Todos os processos</Link>
      <Cabecalho titulo={p.nome} descricao={p.pergunta} acoes={abre ? <Button asChild variant="outline" className="h-11 rounded-full px-5"><Link to={p.onde.to}>{p.onde.rotulo}</Link></Button> : undefined} />

      <p className="max-w-[62ch] text-lg leading-relaxed">{p.resumo}</p>
      <ul className="mt-5 grid max-w-3xl gap-3 sm:grid-cols-2">
        <Ponta icone={<Play className="size-4" aria-hidden />} rotulo="Começa quando" texto={p.comeca} /><Ponta icone={<Flag className="size-4" aria-hidden />} rotulo="Termina quando" texto={p.termina} />
      </ul>

      {p.modelos.length > 1 && (
        <div className="mt-8">
          <Chips rotulo="Caminho" valor={modelo.id} onChange={(id) => { const n = new URLSearchParams(params); if (id === p.modelos[0].id) n.delete("modelo"); else n.set("modelo", id); setParams(n, { replace: true }); }} opcoes={p.modelos.map((m) => ({ id: m.id, rotulo: m.nome }))} />
          {modelo.explica && <p className="mt-2 text-[0.9375rem] text-muted-foreground">{modelo.explica}.</p>}
        </div>
      )}
      <Mapa m={modelo} ir={ir} />

      <section aria-labelledby="regras" className="mt-8 rounded-[22px] bg-foreground/[0.035] p-5 dark:bg-foreground/[0.05] sm:p-7">
        <h2 id="regras" className="text-[1.375rem] font-semibold tracking-[-0.019em]">Regras que valem o tempo todo</h2>
        <ul className="mt-4 grid gap-x-8 gap-y-3 md:grid-cols-2">{p.regras.map((r) => <Marca key={r}>{r}</Marca>)}</ul>
      </section>

      <div ref={partes} className="mt-10 grid gap-10 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="Etapas" className="hidden lg:block">
          <ol className="sticky top-24 space-y-0.5">{modelo.etapas.map((e, n) => (
            <li key={e.id}><Link to={ir(e.id)} aria-current={alvo === e.id ? "true" : undefined} className={cn("flex min-h-9 items-center gap-2.5 rounded-[10px] px-2.5 py-1.5 text-sm leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", alvo === e.id ? "bg-foreground/[0.08] font-semibold" : "text-muted-foreground hover:text-foreground")}>
              <span className="w-4 shrink-0 text-right tabular-nums">{n + 1}</span>{e.titulo}</Link></li>
          ))}</ol>
        </nav>
        <div className="min-w-0 space-y-8">
          {modelo.etapas.map((e, n) => <Etapa key={`${modelo.id}-${e.id}`} e={e} n={n + 1} seguinte={modelo.etapas[n + 1]} aqui={alvo === e.id} quem={quem} />)}
        </div>
      </div>

      <footer className="mt-10 border-t border-border pt-6">
        <p className="max-w-[68ch] text-sm leading-relaxed text-muted-foreground">Os números deste Guia são metas, não resultados. "Regra do programa" já está no manual do Wise Partners ou nas rotinas do portal. "Meta inicial" é o ponto de partida proposto, para ajustar quando houver histórico. O que aconteceu de verdade está em Resultados.</p>
        {proximo && <Link to={linkDoGuia(proximo.id)} className="pressionavel mt-5 inline-flex min-h-11 items-center gap-2 rounded-[10px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Próximo processo: {proximo.nome}<ArrowRight className="size-4" aria-hidden /></Link>}
      </footer>
    </div>
  );
}

const Ponta = ({ icone, rotulo, texto }: { icone: ReactNode; rotulo: string; texto: string }) => (
  <li className="flex gap-3 rounded-[18px] border border-border bg-card p-4"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-menta-500/15 text-menta-400">{icone}</span><div><p className="text-[0.8125rem] text-muted-foreground">{rotulo}</p><p className="mt-0.5 text-[0.9375rem] font-medium leading-snug">{texto}</p></div></li>
);
const Marca = ({ children }: { children: ReactNode }) => <li className="flex gap-2.5 text-[0.9375rem] leading-relaxed"><span aria-hidden className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-menta-500" /><span className="min-w-0">{children}</span></li>;

/** O caminho inteiro em um desenho. Com meta em todas as passagens, a barra de cada etapa mostra quantos de 100 chegam a ela; sem isso, só a ordem */
function Mapa({ m, ir }: { m: ModeloGuia; ir: (id: string) => { search: string; hash: string } }) {
  const cem = chegamDeCem(m.etapas);
  return (
    <section aria-labelledby="mapa" className="mt-6 rounded-[22px] border border-border bg-card p-5 sm:p-7">
      <h2 id="mapa" className="text-[1.375rem] font-semibold tracking-[-0.019em]">{cem ? `De cada 100 que entram, a meta é ${cem[cem.length - 1] === 1 ? "1 chegar" : `${cem[cem.length - 1]} chegarem`} ao fim` : "O caminho inteiro"}</h2>
      <p className="mt-1 text-[0.9375rem] text-muted-foreground">{cem ? "Meta de quantos chegam a cada etapa. Toque em uma para ver como fazer." : "Toque em uma etapa para ver como fazer."}</p>
      <ol className="mt-5 space-y-1">
        {m.etapas.map((e, i) => (
          <li key={e.id}>
            <Link to={ir(e.id)} className="group grid min-h-11 grid-cols-[1.25rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1 rounded-[12px] px-2 py-1.5 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[1.25rem_12rem_minmax(0,1fr)]">
              <span aria-hidden className="text-right text-sm tabular-nums text-muted-foreground">{i + 1}</span>
              <span className="text-[0.9375rem] font-medium leading-tight">{e.titulo}</span>
              {cem ? (
                <span className="col-start-2 flex items-center gap-3 sm:col-start-3">
                  <span aria-hidden className="h-5 flex-1"><span className="block h-full rounded-[6px] bg-menta-500" style={{ width: `${Math.max(1.5, cem[i])}%`, opacity: 1 - (i / m.etapas.length) * 0.5 }} /></span>
                  <span className="w-8 text-right text-[0.9375rem] font-semibold tabular-nums">{cem[i]}<span className="sr-only"> de 100</span></span>
                </span>
              ) : <span className="col-start-2 text-sm leading-snug text-muted-foreground sm:col-start-3">{e.falta}</span>}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Etapa({ e, n, seguinte, aqui, quem }: { e: EtapaGuia; n: number; seguinte?: EtapaGuia; aqui: boolean; quem: string }) {
  const mensagem = e.mensagem?.replace("[seu nome]", quem);
  return (
    <section id={e.id} aria-labelledby={`e-${e.id}`} className={cn("scroll-mt-24 rounded-[22px] border bg-card p-5 sm:p-7", aqui ? "border-menta-500/70 ring-4 ring-menta-500/15" : "border-border")}>
      <p className="text-sm font-medium text-muted-foreground">Etapa {n}</p>
      <h2 id={`e-${e.id}`} tabIndex={-1} className="mt-0.5 text-[1.75rem] font-bold leading-tight tracking-[-0.024em] focus:outline-none">{e.titulo}</h2>
      <p className="mt-2 max-w-[62ch] text-[0.9375rem] leading-relaxed text-muted-foreground">{e.chegou}</p>
      <p className="mt-4 text-sm text-muted-foreground">O que falta</p>
      <p className="mt-0.5 max-w-[56ch] text-lg font-medium leading-snug tracking-[-0.012em]">{e.falta}</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {e.segue && (
          <figure className="rounded-[18px] bg-muted p-4 sm:p-5">
            <figcaption className="text-[0.9375rem] leading-snug"><strong className="text-[1.75rem] font-bold leading-none tracking-[-0.03em]">{e.segue.pct}%</strong><span className="ml-2">devem seguir{seguinte ? ` para ${seguinte.titulo}` : ""}</span></figcaption>
            <Gente pct={e.segue.pct} />
            <p className="mt-3 text-[0.8125rem] text-muted-foreground">{nomeDaBase(e.segue.base)}</p>
          </figure>
        )}
        <dl className={cn("grid content-start gap-4 rounded-[18px] bg-muted p-4 sm:p-5", !e.segue && "sm:col-span-2 sm:grid-cols-2")}>
          <Fato icone={<Clock className="size-4" aria-hidden />} rotulo="Tempo esperado" base={nomeDaBase(e.tempo.base)}>{e.tempo.texto}</Fato>
          <Fato icone={<UserRound className="size-4" aria-hidden />} rotulo="Quem faz">{e.quem}</Fato>
        </dl>
      </div>

      <h3 className="mt-8 text-lg font-semibold tracking-[-0.014em]">O que precisa acontecer</h3>
      <ol className="mt-3 space-y-2.5">{e.precisa.map((x, i) => (
        <li key={x} className="flex gap-3 text-[0.9375rem] leading-relaxed"><span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-foreground/[0.08] text-xs font-semibold tabular-nums">{i + 1}</span><span className="min-w-0">{x}</span></li>
      ))}</ol>

      {e.sequencia.length > 0 && (
        <>
          <h3 className="mt-8 text-lg font-semibold tracking-[-0.014em]">Sequência de contatos</h3>
          <Sequencia toques={e.sequencia} />
          {e.semResposta && <p className="mt-4 rounded-[14px] bg-muted px-4 py-3 text-[0.9375rem] leading-relaxed"><strong className="font-semibold">Se não der certo: </strong>{e.semResposta}</p>}
        </>
      )}
      {mensagem && <div className="mt-6"><TextoParaCopiar titulo="Mensagem pronta" detalhe="Troque o que está entre colchetes antes de mandar." texto={mensagem} /></div>}

      {(e.passa || e.sozinho || e.evite) && (
        <dl className="mt-8 divide-y divide-border border-y border-border text-[0.9375rem] leading-relaxed">
          {e.passa && <Nota icone={<ArrowRight className="size-4" aria-hidden />} rotulo={seguinte ? `Vai para ${seguinte.titulo}` : "Sai daqui"}>{frase(e.passa)}</Nota>}
          {e.sozinho && <Nota icone={<Sparkles className="size-4" aria-hidden />} rotulo="O portal faz">{e.sozinho}</Nota>}
          {e.evite && <Nota icone={<CircleAlert className="size-4" aria-hidden />} rotulo="Evite">{e.evite}</Nota>}
        </dl>
      )}
    </section>
  );
}
const Fato = ({ icone, rotulo, base, children }: { icone: ReactNode; rotulo: string; base?: string; children: ReactNode }) => (
  <div><dt className="flex items-center gap-1.5 text-[0.8125rem] text-muted-foreground">{icone}{rotulo}</dt><dd className="mt-1 text-[1.0625rem] font-semibold leading-snug tracking-[-0.012em]">{children}{base && <span className="mt-0.5 block text-[0.8125rem] font-normal tracking-normal text-muted-foreground">{base}</span>}</dd></div>
);
const Nota = ({ icone, rotulo, children }: { icone: ReactNode; rotulo: string; children: ReactNode }) => (
  <div className="grid gap-x-4 gap-y-0.5 py-3 sm:grid-cols-[13rem_minmax(0,1fr)]"><dt className="flex items-start gap-2 font-medium leading-relaxed"><span className="mt-1 shrink-0 text-muted-foreground">{icone}</span>{rotulo}</dt><dd className="text-muted-foreground">{children}</dd></div>
);

/** Vinte pontos: cada um vale 5 de cada 100 */
function Gente({ pct }: { pct: number }) {
  const cheios = Math.round(pct / 5);
  return <div aria-hidden className="mt-4 grid grid-cols-10 gap-1.5">{Array.from({ length: 20 }, (_, i) => <span key={i} className={cn("aspect-square rounded-full", i < cheios ? "bg-menta-500" : "bg-foreground/[0.12]")} />)}</div>;
}
