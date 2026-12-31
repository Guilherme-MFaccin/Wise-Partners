import { lazy, Suspense, useState } from "react";
import { AlertTriangle, Map, Stethoscope } from "lucide-react";
import { moeda } from "@/lib/formato";
import { mesesDoPlano, type PlanoConteudo } from "@/lib/hub/plano";
import { cn } from "@/lib/utils";
import type { Tarefa } from "@/components/hub/empresa/dados";
import { Parcial, Alertas, Arquitetura, Cartao, ComoUsar, DadosAusentes, Decisoes, DitoDados, Fontes, Gargalos, OndeTrava, PilaresDetalhe, Prioridades,
  Recolhidas, semFontes, temRelatorio, Tese, TituloParte, TrilhaPlano,
} from "@/components/hub/empresa/RelatorioPlano";
import { GradePlano, Hipoteses, MetaEscadaPlano, TresPontos } from "@/components/hub/empresa/Devolutiva";
import { MesesPlano } from "@/components/hub/empresa/MesesPlano";

const RadarPilares = lazy(() => import("@/components/hub/empresa/Graficos").then((m) => ({ default: m.RadarPilares })));

// O conteúdo do plano publicado (31/12/2026): o mesmo para a empresa, em Meu plano, e para o parceiro que a indicou, na página do cliente.
export type VisaoPlano = "plano" | "diagnostico" | "riscos";
export const PARTES_PLANO = [
  { id: "plano" as const, rotulo: "O plano", texto: "O que fazer em cada mês", icone: Map },
  { id: "diagnostico" as const, rotulo: "O diagnóstico", texto: "Por que as vendas travam hoje", icone: Stethoscope },
  { id: "riscos" as const, rotulo: "Os riscos", texto: "O que pode atrapalhar o caminho", icone: AlertTriangle },
];
export const visaoDaUrl = (v: string | null): VisaoPlano => (v === "diagnostico" || v === "riscos" ? v : "plano");

export function CorpoDoPlano({ c, ver, tarefas = null, atual = null, carregando = false, comoUsar = false }: {
  c: PlanoConteudo; ver: VisaoPlano; tarefas?: Tarefa[] | null; atual?: number | null; carregando?: boolean; comoUsar?: boolean;
}) {
  const meses = mesesDoPlano(c);
  const completo = temRelatorio(c);
  const s = c.sumario_executivo;
  const hoje = semFontes(s?.tese ?? c.tese?.paragrafos?.[0]);
  const depois = semFontes(s?.o_que_os_3_meses_resolvem);
  return (
    <>
      {ver === "plano" && (
        <div className="space-y-12 sm:space-y-16">
          <HojeEDepois hoje={hoje} depois={depois} meses={meses} />
          {!completo && <ResumoDiagnostico c={c} />}
          <MesesPlano roteiro={c.roteiro ?? []} tarefas={tarefas} atual={atual} carregando={carregando} resumo={c.roteiro_resumo} />
          <TresPontos c={c} />
          <Decisoes c={c} />
          <Prioridades c={c} />
          <Recolhidas titulo="Para consultar durante o plano" texto="Os números, as reuniões e as aulas. Abra quando precisar.">
            <Arquitetura c={c} />
            <MetaEscadaPlano c={c} />
            <Indicadores c={c} />
            <Rotina c={c} />
            <TrilhaPlano c={c} leitura={!tarefas} />
            {comoUsar && <ComoUsar meses={meses} />}
          </Recolhidas>
        </div>
      )}
      {ver === "diagnostico" && (
        <div className="space-y-12 sm:space-y-16">
          <section aria-labelledby="parte-diagnostico">
            <TituloParte id="parte-diagnostico" titulo={hoje ?? "Por que as vendas travam hoje"} />
            <ResumoDiagnostico c={c} />
          </section>
          <Recolhidas titulo="Entenda cada ponto" texto="As contas, as causas e a nota de cada pilar.">
            <Tese c={c} />
            <Gargalos c={c} />
            <DitoDados c={c} />
            <PilaresDetalhe c={c} />
            <GradePlano c={c} />
          </Recolhidas>
        </div>
      )}
      {ver === "riscos" && (
        <div className="space-y-12 sm:space-y-16">
          <MaioresRiscos riscos={s?.tres_maiores_riscos ?? []} />
          <Recolhidas titulo="O que acompanhar" texto="Cada risco com o sinal de alerta e o que fazer, e o que ainda falta saber.">
            <Alertas c={c} />
            <OndeTrava c={c} />
            <DadosAusentes c={c} />
            <Hipoteses c={c} />
            <Fontes c={c} />
          </Recolhidas>
        </div>
      )}
    </>
  );
}

// ------------------------------------------------------------------ de onde sai e aonde chega
function HojeEDepois({ hoje, depois, meses }: { hoje?: string; depois?: string; meses: number }) {
  if (!hoje && !depois) return null;
  return (
    <section aria-label="De onde a empresa sai e aonde chega" className={cn("grid gap-3 sm:gap-4", hoje && depois && "lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]")}>
      {hoje && (
        <div className="rounded-[24px] bg-muted/70 p-6 sm:p-8">
          <h2 className="text-[0.9375rem] font-semibold text-muted-foreground">Hoje</h2>
          <p className="mt-3 text-balance text-xl font-semibold leading-snug tracking-[-0.015em] sm:text-2xl">{hoje}</p>
        </div>
      )}
      {depois && (
        <div className="rounded-[24px] bg-primary/[0.1] p-6 sm:p-8">
          <h2 className="text-[0.9375rem] font-semibold text-menta-400">O que os {meses} meses resolvem</h2>
          <p className="mt-3 max-w-[58ch] text-base leading-relaxed sm:text-[1.0625rem]">{depois}</p>
        </div>
      )}
    </section>
  );
}

function MaioresRiscos({ riscos }: { riscos: string[] }) {
  if (!riscos.length) return null;
  return (
    <section aria-labelledby="parte-riscos">
      <TituloParte id="parte-riscos" titulo="O que mais pode atrapalhar" texto="Vale combinar com a equipe antes de começar." />
      <ol className="grid gap-3 sm:gap-4 lg:grid-cols-3">
        {riscos.map((r, i) => (
          <li key={r} className="sombra-cartao rounded-[20px] border border-border bg-card p-5 sm:p-6">
            <span className="font-display text-[2rem] font-bold leading-none tabular-nums text-warning" aria-hidden>{i + 1}</span>
            <p className="mt-3 text-[1.0625rem] font-semibold leading-snug">{semFontes(r)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

// ------------------------------------------------------------------ resumo do diagnóstico e radar (lado a lado)
function ResumoDiagnostico({ c }: { c: PlanoConteudo }) {
  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <Diagnostico c={c} className="lg:col-span-6" />
      <Maturidade c={c} className="flex flex-col lg:col-span-6" />
    </div>
  );
}

// ------------------------------------------------------------------ diagnóstico resumido
// A frase principal fica no título da parte, e os maiores riscos em Os riscos
function Diagnostico({ c, className }: { c: PlanoConteudo; className?: string }) {
  const s = c.sumario_executivo;
  const texto = semFontes(s?.texto);
  const riscos = temRelatorio(c) ? [] : s?.tres_maiores_riscos ?? [];
  return (
    <Cartao titulo="Como a empresa vende hoje" id="plano-diagnostico" className={className} subtitulo={s?.estagio ? `Estágio: ${s.estagio.toLowerCase()}` : undefined}>
      {!texto && !riscos.length ? <Parcial>O resumo do diagnóstico não veio neste plano.</Parcial> : (
        <div className="space-y-4 text-[0.9375rem] leading-relaxed">
          {texto && <p className="max-w-[64ch]">{texto}</p>}
          {riscos.length > 0 && (
            <div>
              <h3 className="font-semibold">Maiores riscos hoje</h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-muted-foreground">{riscos.map((r) => <li key={r}>{r}</li>)}</ul>
            </div>
          )}
        </div>
      )}
    </Cartao>
  );
}

// ------------------------------------------------------------------ radar da maturidade por pilar
function Maturidade({ c, className }: { c: PlanoConteudo; className?: string }) {
  const [verDados, setVerDados] = useState(false);
  const radar = (c.pilares?.radar ?? []).filter((p) => p && typeof p.nota === "number");
  const limita = c.pilares?.pilar_que_limita;
  const escala = c.pilares?.escala ?? 100;
  const titulo = limita ? `${limita} é o pilar que mais segura as vendas` : "Maturidade por pilar";
  const resumo = `Radar da maturidade por pilar, de 0 a ${escala}: ${radar.map((p) => `${p.pilar} ${p.nota}`).join(", ")}.`;
  return (
    <Cartao titulo={titulo} id="plano-maturidade" className={className}
      acao={radar.length > 0 ? (
        <button type="button" onClick={() => setVerDados((v) => !v)} aria-pressed={verDados}
          className="shrink-0 rounded-[6px] text-sm font-medium text-menta-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {verDados ? "Ver gráfico" : "Ver números"}
        </button>
      ) : undefined}>
      {c.pilares?.frase_do_radar && <p className="-mt-2 mb-3 text-sm text-muted-foreground">{c.pilares.frase_do_radar}</p>}
      {radar.length < 3 ? <Parcial>Este plano não trouxe a nota por pilar.</Parcial>
        : verDados ? (
          <table className="w-full text-sm">
            <caption className="sr-only">Nota por pilar, de 0 a {escala}</caption>
            <thead><tr className="text-left text-xs text-muted-foreground"><th className="pb-2 font-medium">Pilar</th><th className="pb-2 text-right font-medium">Nota (0 a {escala})</th></tr></thead>
            <tbody className="divide-y divide-border">
              {radar.map((p) => (
                <tr key={p.pilar}><td className="py-2">{p.pilar}{p.pilar === limita && <span className="ml-2 text-xs text-warning">mais limita</span>}</td><td className="py-2 text-right font-semibold tabular-nums">{p.nota}</td></tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <Suspense fallback={<div className="mx-auto aspect-square h-[260px] max-w-[340px] animate-pulse rounded-full bg-muted motion-reduce:animate-none" />}>
              <RadarPilares dados={radar} resumo={resumo} max={escala} />
            </Suspense>
          </div>
        )}
      {c.pilares?.media != null && (
        <p className="mt-2 text-center text-xs text-muted-foreground">
          Média geral: <span className="font-semibold tabular-nums text-foreground">{c.pilares.media.toLocaleString("pt-BR")}{escala !== 100 ? ` de ${escala}` : ""}</span>
          {c.pilares.estagio && <>. Estágio: <span className="text-foreground">{c.pilares.estagio}</span></>}
        </p>
      )}
    </Cartao>
  );
}

// ------------------------------------------------------------------ indicadores
function valorIndicador(v: number | null | undefined, unidade?: string) {
  if (v == null) return "A medir";
  if (unidade === "R$") return moeda(v).replace(/,00$/, "");
  if (unidade === "%") return `${v.toLocaleString("pt-BR")}%`;
  return `${v.toLocaleString("pt-BR")}${unidade ? ` ${unidade}` : ""}`;
}

function Indicadores({ c }: { c: PlanoConteudo }) {
  const lista = (c.indicadores?.tabela ?? []).map((i) => ({
    ...i, hoje: i.linha_base_texto ?? valorIndicador(i.linha_base, i.unidade), meta: i.meta_mes3_texto ?? valorIndicador(i.meta_mes3, i.unidade),
    meta6: i.meta_mes6_texto ?? (i.meta_mes6 != null ? valorIndicador(i.meta_mes6, i.unidade) : null),
  }));
  // Plano de 6 meses traz a meta do mês 6 ao lado da do mês 3
  const comMes6 = lista.some((i) => i.meta6);
  const arv = c.indicadores?.arvore;
  if (!lista.length) return null;
  return (
    <Cartao titulo="Números para acompanhar" id="plano-indicadores" subtitulo={c.indicadores?.resumo}>
      {arv && (arv.resultado?.length || arv.conversao?.length || arv.atividade?.length) ? (
        <div className="mb-5 grid gap-3 md:grid-cols-3">
          {([["Resultado", arv.resultado], ["Conversão", arv.conversao], ["Atividade", arv.atividade]] as const).map(([r, itens]) => !!itens?.length && (
            <div key={r} className="min-w-0 rounded-[10px] border border-border p-3">
              <h3 className="text-xs font-medium text-muted-foreground">{r}</h3>
              <ul className="mt-1.5 space-y-1 text-sm">{itens.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          ))}
        </div>
      ) : null}
      {/* Celular: um bloco por número. Tela larga: tabela */}
      <ul className="space-y-3 md:hidden">
        {lista.map((i) => (
          <li key={i.indicador} className="rounded-[10px] bg-white/[0.03] p-3">
            <p className="font-semibold">{i.indicador}</p>
            {i.formula && <p className="mt-0.5 text-xs text-muted-foreground">{i.formula}</p>}
            <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
              <div><dt className="text-xs text-muted-foreground">Hoje</dt><dd className="tabular-nums">{i.hoje}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Meta no mês 3</dt><dd className="font-semibold tabular-nums">{i.meta}</dd></div>
              {comMes6 && <div><dt className="text-xs text-muted-foreground">Meta no mês 6</dt><dd className="font-semibold tabular-nums">{i.meta6 ?? ""}</dd></div>}
              {i.frequencia && <div><dt className="text-xs text-muted-foreground">Olhar</dt><dd className="first-letter:uppercase">{i.frequencia}</dd></div>}
              {i.responsavel && <div><dt className="text-xs text-muted-foreground">Quem acompanha</dt><dd>{i.responsavel}</dd></div>}
            </dl>
          </li>
        ))}
      </ul>
      <div className="hidden md:block">
        <table className="w-full text-[0.8125rem]">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="pb-2 font-medium">Indicador</th><th className="pb-2 text-right font-medium">Hoje</th><th className="pb-2 text-right font-medium">Meta no mês 3</th>{comMes6 && <th className="pb-2 text-right font-medium">Meta no mês 6</th>}
              <th className="pb-2 pl-6 font-medium">Olhar</th><th className="pb-2 font-medium">Quem acompanha</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {lista.map((i) => (
              <tr key={i.indicador} className="h-10">
                <td className="py-2 pr-4"><span className="font-medium">{i.indicador}</span>{i.formula && <span className="block text-xs text-muted-foreground">{i.formula}</span>}</td>
                <td className="py-2 pl-3 text-right tabular-nums text-muted-foreground">{i.hoje}</td>
                <td className="py-2 pl-3 text-right font-semibold tabular-nums">{i.meta}</td>
                {comMes6 && <td className="py-2 pl-3 text-right font-semibold tabular-nums">{i.meta6 ?? ""}</td>}
                <td className="py-2 pl-6 pr-3 first-letter:uppercase">{i.frequencia ?? ""}</td>
                <td className="py-2">{i.responsavel ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {c.indicadores?.leitura && <p className="mt-4 max-w-[72ch] text-sm leading-relaxed text-muted-foreground">{c.indicadores.leitura}</p>}
    </Cartao>
  );
}

// ------------------------------------------------------------------ rotina e próximos passos
function Rotina({ c }: { c: PlanoConteudo }) {
  const rituais = c.rituais ?? [];
  const depois = c.onde_trava?.proximos_passos;
  if (!rituais.length && !depois) return null;
  return (
    <>
      {rituais.length > 0 && (
        <Cartao titulo="Rotina combinada" id="plano-rotina" subtitulo={c.rituais_resumo}>
          <ul className="grid gap-x-10 gap-y-5 md:grid-cols-2">
            {rituais.map((r) => (
              <li key={r.nome} className="text-sm">
                <p className="font-semibold">{r.nome}<span className="font-normal text-muted-foreground">{[r.frequencia && r.frequencia.toLowerCase() !== r.nome.toLowerCase() ? r.frequencia : null, r.duracao_min ? `${r.duracao_min} min` : null].filter(Boolean).map((x) => `, ${x}`).join("")}</span></p>
                {r.objetivo && <p className="mt-0.5 text-muted-foreground">{r.objetivo}</p>}
                {!!r.pauta?.length && <p className="mt-1">Pauta: {r.pauta.join("; ")}</p>}
                {!!r.participantes?.length && <p className="mt-1 text-muted-foreground">Quem participa: {r.participantes.join(", ")}</p>}
                {!!r.indicadores?.length && <p className="mt-1 text-muted-foreground">Números da reunião: {r.indicadores.join(", ")}</p>}
                {r.entregavel && <p className="mt-1">Sai da reunião: {r.entregavel}</p>}
              </li>
            ))}
          </ul>
        </Cartao>
      )}
      {depois && (
        <Cartao titulo={`Depois dos ${mesesDoPlano(c)} meses`} id="plano-depois">
          <p className="max-w-[68ch] text-sm leading-relaxed">{semFontes(depois)}</p>
        </Cartao>
      )}
    </>
  );
}
