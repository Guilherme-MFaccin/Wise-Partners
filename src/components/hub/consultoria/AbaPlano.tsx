import { useState, type ComponentProps } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, Check, CircleAlert, ClipboardPaste, HelpCircle, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Carregando, ErroCarga } from "@/components/comum/Estados";
import { Pilula } from "@/components/comum/Selos";
import { CLASSE_CARD } from "@/components/painel/Blocos";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Folha } from "@/components/kit/Folha";
import { data as dataCurta, dataHora } from "@/lib/formato";
import type { Conferencia, PlanoEmpresa } from "@/lib/hub/plano";
import { cn } from "@/lib/utils";
import {
  useDiagnosticoLead, useGerarPlano, useJaPublicou, usePlanoDoLead, usePublicarPlano, useSalvarConteudoPlano,
} from "./dados";
import { EditorPlano } from "./EditorPlano";
import { EscreverPlano } from "./EscreverPlano";
import type { ConteudoComObjetivos } from "./planoClaude";
import { avisosAcompanhamento } from "./regras";

// O plano em preparo (01/2027): escrever no Claude, colar aqui, revisar o rascunho e publicar para a empresa. Publicado, ele mora em Consultoria.
// A geração pela IA do portal segue pronta, mas só aparece com a configuração plano_com_ia ligada (EscreverPlano).
export function AbaPlano({ indicacaoId, cliente, indicadoPor = null, irParaDiagnostico }: {
  indicacaoId: string;
  cliente: string;
  indicadoPor?: string | null;
  irParaDiagnostico: () => void;
}) {
  const plano = usePlanoDoLead(indicacaoId);
  const gerar = useGerarPlano(indicacaoId);

  if (plano.isLoading) return <Carregando texto="Carregando o plano" />;
  if (plano.error) return <ErroCarga erro={plano.error} aoTentar={() => plano.refetch()} />;
  const p = plano.data;

  const pedirGeracao = () => gerar.mutate(undefined, {
    onSuccess: () => toast.success("A IA começou. Primeiro confere os dados, depois escreve o plano. Pode levar alguns minutos."),
  });

  const escrever = { indicacaoId, cliente, indicadoPor, irParaDiagnostico, aoGerar: pedirGeracao, gerando: gerar.isPending };
  if (!p) return <EscreverPlano {...escrever} />;
  if (p.situacao === "gerando") return <Gerando plano={p} />;
  if (p.situacao === "erro") {
    return (
      <div className="space-y-5">
        <p role="alert" className="rounded-[18px] border border-destructive/40 p-5 text-[0.9375rem] leading-relaxed">
          <strong className="font-semibold">A IA não conseguiu escrever o plano.</strong> {p.erro || "Ela parou sem dizer o motivo."} O diagnóstico continua salvo.
        </p>
        <EscreverPlano {...escrever} />
      </div>
    );
  }
  if (p.situacao === "publicado") return <Publicado plano={p} cliente={cliente} />;
  return <Rascunho key={p.id} plano={p} escrever={escrever} />;
}

function Gerando({ plano }: { plano: PlanoEmpresa }) {
  const etapas = [
    { id: "conferencia", rotulo: "Conferindo os dados do diagnóstico" },
    { id: "plano", rotulo: "Escrevendo o plano" },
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

function Rascunho({ plano: p, escrever }: { plano: PlanoEmpresa; escrever: ComponentProps<typeof EscreverPlano> }) {
  const { indicacaoId, cliente, irParaDiagnostico } = escrever;
  const diag = useDiagnosticoLead(indicacaoId);
  const ja = useJaPublicou(indicacaoId);
  const falta = diag.isSuccess && !diag.data?.concluido_em && ja.data === false;
  const [conteudo, setConteudo] = useState<ConteudoComObjetivos | null>(() => (p.conteudo ? structuredClone(p.conteudo) : null));
  const [sujo, setSujo] = useState(false);
  const [dialogo, setDialogo] = useState<"publicar" | "colar" | null>(null);
  const salvar = useSalvarConteudoPlano(indicacaoId);
  const publicar = usePublicarPlano(indicacaoId);

  const alterar = (fn: (c: ConteudoComObjetivos) => void) => {
    setConteudo((prev) => { if (!prev) return prev; const n = structuredClone(prev); fn(n); return n; });
    setSujo(true);
  };

  const acoes = (conteudo?.roteiro ?? []).reduce((s, m) => s + m.frentes.reduce((t, f) => t + f.acoes.length, 0), 0);
  const semTitulo = (conteudo?.roteiro ?? []).some((m) => m.frentes.some((f) => f.acoes.some((a) => !a.titulo.trim())));
  const mensagens = (conteudo?.acompanhamento ?? []).filter((a) => a.quando && a.mensagem?.trim()).length;
  const avisosMsg = avisosAcompanhamento((conteudo?.acompanhamento ?? []).map((a) => a.quando));
  const podePublicar = !!conteudo?.roteiro?.length && acoes > 0 && !semTitulo && !falta;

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
              {p.feito_por === "consultor" ? "Colado ou revisado pelo time" : "Escrito pela IA"}{p.gerado_em ? ` em ${dataHora(p.gerado_em)}` : ""}
            </span>
          </div>
          {conteudo && <p className="mt-1 text-sm text-muted-foreground">{acoes} {acoes === 1 ? "ação vira tarefa" : "ações viram tarefas"} da empresa, {mensagens} {mensagens === 1 ? "mensagem" : "mensagens"} de acompanhamento.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {conteudo && <Button variant="outline" className="h-11" onClick={() => setDialogo("colar")}><ClipboardPaste aria-hidden /> Trocar o plano</Button>}
          {conteudo && <Button className="h-11" onClick={() => setDialogo("publicar")} disabled={!podePublicar || publicar.isPending}><Send /> Publicar para a empresa</Button>}
        </div>
      </section>

      {falta && conteudo && (
        <div className="flex flex-col gap-3 rounded-[18px] border border-warning/50 bg-warning/10 p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-[62ch] text-[0.9375rem] leading-relaxed"><strong className="font-semibold">Falta concluir o diagnóstico.</strong> O plano é publicado depois do acordo aceito e das 25 notas da Matriz.</p>
          <Button variant="outline" className="h-11 shrink-0" onClick={irParaDiagnostico}>Abrir o diagnóstico</Button>
        </div>
      )}
      {p.conferencia && <ConferenciaCard c={p.conferencia} />}

      {conteudo ? (
        <>
          {semTitulo && <p role="status" className="rounded-[10px] bg-warning/10 p-3 text-sm">Há ação sem título. Preencha ou remova para publicar.</p>}
          <EditorPlano conteudo={conteudo} alterar={alterar} />
        </>
      ) : (
        <EscreverPlano {...escrever} />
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

      <Dialog open={dialogo === "colar"} onOpenChange={(v) => !v && setDialogo(null)}>
        <Folha className="sm:max-w-4xl">
          <DialogHeader className="text-left">
            <DialogTitle>Trocar o plano</DialogTitle>
            <DialogDescription>O plano que você colar entra no lugar deste rascunho. O que foi mudado aqui se perde.</DialogDescription>
          </DialogHeader>
          <EscreverPlano {...escrever} aoGerar={() => { setDialogo(null); escrever.aoGerar(); }} aoColar={() => setDialogo(null)} />
        </Folha>
      </Dialog>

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
                  <li>o acesso ao portal vale por 6 meses, com tarefas nos 3 primeiros;</li>
                  <li>{mensagens} {mensagens === 1 ? "mensagem de acompanhamento fica agendada" : "mensagens de acompanhamento ficam agendadas"}, com uma tarefa sua por vez.</li>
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

// Publicado, o plano mora em Consultoria. Aqui fica só o caminho até lá
function Publicado({ plano: p, cliente }: { plano: PlanoEmpresa; cliente: string }) {
  return (
    <section className={cn(CLASSE_CARD, "p-5")} aria-labelledby="pub-titulo">
      <h2 id="pub-titulo" className="font-semibold">O plano está publicado</h2>
      <p className="mt-1 text-sm text-muted-foreground">{cliente} vê o plano no portal desde {dataCurta(p.publicado_em)}.</p>
      {p.parceiro_id && <Button asChild className="mt-4"><Link to={`/app/hub/empresas/${p.parceiro_id}`}>Acompanhar em Consultoria <ArrowRight /></Link></Button>}
    </section>
  );
}
