import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Award, Calculator, ChevronRight, GraduationCap, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { BannerDaTela } from "@/components/layout/TopoDaTela";
import { ErroCarga } from "@/components/comum/Estados";
import { useAuth } from "@/hooks/useAuth";
import { data } from "@/lib/formato";
import { mesesDoPlano } from "@/lib/hub/plano";
import { minhasTarefas } from "@/lib/hub/andamento";
import { useRotasHub } from "@/lib/hub/rotas";
import { cn } from "@/lib/utils";
import {
  donoDe, mesAtual, useAtualizarTarefa, useDadosEmpresa, useMarcaAtual, usePlanosEmpresa, useResumoEmpresa, useTarefasEmpresa, type Tarefa,
} from "@/components/hub/empresa/dados";
import { BotaoConcluir, EsqueletoCartoes, SeloPrazo, SemAcesso, SemPlano } from "@/components/hub/empresa/Partes";
import { TarefaEmAndamento, useTarefaDoInicio } from "@/components/hub/empresa/TarefaEmAndamento";
import { CartaoParceria, SeloParceria } from "@/components/hub/empresa/Parceria";
import { useAcessoHub } from "@/components/catalogo/dados";
import { useMinhaJornada, type Jornada } from "@/components/hub/jornada/dados";
import { CartoesDoProjeto } from "@/components/hub/projeto/CartoesInicio";
import { AvisoFimDaConsultoria, FimDaConsultoria } from "@/components/acordo/FimDaConsultoria";
import { useMinhaConsultoria } from "@/components/acordo/dados";
import { AnelDados, CartaoJornada, progressoDados } from "@/components/hub/jornada/Jornada";

// Início da empresa cliente (antigo Wise Hub, 11/12/2026).
// Pergunta da tela: "O que fazer esta semana para vender mais?"
// Ordem (31/12/2026): a tarefa que está em Fazendo no quadro, com o vídeo no minuto em que a pessoa parou e o passo a passo; onde o plano está
// (mês e tarefas feitas); objetivos e vendas; as próximas tarefas com concluir rápido; os dados que ainda faltam
// (16/12/2026: a autoavaliação saiu do Início) e os atalhos para Aulas e Ferramentas. Sem plano publicado: o estado de preparo (atualiza sozinho) ou o próximo passo.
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
  const andamento = useTarefaDoInicio();
  const r = resumoQ.data;
  const fim = useMinhaConsultoria().data;
  const rotas = useRotasHub();
  const empresa = r?.empresa ?? dadosQ.data?.nome ?? "a empresa";
  // A conta leva o nome da empresa e é de uma pessoa (migração 100): cumprimenta a pessoa; sem ela, a empresa pelo nome inteiro
  const conta = perfil?.nome ?? "";
  const nome = (perfil as { pessoa_nome?: string | null } | null)?.pessoa_nome?.split(" ")[0]
    ?? (r?.empresa && conta.toLowerCase().includes(r.empresa.toLowerCase()) ? conta : conta.split(" ")[0]);

  const cabecalho = (
    <Cabecalho titulo={nome ? `${saudacao()}, ${nome}` : saudacao()}
      descricao={`O que ${empresa} precisa fazer esta semana para vender mais?`}
      acoes={<SeloParceria marca={marcaQ.data} />} />
  );

  if (fim?.encerrada) return <FimDaConsultoria c={fim} dentro />;
  if (!perfil?.parceiro_id) return <>{cabecalho}<SemAcesso /></>;
  if (resumoQ.isLoading) return <>{cabecalho}<EsqueletoCartoes linhas={3} /></>;
  if (resumoQ.error) return <>{cabecalho}<ErroCarga erro={resumoQ.error} aoTentar={() => resumoQ.refetch()} /></>;
  if (!r) return <>{cabecalho}<SemAcesso /></>;

  // A mesma mensagem para todas as empresas; a cor e o brilho são do parceiro que trouxe a empresa (tokens --faixa-*)
  const banner = (
    <BannerDaTela foto="/banners/inicio.webp" id="inicio-banner" titulo="Reestruture seu time de vendas"
      texto="Cada pessoa com a sua função, uma rotina que se repete e metas com número. O caminho já está dividido em tarefas."
      acao={r.plano ? { rotulo: "Ir para as tarefas", to: rotas.tarefas } : jornada ? { rotulo: "Ver o levantamento", to: "/parceiro/diagnostico" } : { rotulo: "Conhecer as aulas", to: rotas.aulas }} />
  );

  if (!r.plano) {
    return (
      <div className="space-y-6">
        <div>{cabecalho}{banner}</div>
        {jornada ? <CartaoJornada jornada={jornada} />
          : <SemPlano gerando={r.gerando} caminho={dadosQ.data?.caminho} consultor={dadosQ.data?.consultor?.nome} />}
        <CartaoParceria marca={marcaQ.data} />
        <Atalhos aulasFeitas={r.aulas_feitas} aulasTotal={r.aulas_total} className="lg:grid-cols-2" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>{cabecalho}{banner}</div>
      {fim?.perto && <AvisoFimDaConsultoria c={fim} />}
      <TarefaEmAndamento inicio={andamento} />
      <Progresso resumo={r} />
      <CartoesDoProjeto />
      <div className="grid gap-5 lg:grid-cols-12">
        <ProximasTarefas semTarefa={andamento.tarefa?.id} className="lg:col-span-8 lg:self-start" />
        <div className="space-y-5 lg:col-span-4">
          {jornada && <DadosQueFaltam jornada={jornada} />}
          <CartaoParceria marca={marcaQ.data} />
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
  const meses = mesesDoPlano(planosQ.data?.publicado?.conteudo);
  const mes = mesAtual(plano.inicio, undefined, meses);
  const tema = planosQ.data?.publicado?.conteudo?.roteiro?.find((m) => m.mes === mes)?.tema;
  const { total, feitas, atrasadas, semana } = resumo.tarefas;
  const pct = total ? Math.round((feitas / total) * 100) : 0;
  return (
    <section aria-labelledby="progresso-titulo" className="sombra-cartao grid gap-5 rounded-[14px] border border-white/10 bg-card p-5 sm:p-6 md:grid-cols-[1.1fr_1.4fr_1fr] md:items-center md:gap-8">
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted-foreground">Plano de {meses} meses</p>
        <h2 id="progresso-titulo" className="mt-1 font-display text-[2.25rem] font-bold leading-none tracking-[-0.02em] tabular-nums">Mês {mes} <span className="text-muted-foreground">de {meses}</span></h2>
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
        {/* Os meses do plano, para ver onde a empresa está no caminho */}
        <ol className={cn("mt-3 grid gap-1.5", meses > 3 ? "grid-cols-6" : "grid-cols-3")} aria-label="Meses do plano">
          {Array.from({ length: meses }, (_, i) => i + 1).map((m) => (
            <li key={m} aria-current={m === mes ? "step" : undefined}
              className={cn("rounded-[6px] py-1 text-center text-xs font-medium", meses > 3 ? "px-0.5" : "px-2", m === mes ? "bg-primary/10 text-menta-400" : m < mes ? "text-foreground" : "text-muted-foreground")}>
              Mês {m}
            </li>
          ))}
        </ol>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-1 md:gap-2">
        <Numero rotulo="Atrasadas" valor={atrasadas} tom={atrasadas > 0 ? "perigo" : "neutro"} to={`${rotas.tarefas}?status=abertas`} />
        <Numero rotulo="Vencem na semana" valor={semana} tom={semana > 0 ? "alerta" : "neutro"} to={`${rotas.tarefas}?status=abertas`} />
      </div>
    </section>
  );
}

function Numero({ rotulo, valor, tom, to }: { rotulo: string; valor: number; tom: "perigo" | "alerta" | "neutro"; to: string }) {
  return (
    <Link to={to} className="pressionavel flex items-center justify-between gap-3 rounded-[10px] bg-white/[0.04] px-3 py-2 hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="text-xs text-muted-foreground">{rotulo}</span>
      <span className={cn("text-lg font-bold tabular-nums", tom === "perigo" ? "text-red-300" : tom === "alerta" ? "text-warning" : "text-muted-foreground")}>{valor}</span>
    </Link>
  );
}

// ------------------------------------------------------------------ próximas tarefas (o que fazer esta semana)
// A tarefa que já está no alto da tela não se repete aqui. Quem não é a conta principal vê só as próprias e as da empresa toda, como no quadro
function ProximasTarefas({ semTarefa, className }: { semTarefa?: string; className?: string }) {
  const { perfil } = useAuth();
  const tarefasQ = useTarefasEmpresa();
  const mudar = useAtualizarTarefa();
  const rotas = useRotasHub();
  // As concluídas aqui ficam na lista, riscadas, até a pessoa sair da tela (dá para desfazer)
  const [aqui, setAqui] = useState<Set<string>>(new Set());
  const minhas = useMemo(() => (perfil?.is_responsavel_parceiro ? tarefasQ.data ?? [] : minhasTarefas(tarefasQ.data ?? [], perfil?.id)), [tarefasQ.data, perfil]);
  const lista = useMemo(() => {
    const abertas = minhas.filter((t) => t.id !== semTarefa && (t.status !== "feito" || aqui.has(t.id)));
    return [...abertas].sort((a, b) => (a.prazo ?? "9999").localeCompare(b.prazo ?? "9999") || a.ordem - b.ordem).slice(0, 5);
  }, [minhas, aqui, semTarefa]);
  const abertas = minhas.filter((t) => t.status !== "feito").length;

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
            <p className="font-semibold">{abertas ? "Só falta a tarefa do alto da tela" : "Nada pendente por agora"}</p>
            <p className="mt-1 text-sm text-muted-foreground">{abertas ? "Depois dela, todas as tarefas do plano estão feitas." : "Todas as tarefas do plano estão feitas. Que tal criar uma tarefa própria ou rever o plano?"}</p>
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

// ------------------------------------------------------------------ dados que ainda faltam (16/12/2026)
// Toma o lugar da autoavaliação: o cliente não precisa responder nada além do que a Wise pediu no levantamento.
function DadosQueFaltam({ jornada }: { jornada: Jornada }) {
  const { feitos, faltam, total, pct } = progressoDados(jornada);
  if (!total || !faltam) return null;
  return (
    <Link to="/parceiro/diagnostico" aria-labelledby="faltam-titulo"
      className="pressionavel sombra-cartao group flex items-center gap-4 rounded-[14px] border border-warning/50 bg-warning/[0.06] p-5 hover:border-warning focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <AnelDados pct={pct} tamanho={64} />
      <span className="min-w-0 flex-1">
        <span id="faltam-titulo" className="block font-semibold">Faltam {faltam} {faltam === 1 ? "dado" : "dados"} para a Wise</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{feitos} de {total} enviados. Sem eles, o plano continua provisório.</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
    </Link>
  );
}

// ------------------------------------------------------------------ atalhos
function Atalhos({ aulasFeitas, aulasTotal, className }: { aulasFeitas: number; aulasTotal: number; className?: string }) {
  const rotas = useRotasHub();
  const podeSerParceiro = !!useAcessoHub().data?.pode_ser_parceiro;
  const itens = [
    ...(podeSerParceiro ? [{ to: "/parceiro/tornar-se-parceiro", icone: Award, titulo: "Tornar-se parceiro", detalhe: "Indique outras empresas e ganhe com isso" }] : []),
    { to: rotas.aulas, icone: GraduationCap, titulo: "Aulas", detalhe: aulasTotal ? `${aulasFeitas} de ${aulasTotal} concluídas` : "As mesmas das suas tarefas" },
    { to: rotas.ferramentas, icone: Calculator, titulo: "Ferramentas", detalhe: "Calculadoras para o dia a dia" },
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
