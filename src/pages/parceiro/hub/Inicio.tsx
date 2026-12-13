import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Calculator, ChevronRight, GraduationCap, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { useAuth } from "@/hooks/useAuth";
import { NIVEIS, nomePilar } from "@/lib/diagnostico";
import { data } from "@/lib/formato";
import { useRotasHub } from "@/lib/hub/rotas";
import { cn } from "@/lib/utils";
import {
  donoDe, mesAtual, useAtualizarTarefa, useAvaliacoes, useDadosEmpresa, useMarcaAtual, usePlanosEmpresa, useResumoEmpresa, useTarefasEmpresa, type Tarefa,
} from "@/components/hub/empresa/dados";
import { BotaoConcluir, EsqueletoCartoes, MarcaParceiro, SeloPrazo, SemAcesso, SemPlano } from "@/components/hub/empresa/Partes";
import { useAcessoHub } from "@/components/catalogo/dados";
import { useMinhaJornada } from "@/components/hub/jornada/dados";
import { CartaoJornada } from "@/components/hub/jornada/Jornada";

// Início da empresa cliente (antigo Wise Hub, 11/12/2026).
// Pergunta da tela: "O que fazer esta semana para vender mais?"
// Ordem: onde o plano está (mês e tarefas feitas), as próximas tarefas com concluir rápido, o último resultado da Matriz
// e os atalhos para Aulas e Ferramentas. Sem plano publicado: o estado de preparo (atualiza sozinho) ou o próximo passo.
// Cliente do parceiro no diagnóstico (13/12/2026): sem plano, o cartão da jornada (passos e dados que faltam) toma o lugar.

function saudacao() {
  const h = Number(new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hour12: false, timeZone: "America/Sao_Paulo" }).format(new Date()));
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export default function Inicio() {
  const { perfil } = useAuth();
  const dadosQ = useDadosEmpresa();
  const resumoQ = useResumoEmpresa(dadosQ.data?.caminho);
  const marcaQ = useMarcaAtual();
  // Cliente do parceiro (13/12/2026): com diagnóstico em andamento, o Início abre com os passos e o atalho dos dados
  const comJornada = !!useAcessoHub().data?.jornada;
  const jornadaQ = useMinhaJornada(comJornada);
  const jornada = jornadaQ.data;
  const r = resumoQ.data;
  const nome = perfil?.nome?.split(" ")[0];
  const empresa = r?.empresa ?? dadosQ.data?.nome ?? "a empresa";

  const cabecalho = (
    <Cabecalho titulo={nome ? `${saudacao()}, ${nome}` : saudacao()}
      descricao={`O que ${empresa} precisa fazer esta semana para vender mais?`}
      acoes={<MarcaParceiro marca={marcaQ.data} />} />
  );

  if (!perfil?.parceiro_id) return <>{cabecalho}<SemAcesso /></>;
  if (resumoQ.isLoading) return <>{cabecalho}<EsqueletoCartoes linhas={3} /></>;
  if (resumoQ.error) return <>{cabecalho}<ErroCarga erro={resumoQ.error} aoTentar={() => resumoQ.refetch()} /></>;
  if (!r) return <>{cabecalho}<SemAcesso /></>;

  if (!r.plano) {
    return (
      <div className="space-y-6">
        {cabecalho}
        {jornada ? <CartaoJornada jornada={jornada} />
          : <SemPlano gerando={r.gerando} caminho={dadosQ.data?.caminho} consultor={dadosQ.data?.consultor?.nome} />}
        <Atalhos aulasFeitas={r.aulas_feitas} aulasTotal={r.aulas_total} className="lg:grid-cols-2" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {cabecalho}
      <Progresso resumo={r} />
      <div className="grid gap-5 lg:grid-cols-12">
        <ProximasTarefas className="lg:col-span-8" />
        <div className="space-y-5 lg:col-span-4">
          <UltimaMatriz />
          <Atalhos aulasFeitas={r.aulas_feitas} aulasTotal={r.aulas_total} />
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ progresso do plano (número principal)
function Progresso({ resumo }: { resumo: NonNullable<ReturnType<typeof useResumoEmpresa>["data"]> }) {
  const planosQ = usePlanosEmpresa();
  const rotas = useRotasHub();
  const plano = resumo.plano!;
  const mes = mesAtual(plano.inicio);
  const tema = planosQ.data?.publicado?.conteudo?.roteiro?.find((m) => m.mes === mes)?.tema;
  const { total, feitas, atrasadas, semana } = resumo.tarefas;
  const pct = total ? Math.round((feitas / total) * 100) : 0;
  return (
    <section aria-labelledby="progresso-titulo" className="sombra-cartao grid gap-5 rounded-[14px] border border-white/10 bg-card p-5 sm:p-6 md:grid-cols-[1.1fr_1.4fr_1fr] md:items-center md:gap-8">
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted-foreground">Plano de 3 meses</p>
        <h2 id="progresso-titulo" className="mt-1 font-display text-[2.25rem] font-bold leading-none tracking-[-0.02em] tabular-nums">Mês {mes} <span className="text-muted-foreground">de 3</span></h2>
        {tema && <p className="mt-2 truncate text-sm font-medium">{tema}</p>}
        {plano.fim && <p className="mt-0.5 text-xs text-muted-foreground">Vai até {data(plano.fim)}</p>}
      </div>
      <div className="min-w-0">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm"><span className="text-lg font-bold tabular-nums">{feitas}</span> <span className="text-muted-foreground">de {total} tarefas feitas</span></p>
          <span className="text-sm font-semibold tabular-nums text-menta-400">{pct}%</span>
        </div>
        <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Tarefas do plano feitas"
          className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.08]">
          <div className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out motion-reduce:transition-none" style={{ width: `${pct}%` }} />
        </div>
        {/* Os três meses, para ver onde a empresa está no caminho */}
        <ol className="mt-3 grid grid-cols-3 gap-1.5" aria-label="Meses do plano">
          {[1, 2, 3].map((m) => (
            <li key={m} aria-current={m === mes ? "step" : undefined}
              className={cn("rounded-[6px] px-2 py-1 text-center text-xs font-medium", m === mes ? "bg-primary/10 text-menta-400" : m < mes ? "text-foreground" : "text-muted-foreground")}>
              Mês {m}
            </li>
          ))}
        </ol>
      </div>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-1 md:gap-2">
        <Numero rotulo="Atrasadas" valor={atrasadas} tom={atrasadas > 0 ? "perigo" : "neutro"} to={`${rotas.tarefas}?status=abertas`} />
        <Numero rotulo="Vencem na semana" valor={semana} tom={semana > 0 ? "alerta" : "neutro"} to={`${rotas.tarefas}?status=abertas`} />
      </dl>
    </section>
  );
}

function Numero({ rotulo, valor, tom, to }: { rotulo: string; valor: number; tom: "perigo" | "alerta" | "neutro"; to: string }) {
  return (
    <Link to={to} className="pressionavel flex items-center justify-between gap-3 rounded-[10px] bg-white/[0.04] px-3 py-2 hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className={cn("text-lg font-bold tabular-nums", tom === "perigo" ? "text-red-300" : tom === "alerta" ? "text-warning" : "text-muted-foreground")}>{valor}</dd>
    </Link>
  );
}

// ------------------------------------------------------------------ próximas tarefas (o que fazer esta semana)
function ProximasTarefas({ className }: { className?: string }) {
  const tarefasQ = useTarefasEmpresa();
  const mudar = useAtualizarTarefa();
  const rotas = useRotasHub();
  // As concluídas aqui ficam na lista, riscadas, até a pessoa sair da tela (dá para desfazer)
  const [aqui, setAqui] = useState<Set<string>>(new Set());
  const lista = useMemo(() => {
    const abertas = (tarefasQ.data ?? []).filter((t) => t.status !== "feito" || aqui.has(t.id));
    return [...abertas].sort((a, b) => (a.prazo ?? "9999").localeCompare(b.prazo ?? "9999") || a.ordem - b.ordem).slice(0, 5);
  }, [tarefasQ.data, aqui]);
  const abertas = (tarefasQ.data ?? []).filter((t) => t.status !== "feito").length;

  function concluir(t: Tarefa, feito: boolean) {
    setAqui((s) => new Set(s).add(t.id));
    mudar.mutate({ id: t.id, mudanca: { status: feito ? "feito" : "a_fazer" } });
    if (feito) toast.success("Tarefa concluída.", { action: { label: "Desfazer", onClick: () => mudar.mutate({ id: t.id, mudanca: { status: t.status } }) } });
  }

  return (
    <section aria-labelledby="proximas-titulo" className={cn("sombra-cartao rounded-[14px] border border-white/10 bg-card", className)}>
      <header className="flex items-center justify-between gap-3 px-5 pb-2 pt-4">
        <h2 id="proximas-titulo" className="text-[1.0625rem] font-semibold">Próximas tarefas</h2>
        <Link to={rotas.tarefas} className="inline-flex items-center gap-1 rounded-[6px] text-sm font-medium text-menta-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Ver todas{abertas > 5 ? ` (${abertas})` : ""}<ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </header>
      {tarefasQ.isLoading ? <div className="p-5 pt-2"><EsqueletoCartoes linhas={3} className="[&>div]:h-12" /></div>
        : tarefasQ.error ? <div className="p-5 pt-2"><ErroCarga erro={tarefasQ.error} aoTentar={() => tarefasQ.refetch()} /></div>
        : lista.length === 0 ? (
          <div className="px-5 pb-5 pt-2">
            <p className="font-semibold">Nada pendente por agora</p>
            <p className="mt-1 text-sm text-muted-foreground">Todas as tarefas do plano estão feitas. Que tal criar uma tarefa própria ou rever o plano?</p>
          </div>
        ) : (
          <ul className="divide-y divide-white/10 px-2 pb-2">
            {lista.map((t) => {
              const dono = donoDe(t);
              const feita = t.status === "feito";
              return (
                <li key={t.id} className="flex items-start gap-3 rounded-[10px] px-3 py-3">
                  <BotaoConcluir t={t} aoMudar={(f) => concluir(t, f)} className="mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <Link to={`${rotas.tarefas}?tarefa=${t.id}`}
                      className={cn("block rounded-[4px] text-[0.9375rem] font-medium leading-snug [overflow-wrap:anywhere] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        feita && "text-muted-foreground line-through")}>
                      {t.titulo}
                    </Link>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <SeloPrazo t={t} />
                      <span className={cn("text-xs", dono ? "text-muted-foreground" : "text-warning")}>{dono ?? "Sem responsável"}</span>
                      {t.sugestao?.passos?.length ? <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Sparkles className="h-3.5 w-3.5 text-menta-400" aria-hidden />Tem passo a passo</span> : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
    </section>
  );
}

// ------------------------------------------------------------------ último resultado da Matriz 5x5
function UltimaMatriz() {
  const avQ = useAvaliacoes();
  const rotas = useRotasHub();
  const ultima = avQ.data?.[avQ.data.length - 1];
  return (
    <section aria-labelledby="matriz-titulo" className="sombra-cartao rounded-[14px] border border-white/10 bg-card p-5">
      <h2 id="matriz-titulo" className="text-xs font-medium text-muted-foreground">Autoavaliação comercial</h2>
      {avQ.isLoading ? <div className="mt-3 h-16 animate-pulse rounded-[10px] bg-muted motion-reduce:animate-none" />
        : avQ.error ? <div className="mt-3"><ErroCarga erro={avQ.error} aoTentar={() => avQ.refetch()} /></div>
        : !ultima ? (
          <>
            <p className="mt-2 font-semibold">Ainda sem autoavaliação</p>
            <p className="mt-1 text-sm text-muted-foreground">São 25 afirmações rápidas que mostram onde o comercial está mais frágil.</p>
            <Link to={rotas.empresa} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-menta-400 hover:underline">Responder agora <ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </>
        ) : (
          <>
            <p className="mt-2 flex items-baseline gap-2">
              <span className="font-display text-[2.25rem] font-bold leading-none tabular-nums">{ultima.resultado.percentual}%</span>
              <span className="text-sm font-semibold">{NIVEIS[ultima.resultado.nivel]?.nome ?? ultima.resultado.nivel}</span>
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Pilar mais frágil: <span className="font-medium text-foreground">{nomePilar(ultima.resultado.pilar_mais_fragil)}</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Respondida em {data(ultima.created_at)}</p>
            <Link to={rotas.empresa} className="mt-3 inline-flex items-center gap-1 rounded-[4px] text-sm font-medium text-menta-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              Ver a evolução <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </>
        )}
    </section>
  );
}

// ------------------------------------------------------------------ atalhos
function Atalhos({ aulasFeitas, aulasTotal, className }: { aulasFeitas: number; aulasTotal: number; className?: string }) {
  const rotas = useRotasHub();
  const itens = [
    { to: rotas.aulas, icone: GraduationCap, titulo: "Aulas", detalhe: aulasTotal ? `${aulasFeitas} de ${aulasTotal} aulas concluídas` : "Aulas curtas ligadas ao plano" },
    { to: rotas.ferramentas, icone: Calculator, titulo: "Ferramentas", detalhe: "Calculadoras e autoavaliações rápidas" },
  ];
  return (
    <nav aria-label="Atalhos" className={cn("grid gap-3 sm:grid-cols-2 lg:grid-cols-1", className)}>
      {itens.map((i) => (
        <Link key={i.to} to={i.to}
          className="pressionavel sombra-cartao group flex items-center gap-3 rounded-[14px] border border-white/10 bg-card p-4 hover:border-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-white/[0.06]"><i.icone className="h-5 w-5" aria-hidden /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{i.titulo}</span>
            <span className="block text-sm text-muted-foreground">{i.detalhe}</span>
          </span>
          <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
        </Link>
      ))}
    </nav>
  );
}
