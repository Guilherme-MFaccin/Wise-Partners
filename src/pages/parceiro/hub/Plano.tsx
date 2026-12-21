import { lazy, Suspense, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Check, ChevronRight, CircleDot, Circle, History, PlayCircle, Repeat } from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { Segmentado } from "@/components/comum/Visoes";
import { useAuth } from "@/hooks/useAuth";
import { data, moeda } from "@/lib/formato";
import { mesesDoPlano, ROTULO_ESFORCO, ROTULO_STATUS, type Acao, type MesPlano, type PlanoConteudo } from "@/lib/hub/plano";
import { useRotasHub } from "@/lib/hub/rotas";
import { cn } from "@/lib/utils";
import {
  diaMes, donoDe, mesAtual, useDadosEmpresa, useMarcaAtual, usePlanosEmpresa, useResumoEmpresa, useTarefasEmpresa, type PlanoResumo, type Tarefa,
} from "@/components/hub/empresa/dados";
import { EsqueletoCartoes, SeloPrazo, SemAcesso, SemPlano } from "@/components/hub/empresa/Partes";
import { SeloParceria } from "@/components/hub/empresa/Parceria";
import { useAcessoHub } from "@/components/catalogo/dados";
import { useMinhaJornada } from "@/components/hub/jornada/dados";
import { AnelDados, progressoDados } from "@/components/hub/jornada/Jornada";
import {
  Alertas, Arquitetura, Cartao, ComoUsar, DadosAusentes, Decisoes, DitoDados, Fontes, Gargalos, OndeTrava, Parcial, PilaresDetalhe, Prioridades,
  temRelatorio, Tese, TrilhaPlano,
} from "@/components/hub/empresa/RelatorioPlano";

import { AcoesPlano, CartaoReavaliacao, GradePlano, Hipoteses, MetaEscadaPlano, TresPontos } from "@/components/hub/empresa/Devolutiva";

const RadarPilares = lazy(() => import("@/components/hub/empresa/Graficos").then((m) => ({ default: m.RadarPilares })));

// Plano publicado, visto pela empresa (antigo Wise Hub, 11/12/2026). Tem 3 meses no padrão; a consultoria
// pode publicar um de 6 (Odonto Excellence, 21/12/2026), e a tela segue o tamanho do roteiro.
// Pergunta da tela: "Para onde a empresa vai nos próximos meses?"
// Ordem: diagnóstico resumido e o radar por pilar, os objetivos em ordem, os 3 meses em sequência (cada ação com o
// andamento da tarefa que saiu dela) e os números para acompanhar. Planos antigos (arquivados) só como link de histórico.
// Plano da consultoria com o relatório completo (15/12/2026): três visões. Plano (o que fazer), Diagnóstico (tese, causas,
// pilares) e Riscos e dados (alertas, dados que faltam, onde trava). A visão fica no endereço (?ver=), para apresentar.
// 16/12/2026: a visão Plano vai direto ao que fazer (decisões, prioridades, meses); o resumo do diagnóstico e o radar
// passaram para a visão Diagnóstico. Enquanto faltam dados pedidos no Levantamento, o plano aparece como provisório.

type Visao = "plano" | "diagnostico" | "riscos";
const VISOES: { id: Visao; rotulo: string }[] = [
  { id: "plano", rotulo: "Plano" }, { id: "diagnostico", rotulo: "Diagnóstico" }, { id: "riscos", rotulo: "Riscos" },
];

export default function Plano() {
  const { perfil } = useAuth();
  const [params, setParams] = useSearchParams();
  const versao = params.get("versao");
  const verParam = params.get("ver");
  const visao: Visao = verParam === "diagnostico" || verParam === "riscos" ? verParam : "plano";
  const mudarVisao = (v: Visao) => setParams((p) => { const n = new URLSearchParams(p); if (v === "plano") n.delete("ver"); else n.set("ver", v); return n; }, { replace: true });
  const planosQ = usePlanosEmpresa();
  const dadosQ = useDadosEmpresa();
  const resumoQ = useResumoEmpresa(dadosQ.data?.caminho);
  const marcaQ = useMarcaAtual();
  const tarefasQ = useTarefasEmpresa();
  const rotas = useRotasHub();
  const comJornada = !!useAcessoHub().data?.jornada;
  const jornada = useMinhaJornada(comJornada).data;
  const dadosFaltando = jornada ? progressoDados(jornada) : null;
  const provisorio = !!dadosFaltando && dadosFaltando.total > 0 && dadosFaltando.faltam > 0;

  const publicado = planosQ.data?.publicado ?? null;
  const arquivados = planosQ.data?.arquivados ?? [];
  const plano = versao ? arquivados.find((p) => p.id === versao) ?? (publicado?.id === versao ? publicado : null) : publicado;
  const empresa = dadosQ.data?.nome ?? resumoQ.data?.empresa ?? "a empresa";

  const meses = mesesDoPlano(plano?.conteudo);
  const cabecalho = (
    <Cabecalho titulo={plano?.situacao === "arquivado" ? "Plano anterior" : provisorio && plano ? `Plano provisório de ${meses} meses` : `Plano de ${meses} meses`}
      descricao={`Para onde ${empresa} vai nos próximos ${meses} meses?`}
      acoes={<SeloParceria marca={marcaQ.data} />} />
  );

  if (!perfil?.parceiro_id) return <>{cabecalho}<SemAcesso /></>;
  if (planosQ.isLoading) return <>{cabecalho}<EsqueletoCartoes linhas={4} /></>;
  if (planosQ.error) return <>{cabecalho}<ErroCarga erro={planosQ.error} aoTentar={() => planosQ.refetch()} /></>;
  if (versao && !plano) {
    return (
      <div className="space-y-6">
        {cabecalho}
        <section className="rounded-[14px] border border-dashed border-white/15 p-6">
          <p className="font-semibold">Este plano não está mais disponível</p>
          <p className="mt-1 text-sm text-muted-foreground">O endereço pode estar errado, ou o plano foi substituído.</p>
          <Link to={rotas.plano} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-menta-400 hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden />Ver o plano atual</Link>
        </section>
      </div>
    );
  }
  if (!plano) {
    return <div className="space-y-6">{cabecalho}<SemPlano gerando={!!resumoQ.data?.gerando} caminho={dadosQ.data?.caminho} consultor={dadosQ.data?.consultor?.nome} /></div>;
  }

  const c: PlanoConteudo = plano.conteudo ?? {};
  const tarefas = (tarefasQ.data ?? []).filter((t) => t.plano_id === plano.id);
  const atual = plano.situacao === "publicado" ? mesAtual(plano.inicio, undefined, meses) : null;
  const completo = temRelatorio(c);
  const ver: Visao = completo ? visao : "plano";

  return (
    <div className="space-y-6">
      {cabecalho}
      <FaixaPlano plano={plano} provisorio={provisorio && plano.situacao === "publicado"} />
      {provisorio && plano.situacao === "publicado" && dadosFaltando && <AvisoProvisorio {...dadosFaltando} />}
      {completo && <Segmentado opcoes={VISOES} valor={ver} onChange={mudarVisao} rotulo="Partes do plano" className="max-w-md" />}
      {(c.tres_pontos?.length ?? 0) > 0 && <AcoesPlano c={c} />}
      {plano.situacao === "publicado" && <CartaoReavaliacao />}

      {plano.situacao === "arquivado" && (
        <div role="status" className="flex flex-col gap-3 rounded-[14px] border border-warning/30 bg-warning/10 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <span>Você está vendo um plano anterior, que foi substituído. As tarefas abertas dele saíram da lista.</span>
          <Link to={rotas.plano} className="inline-flex shrink-0 items-center gap-1 font-semibold hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden />Ver o plano atual</Link>
        </div>
      )}

      {ver === "plano" && (
        <>
          {!completo && <ResumoDiagnostico c={c} />}
          <TresPontos c={c} />
          <Decisoes c={c} />
          <Prioridades c={c} />
          <Arquitetura c={c} />
          <MetaEscadaPlano c={c} />
          <Meses roteiro={c.roteiro ?? []} tarefas={tarefas} atual={atual} carregandoTarefas={tarefasQ.isLoading} resumo={c.roteiro_resumo} />
          <TrilhaPlano c={c} />
          <Indicadores c={c} />
          <Rotina c={c} />
          {plano.situacao === "publicado" && <ComoUsar meses={meses} />}
        </>
      )}
      {ver === "diagnostico" && (
        <>
          <ResumoDiagnostico c={c} />
          <GradePlano c={c} />
          <TresPontos c={c} />
          <Tese c={c} />
          <Gargalos c={c} />
          <DitoDados c={c} />
          <PilaresDetalhe c={c} />
        </>
      )}
      {ver === "riscos" && (
        <>
          <Alertas c={c} />
          <DadosAusentes c={c} />
          <Hipoteses c={c} />
          <OndeTrava c={c} />
          <Fontes c={c} />
        </>
      )}
      {arquivados.filter((p) => p.id !== plano.id).length > 0 && <Historico planos={arquivados.filter((p) => p.id !== plano.id)} />}
    </div>
  );
}

// ------------------------------------------------------------------ resumo do diagnóstico e radar (lado a lado)
function ResumoDiagnostico({ c }: { c: PlanoConteudo }) {
  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <Diagnostico c={c} className="lg:col-span-7" />
      <Maturidade c={c} className="flex flex-col lg:col-span-5" />
    </div>
  );
}

// ------------------------------------------------------------------ aviso de plano provisório (16/12/2026)
// Sem os dados pedidos no Levantamento, o plano parte só do que foi contado na conversa.
function AvisoProvisorio({ feitos, faltam, total, pct }: { feitos: number; faltam: number; total: number; pct: number }) {
  return (
    <section aria-labelledby="provisorio-titulo" role="note"
      className="sombra-cartao flex flex-col gap-4 rounded-[14px] border border-warning/50 bg-warning/[0.06] p-5 sm:flex-row sm:items-center sm:gap-5 sm:p-6">
      <AnelDados pct={pct} tamanho={72} />
      <div className="min-w-0 flex-1">
        <h2 id="provisorio-titulo" className="flex items-center gap-2 text-lg font-semibold leading-tight">
          <AlertTriangle className="size-5 shrink-0 text-warning" aria-hidden />Plano provisório: faltam {faltam} de {total} dados
        </h2>
        <p className="mt-1 max-w-[70ch] text-sm leading-relaxed text-muted-foreground">
          A Wise recebeu {feitos} dos {total} itens que pediu. Sem os outros, o diagnóstico não fechou com números reais, e este plano parte
          do que foi contado na conversa. Quando os dados chegarem, a Wise revisa as metas e as prioridades.
        </p>
      </div>
      <Link to="/parceiro/diagnostico"
        className="inline-flex shrink-0 items-center justify-center gap-1 rounded-[10px] bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Mandar os dados<ChevronRight className="size-4" aria-hidden />
      </Link>
    </section>
  );
}

// ------------------------------------------------------------------ faixa com origem e período
function FaixaPlano({ plano, provisorio }: { plano: PlanoResumo; provisorio?: boolean }) {
  const origem = plano.origem === "consultoria" ? "Feito com a consultoria da Wise Makers" : plano.feito_por === "regras" ? "Plano inicial, montado a partir das suas respostas" : "Plano inicial, montado pela IA a partir das suas respostas";
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
      {provisorio && <Pilula tom="alerta">Provisório</Pilula>}
      <Pilula tom={plano.origem === "consultoria" ? "menta" : "neutro"}>{plano.origem === "consultoria" ? "Consultoria" : "Plano inicial"}</Pilula>
      <span>{origem}</span>
      {plano.inicio && plano.fim && <span className="tabular-nums">De {data(plano.inicio)} a {data(plano.fim)}</span>}
    </p>
  );
}

// ------------------------------------------------------------------ diagnóstico resumido
function Diagnostico({ c, className }: { c: PlanoConteudo; className?: string }) {
  const s = c.sumario_executivo;
  const tese = s?.tese ?? c.tese?.paragrafos?.[0];
  return (
    <Cartao titulo="Diagnóstico" id="plano-diagnostico" className={className}
      acao={s?.estagio ? <Pilula tom="info">Estágio: {s.estagio}</Pilula> : undefined}>
      {!tese && !s?.texto ? <Parcial>O resumo do diagnóstico não veio neste plano.</Parcial> : (
        <div className="space-y-4">
          {tese && <p className="max-w-[62ch] text-[1.1875rem] font-semibold leading-snug tracking-[-0.01em]">{tese}</p>}
          {s?.texto && <p className="max-w-[68ch] text-[0.9375rem] leading-relaxed text-muted-foreground">{s.texto}</p>}
          {!!s?.tres_maiores_riscos?.length && (
            <div>
              <h3 className="text-xs font-medium text-muted-foreground">Maiores riscos hoje</h3>
              <ul className="mt-2 space-y-1.5">
                {s.tres_maiores_riscos.map((r) => (
                  <li key={r} className="flex gap-2 text-sm"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />{r}</li>
                ))}
              </ul>
            </div>
          )}
          {s?.o_que_os_3_meses_resolvem && (
            <div className="rounded-[10px] bg-primary/[0.07] p-3">
              <h3 className="text-xs font-medium text-menta-400">O que os {mesesDoPlano(c)} meses resolvem</h3>
              <p className="mt-1 text-sm leading-relaxed">{s.o_que_os_3_meses_resolvem}</p>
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
            <tbody className="divide-y divide-white/10">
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

// ------------------------------------------------------------------ os meses do roteiro
function Meses({ roteiro, tarefas, atual, carregandoTarefas, resumo }: { roteiro: MesPlano[]; tarefas: Tarefa[]; atual: number | null; carregandoTarefas: boolean; resumo?: string }) {
  const porAcao = useMemo(() => new Map(tarefas.filter((t) => t.acao_id).map((t) => [t.acao_id!, t])), [tarefas]);
  if (!roteiro.length) {
    return <Cartao titulo="Os meses do plano" id="plano-meses"><Parcial>Este plano ainda não tem o roteiro mês a mês. As tarefas continuam na tela Tarefas.</Parcial></Cartao>;
  }
  return (
    <section aria-labelledby="plano-meses" className="space-y-3">
      <div className="px-1">
        <h2 id="plano-meses" className="text-[1.0625rem] font-semibold">Os {roteiro.length} meses, um de cada vez</h2>
        {resumo && <p className="mt-1 max-w-[72ch] text-sm leading-relaxed text-muted-foreground">{resumo}</p>}
      </div>
      <ol className="space-y-4">
        {[...roteiro].sort((a, b) => a.mes - b.mes).map((m) => (
          <Mes key={m.mes} m={m} porAcao={porAcao} agora={atual === m.mes} passado={atual != null && m.mes < atual} carregandoTarefas={carregandoTarefas} />
        ))}
      </ol>
    </section>
  );
}

function Mes({ m, porAcao, agora, passado, carregandoTarefas }: { m: MesPlano; porAcao: Map<string, Tarefa>; agora: boolean; passado: boolean; carregandoTarefas: boolean }) {
  const acoes = m.frentes.flatMap((f) => f.acoes);
  const feitas = acoes.filter((a) => porAcao.get(a.id)?.status === "feito").length;
  return (
    <li aria-current={agora ? "step" : undefined}
      className={cn("sombra-cartao relative rounded-[14px] border bg-card p-5 sm:p-6", agora ? "border-primary/50" : "border-white/10")}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold tabular-nums",
            agora ? "bg-primary text-primary-foreground" : passado ? "bg-white/[0.1] text-foreground" : "bg-white/[0.06] text-muted-foreground")} aria-hidden>{m.mes}</span>
          <div className="min-w-0">
            <h3 className="text-lg font-semibold leading-tight">Mês {m.mes}{m.tema ? `: ${m.tema}` : ""}</h3>
            <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
              {m.inicio && m.fim ? `${diaMes(m.inicio)} a ${diaMes(m.fim)}` : null}
              {acoes.length > 0 && !carregandoTarefas ? `${m.inicio && m.fim ? ". " : ""}${feitas} de ${acoes.length} ${acoes.length === 1 ? "ação feita" : "ações feitas"}` : null}
            </p>
          </div>
        </div>
        <span className="flex flex-wrap gap-1.5">
          {m.complexidade?.nivel && <Pilula tom={/alta/i.test(m.complexidade.nivel) ? "alerta" : "neutro"}>Complexidade {m.complexidade.nivel.toLowerCase()}</Pilula>}
          {agora && <Pilula tom="menta">Mês atual</Pilula>}
        </span>
      </header>
      {m.objetivo_de_negocio && <p className="mt-3 max-w-[68ch] text-[0.9375rem] leading-relaxed"><span className="text-muted-foreground">Foco: </span>{m.objetivo_de_negocio}</p>}

      <div className="mt-4 space-y-4">
        {m.frentes.map((f) => (
          <div key={f.nome}>
            <h4 className="text-xs font-medium text-muted-foreground">{f.nome}</h4>
            <ul className="mt-1.5 divide-y divide-white/10 rounded-[10px] border border-white/10">
              {f.acoes.map((a) => <LinhaAcao key={a.id} a={a} t={porAcao.get(a.id)} />)}
            </ul>
          </div>
        ))}
      </div>

      {(m.ritual || m.indicadores_saida?.length) && (
        <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          {m.ritual && <p className="flex gap-2"><Repeat className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden /><span><span className="text-muted-foreground">Rotina: </span>{m.ritual}</span></p>}
          {!!m.indicadores_saida?.length && <p><span className="text-muted-foreground">O mês fecha bem quando: </span>{m.indicadores_saida.join("; ")}</p>}
        </div>
      )}
      {(!!m.ponto_verificacao?.condicoes?.length || !!m.sinais_alerta?.length) && (
        <div className="mt-4 grid gap-3 text-sm md:grid-cols-2">
          {!!m.ponto_verificacao?.condicoes?.length && (
            <div className="rounded-[10px] bg-white/[0.03] p-3">
              <h4 className="text-xs font-medium text-muted-foreground">Ponto de verificação no fim do mês</h4>
              <ul className="mt-1.5 space-y-1">{m.ponto_verificacao.condicoes.map((x) => <li key={x} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-menta-400" aria-hidden />{x}</li>)}</ul>
              {m.ponto_verificacao.se_nao_atingir && <p className="mt-2 text-xs text-muted-foreground">Se não atingir: {m.ponto_verificacao.se_nao_atingir}</p>}
            </div>
          )}
          {!!m.sinais_alerta?.length && (
            <div className="rounded-[10px] bg-white/[0.03] p-3">
              <h4 className="text-xs font-medium text-muted-foreground">Sinais de alerta</h4>
              <ul className="mt-1.5 space-y-1">{m.sinais_alerta.map((x) => <li key={x} className="flex gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />{x}</li>)}</ul>
            </div>
          )}
        </div>
      )}
      {m.complexidade?.motivo && <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Complexidade{m.complexidade.nivel ? ` ${m.complexidade.nivel.toLowerCase()}` : ""}: {m.complexidade.motivo}</p>}
      {m.aulas_sem_catalogo && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{m.aulas_sem_catalogo}</p>}
    </li>
  );
}

const ICONE_STATUS = { a_fazer: Circle, fazendo: CircleDot, feito: Check } as const;
function LinhaAcao({ a, t }: { a: Acao; t?: Tarefa }) {
  const rotas = useRotasHub();
  const status = t?.status;
  const Icone = status ? ICONE_STATUS[status] : Circle;
  const dono = t ? donoDe(t) : a.responsavel_cargo;
  const conteudo = (
    <>
      <span className={cn("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
        status === "feito" ? "bg-primary text-primary-foreground" : status === "fazendo" ? "text-sky-300" : "text-muted-foreground")} aria-hidden>
        <Icone className={status === "feito" ? "h-3 w-3" : "h-[18px] w-[18px]"} strokeWidth={status === "feito" ? 3 : 2} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block font-medium leading-snug [overflow-wrap:anywhere]", status === "feito" && "text-muted-foreground line-through")}>{a.titulo}</span>
        <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {t ? <SeloPrazo t={t} /> : a.prazo ? <span className="tabular-nums">Até {diaMes(a.prazo)}</span> : null}
          {dono && <span>{dono}</span>}
          {a.esforco && <span>{ROTULO_ESFORCO[a.esforco]}{a.horas_estimadas ? `, cerca de ${a.horas_estimadas} h` : ""}</span>}
          {a.aula && <span className="inline-flex items-center gap-1 text-menta-400"><PlayCircle className="h-3.5 w-3.5" aria-hidden />{a.aula === "IMS" ? "Imersão" : `Aula ${a.aula}`}</span>}
          <span className="sr-only">Andamento: {status ? ROTULO_STATUS[status] : "sem tarefa ligada"}</span>
          {status === "fazendo" && <span className="font-medium text-sky-300" aria-hidden>Fazendo</span>}
        </span>
      </span>
    </>
  );
  if (!t) return <li className="flex items-start gap-3 px-3 py-3 text-sm">{conteudo}</li>;
  return (
    <li>
      <Link to={`${rotas.tarefas}?tarefa=${t.id}`}
        className="group flex items-start gap-3 px-3 py-3 text-sm hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        {conteudo}
        <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground opacity-60 group-hover:opacity-100" aria-hidden />
      </Link>
    </li>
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
            <div key={r} className="min-w-0 rounded-[10px] border border-white/10 p-3">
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
            <tr className="border-b border-white/10 text-left text-xs text-muted-foreground">
              <th className="pb-2 font-medium">Indicador</th><th className="pb-2 text-right font-medium">Hoje</th><th className="pb-2 text-right font-medium">Meta no mês 3</th>{comMes6 && <th className="pb-2 text-right font-medium">Meta no mês 6</th>}
              <th className="pb-2 pl-6 font-medium">Olhar</th><th className="pb-2 font-medium">Quem acompanha</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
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
    <div className="grid gap-5 md:grid-cols-2">
      {rituais.length > 0 && (
        <Cartao titulo="Rotina combinada" id="plano-rotina" subtitulo={c.rituais_resumo}>
          <ul className="space-y-3">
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
          <p className="max-w-[60ch] text-sm leading-relaxed">{depois}</p>
        </Cartao>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ histórico
function Historico({ planos }: { planos: PlanoResumo[] }) {
  const rotas = useRotasHub();
  return (
    <nav aria-label="Planos anteriores" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/10 pt-4 text-sm">
      <span className="inline-flex items-center gap-1.5 text-muted-foreground"><History className="h-4 w-4" aria-hidden />Planos anteriores:</span>
      {planos.map((p) => (
        <Link key={p.id} to={`${rotas.plano}?versao=${p.id}`} className="rounded-[4px] font-medium text-menta-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {p.origem === "consultoria" ? "Consultoria" : "Plano inicial"} de {data(p.publicado_em ?? p.inicio)}
        </Link>
      ))}
    </nav>
  );
}
