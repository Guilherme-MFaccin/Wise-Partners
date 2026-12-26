import { useMemo } from "react";
import { Link, Navigate } from "react-router-dom";
import { ArrowRight, Check, CheckCircle2, Circle } from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Button } from "@/components/ui/button";
import { useRotasHub } from "@/lib/hub/rotas";
import { cn } from "@/lib/utils";
import {
  FASES, duracao, ehSemPermissao, mapaProgresso, rotaDaEtapa, useConteudos, useMarcarEtapa, useMetodo, useMetodoFeito, useProgresso, useTrilhas,
  type Etapa,
} from "@/components/hub/formacao/dados";
import { BarraProgresso, EsqueletoLinhas, SemPermissao } from "@/components/hub/formacao/Partes";

const SENTIDO_FASE: Record<string, string> = {
  Diagnosticar: "Entender onde o comercial está hoje.",
  Planejar: "Decidir o caminho e os números.",
  Estruturar: "Criar as rotinas que sustentam a venda.",
  Escalar: "Medir, ajustar e crescer com previsibilidade.",
};

// Método Wise: as etapas em sequência, como ordem sugerida e sem trava. Cada etapa leva à aula, trilha ou ferramenta.
export default function Metodo() {
  const r = useRotasHub();
  // 26/12/2026: o Método Wise ficou só no lado da Wise; nas empresas, o endereço antigo leva às aulas
  if (!r.interno) return <Navigate to={r.aulas} replace />;
  return <Etapas />;
}

function Etapas() {
  const r = useRotasHub();
  const metodoQ = useMetodo();
  const feitoQ = useMetodoFeito();
  const conteudosQ = useConteudos();
  const trilhasQ = useTrilhas();
  const progressoQ = useProgresso();
  const marcar = useMarcarEtapa();

  const etapas = useMemo(() => metodoQ.data ?? [], [metodoQ.data]);
  const feitas = feitoQ.data ?? new Map<string, string>();
  const conteudos = useMemo(() => new Map((conteudosQ.data ?? []).map((c) => [c.id, c])), [conteudosQ.data]);
  const trilhas = useMemo(() => new Map((trilhasQ.data ?? []).map((t) => [t.id, t])), [trilhasQ.data]);
  const progresso = useMemo(() => mapaProgresso(progressoQ.data), [progressoQ.data]);

  const cabecalho = <Cabecalho titulo="Método Wise" descricao="Qual é o próximo passo para organizar o comercial da empresa?" />;

  if (metodoQ.isLoading) return <div>{cabecalho}<EsqueletoLinhas n={6} /></div>;
  if (metodoQ.error) {
    return (
      <div>
        {cabecalho}
        {ehSemPermissao(metodoQ.error) ? <SemPermissao>O Método Wise abre para quem tem acesso ativo ao portal.</SemPermissao>
          : <ErroCarga erro={metodoQ.error} aoTentar={() => metodoQ.refetch()} />}
      </div>
    );
  }
  if (!etapas.length) {
    return (
      <div>
        {cabecalho}
        <Vazio titulo="O Método Wise está sendo montado">
          As etapas aparecem aqui assim que a Wise publicar. Enquanto isso, comece pela biblioteca.
          <div className="mt-4"><Button asChild variant="outline"><Link to={r.aulas}>Ver a biblioteca</Link></Button></div>
        </Vazio>
      </div>
    );
  }

  const nFeitas = etapas.filter((e) => feitas.has(e.id)).length;
  const proxima = etapas.find((e) => !feitas.has(e.id));

  // Destino da etapa: a aula, a trilha ou a rota (traduzida para o /app quando for o caso)
  function destino(e: Etapa): { para: string; rotulo: string } | null {
    if (e.conteudo_id) {
      const c = conteudos.get(e.conteudo_id);
      return c ? { para: r.conteudo(c.slug), rotulo: "Abrir a aula" } : null;
    }
    if (e.trilha_id) {
      const t = trilhas.get(e.trilha_id);
      return t ? { para: r.trilha(t.slug), rotulo: "Abrir a trilha" } : null;
    }
    if (e.rota) {
      const para = rotaDaEtapa(e.rota, r);
      return { para, rotulo: /ferramentas/.test(para) ? "Abrir a ferramenta" : "Abrir" };
    }
    return null;
  }

  let n = 0;
  return (
    <div className="space-y-8">
      {cabecalho}

      <section aria-label="Seu andamento" className="-mt-2 rounded-[14px] border border-white/10 bg-card p-4 sombra-cartao sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-[0.9375rem] font-semibold tabular-nums">{nFeitas} de {etapas.length} etapas feitas</p>
          {feitoQ.error && <p className="text-[0.8125rem] text-warning">Seu andamento não carregou agora.</p>}
        </div>
        <BarraProgresso feitos={nFeitas} total={etapas.length} rotulo="Etapas do Método Wise feitas" className="mt-3 h-2" />
        {proxima ? (
          <div className="mt-4 flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">Próximo passo · {proxima.fase}</p>
              <p className="mt-0.5 font-semibold">{proxima.titulo}</p>
            </div>
            {destino(proxima) && (
              <Button asChild className="shrink-0"><Link to={destino(proxima)!.para}>{destino(proxima)!.rotulo} <ArrowRight aria-hidden /></Link></Button>
            )}
          </div>
        ) : (
          <p className="mt-4 border-t border-white/10 pt-4 text-sm font-medium text-menta-400">Todas as etapas feitas. Revise o método a cada trimestre.</p>
        )}
      </section>

      <ol className="space-y-8">
        {FASES.map((fase, fi) => {
          const daFase = etapas.filter((e) => e.fase === fase);
          if (!daFase.length) return null;
          const feitasFase = daFase.filter((e) => feitas.has(e.id)).length;
          return (
            <li key={fase} aria-labelledby={`fase-${fi}`}>
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <div>
                  <h2 id={`fase-${fi}`} className="text-[1.1875rem] font-semibold">
                    <span className="mr-2 tabular-nums text-muted-foreground">{fi + 1}</span>{fase}
                  </h2>
                  <p className="text-[0.8125rem] text-muted-foreground">{SENTIDO_FASE[fase]}</p>
                </div>
                <span className={cn("shrink-0 text-[0.8125rem] font-medium tabular-nums", feitasFase === daFase.length ? "text-menta-400" : "text-muted-foreground")}>
                  {feitasFase} de {daFase.length}
                </span>
              </div>
              <ol className="divide-y divide-white/10 overflow-hidden rounded-[14px] border border-white/10 bg-card sombra-cartao">
                {daFase.map((e) => {
                  n += 1;
                  const feita = feitas.has(e.id);
                  const d = destino(e);
                  const aulaFeita = e.conteudo_id ? !!progresso.get(e.conteudo_id)?.concluido_em : false;
                  return (
                    <li key={e.id} className={cn("flex gap-3 px-3 py-3.5 sm:px-4", proxima?.id === e.id && "bg-menta-500/[0.05]")}>
                      <button type="button" onClick={() => marcar.mutate({ etapa: e.id, feita: !feita })} disabled={!feitoQ.isSuccess}
                        aria-pressed={feita} aria-label={feita ? `Desmarcar a etapa ${e.titulo}` : `Marcar a etapa ${e.titulo} como feita`}
                        className="pressionavel -m-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full disabled:opacity-50">
                        {feita ? <CheckCircle2 className="h-6 w-6 text-menta-400" aria-hidden /> : <Circle className="h-6 w-6 text-muted-foreground" aria-hidden />}
                      </button>
                      <div className="min-w-0 flex-1 py-0.5">
                        <p className={cn("text-[0.9375rem] font-semibold leading-snug", feita && "text-muted-foreground")}>
                          <span className="mr-1.5 tabular-nums text-muted-foreground">{n}.</span>{e.titulo}
                        </p>
                        {e.descricao && <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">{e.descricao}</p>}
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          {duracao(e.minutos) && <span className="tabular-nums">{duracao(e.minutos)}</span>}
                          {aulaFeita && !feita && <span className="inline-flex items-center gap-1 text-menta-400"><Check className="h-3 w-3" aria-hidden /> Aula concluída</span>}
                          {d && (
                            <Link to={d.para} aria-label={`${d.rotulo}: ${e.titulo}`} className="inline-flex min-h-8 [@media(pointer:coarse)]:min-h-11 items-center gap-1 font-semibold text-foreground underline-offset-4 hover:underline">
                              {d.rotulo} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                            </Link>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
