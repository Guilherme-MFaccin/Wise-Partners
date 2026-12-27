import { ProjetoDaEmpresa } from "@/components/hub/projeto/ProjetoDaEmpresa";
import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, Building2, Check, CircleAlert, HelpCircle, Loader2, RefreshCw, Send, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { CLASSE_CARD } from "@/components/painel/Blocos";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { data as dataCurta, dataHora } from "@/lib/formato";
import type { Conferencia, PlanoConteudo, PlanoEmpresa } from "@/lib/hub/plano";
import { cn } from "@/lib/utils";
import { Acompanhamentos } from "./Acompanhamentos";
import {
  useDiagnosticoLead, useGerarPlano, usePlanoDoLead, usePublicarPlano, useRoteiroDoDiagnostico, useSalvarConteudoPlano, useTarefasDoPlano,
} from "./dados";
import { EditorPlano } from "./EditorPlano";
import { calcularProgresso } from "./progresso";
import { avisosAcompanhamento } from "./regras";

// Aba Plano do lead Wise (11/12/2026): gerar com a IA, acompanhar a geração, revisar o rascunho, publicar para a empresa
// e, depois, mandar as mensagens de acompanhamento pelo grupo. Responde "o plano desta empresa está pronto e andando?".
export function AbaPlano({ indicacaoId, cliente, grupo, irParaDiagnostico, aoLigarGrupo }: {
  indicacaoId: string;
  cliente: string;
  grupo: { nome: string | null } | null | undefined;
  irParaDiagnostico: () => void;
  aoLigarGrupo?: () => void;
}) {
  const plano = usePlanoDoLead(indicacaoId);
  const gerar = useGerarPlano(indicacaoId);

  if (plano.isLoading) return <Carregando texto="Carregando o plano" />;
  if (plano.error) return <ErroCarga erro={plano.error} aoTentar={() => plano.refetch()} />;
  const p = plano.data;

  const pedirGeracao = () => gerar.mutate(undefined, {
    onSuccess: () => toast.success("A IA começou. Primeiro confere os dados, depois escreve o plano. Pode levar alguns minutos."),
  });

  if (!p) return <SemPlano indicacaoId={indicacaoId} gerando={gerar.isPending} aoGerar={pedirGeracao} irParaDiagnostico={irParaDiagnostico} />;
  if (p.situacao === "gerando") return <Gerando plano={p} />;
  if (p.situacao === "erro") {
    return (
      <section role="alert" className={cn(CLASSE_CARD, "space-y-3 border-destructive/40 p-5")}>
        <div className="flex items-start gap-3">
          <CircleAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
          <div className="min-w-0">
            <h2 className="font-semibold">A IA não conseguiu gerar o plano</h2>
            <p className="mt-1 text-sm text-muted-foreground">{p.erro || "A geração parou sem dizer o motivo."} O diagnóstico continua salvo.</p>
            {p.gerado_em && <p className="mt-1 text-xs text-muted-foreground">Tentativa de {dataHora(p.gerado_em)}</p>}
          </div>
        </div>
        <Button onClick={pedirGeracao} disabled={gerar.isPending}>
          {gerar.isPending ? <Loader2 className="animate-spin" /> : <RefreshCw />} Tentar de novo
        </Button>
      </section>
    );
  }
  if (p.situacao === "publicado") return <Publicado plano={p} cliente={cliente} grupo={grupo} aoLigarGrupo={aoLigarGrupo} />;
  return <Rascunho key={p.id} plano={p} indicacaoId={indicacaoId} cliente={cliente} aoGerar={pedirGeracao} gerando={gerar.isPending} irParaDiagnostico={irParaDiagnostico} />;
}

function SemPlano({ indicacaoId, gerando, aoGerar, irParaDiagnostico }: { indicacaoId: string; gerando: boolean; aoGerar: () => void; irParaDiagnostico: () => void }) {
  const diag = useDiagnosticoLead(indicacaoId);
  const roteiro = useRoteiroDoDiagnostico(diag.data?.roteiro_versao, !diag.isLoading);
  const prog = roteiro.data && diag.data ? calcularProgresso(roteiro.data.conteudo, diag.data) : null;
  const pronto = !!prog && prog.essenciaisFeitos === prog.essenciais;
  return (
    <section className={cn(CLASSE_CARD, "p-5")} aria-labelledby="sem-plano-titulo">
      <div className="flex items-start gap-3">
        <Sparkles className="mt-0.5 size-5 shrink-0 text-menta-400" aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 id="sem-plano-titulo" className="font-semibold">Ainda não há plano</h2>
          <p className="mt-1 max-w-[68ch] text-sm text-muted-foreground">
            A IA lê o diagnóstico (respostas, Matriz 5x5, dados recebidos e transcrição), confere se falta algo essencial e escreve o plano de 3 meses.
            Você revisa e só então publica para a empresa.
          </p>
          <div className="mt-4 rounded-[10px] bg-muted/60 p-3 text-sm">
            {diag.isLoading || roteiro.isLoading ? <span className="text-muted-foreground">Conferindo o diagnóstico...</span>
              : !diag.data ? <span>O diagnóstico ainda não foi registrado. A IA vai parar na conferência.</span>
              : prog ? (
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className={cn("flex items-center gap-1 font-medium", pronto ? "text-menta-400" : "text-warning")}>
                    {pronto ? <Check className="size-4" aria-hidden /> : <AlertTriangle className="size-4" aria-hidden />}
                    Essencial: {prog.essenciaisFeitos} de {prog.essenciais}
                  </span>
                  <span className="text-muted-foreground">{diag.data.transcricao?.trim() ? "Transcrição colada" : "Sem transcrição"}</span>
                </span>
              ) : <span className="text-muted-foreground">Não deu para conferir o diagnóstico agora.</span>}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={aoGerar} disabled={gerando}>{gerando ? <Loader2 className="animate-spin" /> : <Sparkles />} Gerar plano com a IA</Button>
            {!pronto && <Button variant="outline" onClick={irParaDiagnostico}>Completar o diagnóstico</Button>}
          </div>
        </div>
      </div>
    </section>
  );
}

function Gerando({ plano }: { plano: PlanoEmpresa }) {
  const etapas = [
    { id: "conferencia", rotulo: "Conferindo os dados do diagnóstico" },
    { id: "plano", rotulo: "Escrevendo o plano de 3 meses" },
  ];
  const atual = plano.etapa_ia === "plano" ? 1 : 0;
  return (
    <section className={cn(CLASSE_CARD, "p-5")} aria-labelledby="gerando-titulo" aria-busy="true">
      <h2 id="gerando-titulo" className="font-semibold">A IA está trabalhando no plano</h2>
      <p className="mt-1 text-sm text-muted-foreground">Pode sair desta tela. A geração continua e o rascunho aparece aqui quando terminar.</p>
      <ol className="mt-4 space-y-3" role="status" aria-live="polite">
        {etapas.map((e, i) => (
          <li key={e.id} className="flex items-center gap-3 text-sm">
            <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full",
              i < atual ? "bg-menta-500 text-primary-foreground" : i === atual ? "bg-menta-500/15 text-menta-400" : "bg-white/10 text-muted-foreground")}>
              {i < atual ? <Check className="size-3.5" aria-hidden /> : i === atual ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <span className="text-xs">{i + 1}</span>}
            </span>
            <span className={i > atual ? "text-muted-foreground" : "font-medium"}>{e.rotulo}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs text-muted-foreground">Pedido em {dataHora(plano.created_at)}. A tela confere a cada 4 segundos.</p>
    </section>
  );
}

function ConferenciaCard({ c }: { c: Conferencia }) {
  const faltando = c.faltando_obrigatorio ?? [];
  const ausentes = c.dados_ausentes ?? [];
  const perguntas = c.perguntas_ao_consultor ?? [];
  const limpo = !faltando.length && !ausentes.length && !perguntas.length;
  return (
    <section className={cn(CLASSE_CARD, "p-4")} aria-labelledby="conf-titulo">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="conf-titulo" className="font-semibold">Conferência dos dados</h2>
        {c.pode_produzir ? <Pilula tom="menta">Dados suficientes</Pilula> : <Pilula tom="perigo">Faltam dados essenciais</Pilula>}
      </header>
      {limpo && <p className="mt-2 text-sm text-muted-foreground">A IA não encontrou lacunas no diagnóstico.</p>}
      <div className="mt-3 grid gap-4 md:grid-cols-3">
        {faltando.length > 0 && (
          <div>
            <h3 className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-destructive"><CircleAlert className="size-4" aria-hidden />O que falta</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm">{faltando.map((f) => <li key={f}>{f}</li>)}</ul>
          </div>
        )}
        {ausentes.length > 0 && (
          <div>
            <h3 className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-warning"><AlertTriangle className="size-4" aria-hidden />Alertas</h3>
            <ul className="space-y-1.5 text-sm">
              {ausentes.map((d, i) => (
                <li key={i}>
                  <span className="font-medium">{d.dado}</span>
                  {d.efeito && <span className="text-muted-foreground">: {d.efeito}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
        {perguntas.length > 0 && (
          <div>
            <h3 className="mb-1.5 flex items-center gap-1.5 text-sm font-medium"><HelpCircle className="size-4" aria-hidden />Perguntas para você</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm">{perguntas.map((q) => <li key={q}>{q}</li>)}</ul>
          </div>
        )}
      </div>
    </section>
  );
}

function Rascunho({ plano: p, indicacaoId, cliente, aoGerar, gerando, irParaDiagnostico }: {
  plano: PlanoEmpresa; indicacaoId: string; cliente: string; aoGerar: () => void; gerando: boolean; irParaDiagnostico: () => void;
}) {
  const [conteudo, setConteudo] = useState<PlanoConteudo | null>(() => (p.conteudo ? structuredClone(p.conteudo) : null));
  const [sujo, setSujo] = useState(false);
  const [dialogo, setDialogo] = useState<"publicar" | "gerar" | null>(null);
  const salvar = useSalvarConteudoPlano(indicacaoId);
  const publicar = usePublicarPlano(indicacaoId);

  const alterar = (fn: (c: PlanoConteudo) => void) => {
    setConteudo((prev) => { if (!prev) return prev; const n = structuredClone(prev); fn(n); return n; });
    setSujo(true);
  };

  const acoes = (conteudo?.roteiro ?? []).reduce((s, m) => s + m.frentes.reduce((t, f) => t + f.acoes.length, 0), 0);
  const semTitulo = (conteudo?.roteiro ?? []).some((m) => m.frentes.some((f) => f.acoes.some((a) => !a.titulo.trim())));
  const mensagens = (conteudo?.acompanhamento ?? []).filter((a) => a.quando && a.mensagem?.trim()).length;
  const avisosMsg = avisosAcompanhamento((conteudo?.acompanhamento ?? []).map((a) => a.quando));
  const podePublicar = !!conteudo?.roteiro?.length && acoes > 0 && !semTitulo;

  async function salvarAgora() {
    if (!conteudo) return;
    await salvar.mutateAsync({ planoId: p.id, conteudo });
    setSujo(false);
  }

  return (
    <div className="space-y-4 pb-20">
      <section className={cn(CLASSE_CARD, "flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between")} aria-label="Situação do plano">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Pilula tom="info">Rascunho</Pilula>
            <span className="text-sm text-muted-foreground">
              {p.feito_por === "consultor" ? "Revisado por você" : "Escrito pela IA"}{p.gerado_em ? ` em ${dataHora(p.gerado_em)}` : ""}
            </span>
          </div>
          {conteudo && <p className="mt-1 text-sm text-muted-foreground">{acoes} {acoes === 1 ? "ação vira tarefa" : "ações viram tarefas"} da empresa, {mensagens} {mensagens === 1 ? "mensagem" : "mensagens"} de acompanhamento.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setDialogo("gerar")} disabled={gerando}><RefreshCw /> Gerar de novo</Button>
          {conteudo && <Button onClick={() => setDialogo("publicar")} disabled={!podePublicar || publicar.isPending}><Send /> Publicar para a empresa</Button>}
        </div>
      </section>

      {p.conferencia && <ConferenciaCard c={p.conferencia} />}

      {conteudo ? (
        <>
          {semTitulo && <p role="status" className="rounded-[10px] bg-warning/10 p-3 text-sm">Há ação sem título. Preencha ou remova para publicar.</p>}
          <EditorPlano conteudo={conteudo} alterar={alterar} />
        </>
      ) : (
        <section className={cn(CLASSE_CARD, "p-5")}>
          <h2 className="font-semibold">A IA parou na conferência</h2>
          <p className="mt-1 max-w-[68ch] text-sm text-muted-foreground">Faltam dados essenciais para escrever um plano confiável. Complete o diagnóstico com o que está acima e gere de novo.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" onClick={irParaDiagnostico}>Abrir o diagnóstico <ArrowRight /></Button>
          </div>
        </section>
      )}

      {sujo && (
        <div className="sticky bottom-[calc(var(--barra-app,0px)+1rem)] z-10 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-white/10 bg-card/90 p-3 sombra-flutuante backdrop-blur-xl">
          <span className="text-sm font-medium">Alterações não salvas</span>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => { setConteudo(p.conteudo ? structuredClone(p.conteudo) : null); setSujo(false); }} disabled={salvar.isPending}>Descartar</Button>
            <Button onClick={() => salvarAgora().then(() => toast.success("Plano salvo.")).catch(() => undefined)} disabled={salvar.isPending}>
              {salvar.isPending && <Loader2 className="animate-spin" />} Salvar
            </Button>
          </div>
        </div>
      )}

      <AlertDialog open={dialogo === "gerar"} onOpenChange={(v) => !v && setDialogo(null)}>
        <AlertDialogContent className="w-[calc(100vw-1rem)] rounded-[14px]">
          <AlertDialogHeader>
            <AlertDialogTitle>Gerar o plano de novo?</AlertDialogTitle>
            <AlertDialogDescription>
              A IA confere o diagnóstico de novo e escreve outro rascunho, que substitui este. {sujo || p.feito_por === "consultor" ? "As suas edições neste rascunho se perdem." : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setDialogo(null); aoGerar(); }}><RefreshCw /> Gerar de novo</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={dialogo === "publicar"} onOpenChange={(v) => !v && !publicar.isPending && setDialogo(null)}>
        <AlertDialogContent className="w-[calc(100vw-1rem)] rounded-[14px]">
          <AlertDialogHeader>
            <AlertDialogTitle>Publicar o plano para {cliente}?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>Ao publicar:</p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>a empresa ganha a área no portal (a conta é criada se ainda não existe);</li>
                  <li>{acoes} {acoes === 1 ? "ação vira tarefa" : "ações viram tarefas"} da empresa, com dono, prazo e esforço;</li>
                  <li>{mensagens} {mensagens === 1 ? "mensagem de acompanhamento fica agendada" : "mensagens de acompanhamento ficam agendadas"}, cada uma com uma tarefa sua na data;</li>
                  <li>a reavaliação do mês 3 entra na sua lista.</li>
                </ul>
                {avisosMsg.length > 0 && <p className="rounded-[10px] bg-warning/10 p-2 text-foreground">{avisosMsg[0]}</p>}
                {sujo && <p>As alterações não salvas são salvas antes.</p>}
                <p>Depois de publicado, o plano não volta a ser rascunho.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel disabled={publicar.isPending || salvar.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={publicar.isPending || salvar.isPending} onClick={async (e) => {
              e.preventDefault();
              try {
                if (sujo) await salvarAgora();
                await publicar.mutateAsync(p.id);
                toast.success(`Plano publicado. ${cliente} já vê as tarefas no portal.`);
                setDialogo(null);
              } catch { /* o erro já aparece no aviso */ }
            }}>
              {publicar.isPending || salvar.isPending ? <Loader2 className="animate-spin" /> : <Send />} Publicar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Publicado({ plano: p, cliente, grupo, aoLigarGrupo }: { plano: PlanoEmpresa; cliente: string; grupo: { nome: string | null } | null | undefined; aoLigarGrupo?: () => void }) {
  const tarefas = useTarefasDoPlano(p.id);
  const lista = tarefas.data ?? [];
  const feitas = lista.filter((t) => t.status === "feito").length;
  const pct = lista.length ? Math.round((feitas / lista.length) * 100) : 0;
  const c = p.conteudo ?? {};
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 space-y-4 lg:order-2">
        <section className={cn(CLASSE_CARD, "space-y-3 p-4")} aria-labelledby="pub-titulo">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="pub-titulo" className="font-semibold">Plano publicado</h2>
            <Pilula tom="menta">Na área da empresa</Pilula>
          </header>
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Publicado em</dt><dd className="tabular-nums">{dataCurta(p.publicado_em)}</dd></div>
            {p.inicio && p.fim && <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Período</dt><dd className="tabular-nums">{dataCurta(p.inicio)} a {dataCurta(p.fim)}</dd></div>}
          </dl>
          <div>
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-muted-foreground">Tarefas feitas pela empresa</span>
              {tarefas.isLoading ? <span className="text-muted-foreground">...</span>
                : tarefas.error ? <span className="text-destructive">Não carregou</span>
                : <span className="font-semibold tabular-nums">{feitas} de {lista.length}</span>}
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Tarefas feitas">
              <div className="h-full rounded-full bg-menta-500" style={{ width: `${pct}%` }} />
            </div>
          </div>
          {p.parceiro_id && (
            <Button asChild variant="outline" className="w-full">
              <Link to={`/app/parceiros/${p.parceiro_id}`}><Building2 /> Abrir {cliente}</Link>
            </Button>
          )}
        </section>
        {(c.sumario_executivo?.tese || c.roteiro?.length) && (
          <section className={cn(CLASSE_CARD, "space-y-3 p-4")} aria-labelledby="resumo-plano-titulo">
            <h2 id="resumo-plano-titulo" className="font-semibold">Resumo</h2>
            {c.sumario_executivo?.tese && <p className="text-sm">{c.sumario_executivo.tese}</p>}
            {!!c.roteiro?.length && (
              <ol className="space-y-1.5 text-sm">
                {c.roteiro.map((m) => (
                  <li key={m.mes} className="flex gap-2">
                    <span className="w-14 shrink-0 text-muted-foreground">Mês {m.mes}</span>
                    <span className="min-w-0">{m.tema ?? m.objetivo_de_negocio ?? ""}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}
      </div>
      <div className="min-w-0 lg:order-1">
        <Acompanhamentos planoId={p.id} grupo={grupo} aoLigarGrupo={aoLigarGrupo} />
      </div>
      {p.parceiro_id && <div className="min-w-0 lg:order-3 lg:col-span-2"><ProjetoDaEmpresa empresa={p.parceiro_id} nome={cliente} /></div>}
    </div>
  );
}
