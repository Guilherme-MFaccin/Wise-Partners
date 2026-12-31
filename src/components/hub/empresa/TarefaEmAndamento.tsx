import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronRight, Loader2, Play } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { semTravessao } from "@/lib/formato";
import { aulaAtual, tarefaDoInicio } from "@/lib/hub/andamento";
import { useRotasHub } from "@/lib/hub/rotas";
import { videoVisto } from "@/lib/hub/video";
import { cn } from "@/lib/utils";
import { duracao, mapaProgresso, useConteudos, useProgresso, useTrilhas, type Conteudo } from "@/components/hub/formacao/dados";
import { Reprodutor } from "@/components/hub/formacao/Reprodutor";
import { donoDe, useAtualizarTarefa, useTarefasEmpresa, type Tarefa } from "./dados";
import { SeloPrazo } from "./Partes";
import { TRILHA_IMERSAO } from "./RelatorioPlano";

// A primeira coisa do Início (31/12/2026): a tarefa que está em Fazendo no quadro, com o vídeo dela no minuto em que a pessoa parou, a
// explicação e o passo a passo. Sem nenhuma em Fazendo, a próxima do plano, com o botão para começar. Tudo feito: o bloco não aparece.

/** A tarefa que abre o Início, a mesma conta para o bloco e para a lista de próximas tarefas */
export function useTarefaDoInicio() {
  const { perfil } = useAuth();
  const tarefasQ = useTarefasEmpresa();
  const progressoQ = useProgresso();
  const [escolhida, escolher] = useState<string | null>(null);
  const progresso = useMemo(() => mapaProgresso(progressoQ.data), [progressoQ.data]);
  const { fazendo, proxima } = useMemo(() => tarefaDoInicio(tarefasQ.data ?? [], perfil?.id, (t) => (t.conteudo_id ? progresso.get(t.conteudo_id)?.assistido_em : null)),
    [tarefasQ.data, perfil?.id, progresso]);
  const tarefa = fazendo.find((t) => t.id === escolhida) ?? fazendo[0] ?? proxima;
  return {
    // Sem o progresso, o vídeo não saberia onde abrir. Se só ele falhar, o vídeo abre do começo
    carregando: tarefasQ.isLoading || progressoQ.isLoading,
    acompanha: progressoQ.isSuccess, tarefa, progresso, escolher,
    outras: fazendo.filter((t) => t.id !== tarefa?.id),
  };
}

function useAulas(t: Tarefa | null) {
  const conteudosQ = useConteudos();
  const trilhasQ = useTrilhas();
  const varias = !t?.conteudo_id && t?.aula_codigo === "IMS";
  const aulas = useMemo(() => {
    const porId = new Map((conteudosQ.data ?? []).map((c) => [c.id, c]));
    const ids = t?.conteudo_id ? [t.conteudo_id] : varias ? ((trilhasQ.data ?? []).find((x) => x.slug === TRILHA_IMERSAO)?.itens ?? []).map((i) => i.conteudo_id) : [];
    return ids.map((id) => porId.get(id)).filter((c): c is Conteudo => !!c?.video_url);
  }, [conteudosQ.data, trilhasQ.data, t?.conteudo_id, varias]);
  return { aulas, carregando: !!(t?.conteudo_id || varias) && (conteudosQ.isLoading || (varias && trilhasQ.isLoading)) };
}

export function TarefaEmAndamento({ inicio }: { inicio: ReturnType<typeof useTarefaDoInicio> }) {
  const { tarefa: t, outras, progresso, acompanha, carregando, escolher } = inicio;
  const { aulas, carregando: carregandoAulas } = useAulas(t);
  const [aulaEscolhida, setAula] = useState<string | null>(null);
  const mudar = useAtualizarTarefa();
  const rotas = useRotasHub();

  if (carregando) return <div className="h-80 animate-pulse rounded-[14px] bg-muted motion-reduce:animate-none" aria-busy="true" aria-label="Carregando a tarefa em andamento" />;
  // Sem tarefa aberta (ou com erro na leitura), quem fala é a lista de próximas tarefas
  if (!t) return null;

  const fazendo = t.status === "fazendo";
  const aula = aulas.find((a) => a.id === aulaEscolhida) ?? aulaAtual(aulas, progresso);
  const passos = t.sugestao?.passos ?? [];
  const dono = donoDe(t);
  const temVideo = carregandoAulas || !!aula;
  const retrato = aula?.formato_video === "retrato";

  function mudarPara(status: Tarefa["status"]) {
    const antes = t!.status;
    mudar.mutate({ id: t!.id, mudanca: { status } }, {
      onSuccess: () => status === "feito" && toast.success("Tarefa concluída.", { action: { label: "Desfazer", onClick: () => mudar.mutate({ id: t!.id, mudanca: { status: antes } }) } }),
    });
  }

  return (
    <section aria-labelledby="andamento-titulo" className="sombra-cartao rounded-[14px] border border-border bg-card p-5 sm:p-6">
      <h2 id="andamento-titulo" className="text-[1.1875rem] font-semibold tracking-[-0.01em]">{fazendo ? "Continuar minha tarefa em andamento" : "Começar a próxima tarefa"}</h2>
      {!fazendo && <p className="mt-0.5 text-sm text-muted-foreground">Nenhuma tarefa está em Fazendo no quadro. Esta é a próxima do plano.</p>}

      <div className={cn("mt-5 grid gap-x-8 gap-y-5", temVideo && (retrato ? "lg:grid-cols-[18rem_minmax(0,1fr)]" : "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]"))}>
        {temVideo && (
          <div className="min-w-0">
            {aula ? (
              <>
                <Reprodutor link={aula.video_url!} titulo={aula.titulo} retrato={retrato} conteudo={acompanha ? aula.id : undefined} progresso={progresso.get(aula.id)} className="max-w-none" />
                {aulas.length > 1 ? (
                  <ol aria-label="Vídeos desta tarefa" className="mt-3 divide-y divide-border border-t border-border">
                    {aulas.map((a, i) => {
                      const visto = videoVisto(progresso.get(a.id));
                      return (
                        <li key={a.id}>
                          <button type="button" aria-current={a.id === aula.id || undefined} onClick={() => setAula(a.id)}
                            className="flex min-h-11 w-full items-center gap-3 py-1.5 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                            <span aria-hidden className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums", a.id === aula.id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                              {visto ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                            </span>
                            <span className={cn("min-w-0 flex-1 leading-snug", a.id === aula.id ? "font-semibold" : "text-muted-foreground")}>{a.titulo.replace(/^Treinamento:\s*/, "")}{visto && <span className="sr-only">, já visto</span>}</span>
                            {duracao(a.minutos) && <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{duracao(a.minutos)}</span>}
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                ) : <p className="mt-2 text-sm text-muted-foreground">Vídeo: {aula.titulo}{duracao(aula.minutos) ? `, ${duracao(aula.minutos)}` : ""}</p>}
              </>
            ) : <div className="aspect-video animate-pulse rounded-[14px] bg-muted motion-reduce:animate-none" aria-busy="true" aria-label="Carregando o vídeo" />}
          </div>
        )}

        {/* No celular, o nome da tarefa vem antes do vídeo: é ele que diz o que a pessoa estava fazendo */}
        <div className={cn("min-w-0", temVideo && "max-lg:order-first max-lg:contents")}>
          <div className={cn(temVideo && "max-lg:order-first")}>
            <h3 className="font-display text-[1.5rem] font-bold leading-[1.15] tracking-[-0.02em] [overflow-wrap:anywhere] sm:text-[1.75rem]">{t.titulo}</h3>
            <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1"><SeloPrazo t={t} />{dono && <span className="text-xs text-muted-foreground">{dono}</span>}</p>
          </div>
          <div className={cn(temVideo && "max-lg:order-last")}>
            {(t.o_que_produzir || t.criterio_pronto) && (
              <dl className={cn("space-y-3 text-[0.9375rem] leading-relaxed", temVideo ? "lg:mt-5" : "mt-5 max-w-[68ch]")}>
                {t.o_que_produzir && <div><dt className="text-sm font-semibold">O que entregar</dt><dd className="mt-0.5 text-muted-foreground">{t.o_que_produzir}</dd></div>}
                {t.criterio_pronto && <div><dt className="text-sm font-semibold">Fica pronta quando</dt><dd className="mt-0.5 text-muted-foreground">{t.criterio_pronto}</dd></div>}
              </dl>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              {fazendo
                ? <Button onClick={() => mudarPara("feito")} disabled={mudar.isPending}><Check aria-hidden />Concluir tarefa</Button>
                : <Button onClick={() => mudarPara("fazendo")} disabled={mudar.isPending}>{mudar.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <Play aria-hidden />}Começar esta tarefa</Button>}
              <Button asChild variant="outline"><Link to={`${rotas.tarefas}?tarefa=${t.id}`}>Abrir a tarefa</Link></Button>
            </div>
          </div>
        </div>
      </div>

      {passos.length > 0 && (
        <div className="mt-6 border-t border-border pt-5">
          <h3 className="font-semibold">Passo a passo</h3>
          <ol className={cn("mt-3 gap-x-10", passos.length > 3 && "md:columns-2")}>
            {passos.map((p, i) => (
              <li key={i} className="flex break-inside-avoid gap-3 pb-3 text-[0.9375rem] leading-relaxed">
                <span aria-hidden className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold tabular-nums">{i + 1}</span>
                <span className="min-w-0">{semTravessao(p)}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {outras.length > 0 && (
        <div className="mt-6 border-t border-border pt-4">
          <h3 className="text-sm font-semibold">Também em andamento</h3>
          <ul className="mt-1 divide-y divide-border">
            {outras.slice(0, 3).map((o) => (
              <li key={o.id}>
                <button type="button" onClick={() => { setAula(null); escolher(o.id); }}
                  className="flex min-h-11 w-full items-center gap-3 rounded-[6px] py-2 text-left text-sm font-medium hover:text-menta-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{o.titulo}</span><SeloPrazo t={o} /><ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          {outras.length > 3 && <Link to={`${rotas.tarefas}?visao=lista&status=fazendo`} className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-menta-400 hover:underline">Ver as {outras.length + 1} em andamento</Link>}
        </div>
      )}
    </section>
  );
}
