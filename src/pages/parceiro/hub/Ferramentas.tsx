import type { ComponentType, ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ChevronRight, ClipboardCheck, Clock, Filter, Hourglass, PhoneOutgoing, RefreshCcw, Target, UserRound,
} from "lucide-react";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Skeleton } from "@/components/ui/skeleton";
import { CALCULADORAS, type TipoCalculadora } from "@/components/hub/ferramentas/calculadoras";
import {
  ResultadoAutoavaliacao, semPermissao, textoNota, useAutoavaliacoes, useCalculos, useRespostas,
  type CalculoSalvo, type RespostaSalva,
} from "@/components/hub/ferramentas/dados";
import { AvisoParcial, dataCurta, EsqueletoCartoes, SemPermissao } from "@/components/hub/ferramentas/Partes";
import { MesmasDasTarefas } from "@/components/hub/empresa/MesmasDasTarefas";
import { useRotasHub } from "@/lib/hub/rotas";

// Pergunta da tela: "Qual conta ou autoavaliação ajuda você agora?"
// Dois grupos (calculadoras do antigo Wise Hub e autoavaliações rápidas do banco), cada cartão com o último resultado salvo.
// Serve à empresa (/parceiro/ferramentas) e ao time da Wise (/app/formacao/ferramentas).

const ICONES: Record<TipoCalculadora, ComponentType<{ className?: string }>> = {
  receita_base: RefreshCcw,
  meta_capacidade: Target,
  custo_improdutividade: Hourglass,
  previsibilidade_funil: Filter,
  dependencia_dono: UserRound,
  capacidade_prospeccao: PhoneOutgoing,
};

export default function Ferramentas() {
  const rotas = useRotasHub();
  const calculos = useCalculos();
  const avaliacoes = useAutoavaliacoes();
  const respostas = useRespostas();

  // O mais recente de cada calculadora e de cada autoavaliação (as listas já vêm do banco em ordem de data)
  const ultimoCalculo = new Map<string, CalculoSalvo>();
  for (const c of calculos.data ?? []) if (!ultimoCalculo.has(c.tipo)) ultimoCalculo.set(c.tipo, c);
  const ultimaResposta = new Map<string, RespostaSalva>();
  for (const r of respostas.data ?? []) if (!ultimaResposta.has(r.diagnostico_id)) ultimaResposta.set(r.diagnostico_id, r);

  return (
    <div className="mx-auto max-w-6xl">
      <Cabecalho titulo="Ferramentas" descricao="Qual conta ou autoavaliação ajuda você agora?" />
      {!rotas.interno && <MesmasDasTarefas oque="ferramentas" />}

      <Grupo id="g-calculadoras" titulo="Calculadoras" linha="Contas rápidas com os seus números. Salve o resultado para comparar depois.">
        {calculos.error && !semPermissao(calculos.error) && (
          <div className="mb-3">
            <AvisoParcial aoTentar={() => calculos.refetch()}>Não foi possível carregar os últimos cálculos salvos. As calculadoras funcionam normalmente.</AvisoParcial>
          </div>
        )}
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CALCULADORAS.map((c) => {
            const ultimo = ultimoCalculo.get(c.tipo);
            return (
              <li key={c.tipo}>
                <CartaoFerramenta
                  to={rotas.ferramenta(c.tipo)}
                  Icone={ICONES[c.tipo]}
                  nome={c.nome}
                  resumo={c.resumo}
                  rodape={
                    calculos.isLoading ? <Skeleton className="h-3 w-32" /> :
                    ultimo ? <Ultimo valor={valorCalculo(ultimo)} data={ultimo.created_at} /> :
                    <span className="text-muted-foreground">Nenhum cálculo salvo</span>
                  }
                />
              </li>
            );
          })}
        </ul>
      </Grupo>

      <Grupo id="g-autoavaliacoes" titulo="Autoavaliações" linha="Perguntas curtas que mostram o nível da empresa e por onde começar.">
        {avaliacoes.isLoading ? <EsqueletoCartoes quantos={2} /> : avaliacoes.error ? (
          semPermissao(avaliacoes.error)
            ? <SemPermissao texto="O seu acesso não permite abrir as autoavaliações. Fale com quem administra a conta da empresa." />
            : <ErroCarga erro={avaliacoes.error} aoTentar={() => avaliacoes.refetch()} />
        ) : !avaliacoes.data?.length ? (
          <Vazio titulo="Nenhuma autoavaliação publicada">
            Quando a Wise publicar uma autoavaliação, ela aparece aqui. Enquanto isso, as calculadoras acima já estão prontas.
          </Vazio>
        ) : (
          <>
            {respostas.error && !semPermissao(respostas.error) && (
              <div className="mb-3">
                <AvisoParcial aoTentar={() => respostas.refetch()}>Não foi possível carregar as suas respostas anteriores.</AvisoParcial>
              </div>
            )}
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {avaliacoes.data.map((a) => {
                const ultima = ultimaResposta.get(a.id);
                const lido = ultima ? ResultadoAutoavaliacao.safeParse(ultima.resultado) : null;
                const n = Array.isArray((a.config as { questions?: unknown[] })?.questions) ? (a.config as { questions: unknown[] }).questions.length : 0;
                return (
                  <li key={a.id}>
                    <CartaoFerramenta
                      to={rotas.ferramenta(a.slug)}
                      Icone={ClipboardCheck}
                      nome={a.titulo}
                      resumo={a.objetivo ?? "Autoavaliação rápida."}
                      extra={
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="h-3.5 w-3.5" aria-hidden />
                          {[n ? `${n} perguntas` : null, a.minutos ? `${a.minutos} min` : null].filter(Boolean).join(", ")}
                        </span>
                      }
                      rodape={
                        respostas.isLoading ? <Skeleton className="h-3 w-32" /> :
                        ultima && lido?.success ? (
                          <Ultimo valor={`${textoNota(lido.data, a.modo)}${lido.data.nivel ? `, ${lido.data.nivel}` : ""}`} data={ultima.created_at} />
                        ) : ultima ? <span className="text-muted-foreground">Respondida em {dataCurta(ultima.created_at)}</span>
                          : <span className="text-muted-foreground">Ainda não respondida</span>
                      }
                    />
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Grupo>
    </div>
  );
}

// Número sem unidade (ex.: 542) ganha o nome do resultado; dinheiro já se explica
function valorCalculo(c: CalculoSalvo) {
  const v = c.resultado?.valor ?? "Salvo";
  return v.startsWith("R$") || !c.resultado?.rotulo ? v : `${v} ${c.resultado.rotulo.toLowerCase()}`;
}

function Grupo({ id, titulo, linha, children }: { id: string; titulo: string; linha: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mb-10">
      <h2 id={id} className="text-[1.25rem] font-semibold tracking-[-0.017em]">{titulo}</h2>
      <p className="mb-4 mt-1 text-sm text-muted-foreground">{linha}</p>
      {children}
    </section>
  );
}

function Ultimo({ valor, data }: { valor: string; data: string }) {
  return (
    <span className="min-w-0">
      <span className="text-muted-foreground">Último: </span>
      <span className="font-semibold tabular-nums text-foreground">{valor}</span>
      <span className="text-muted-foreground"> em {dataCurta(data)}</span>
    </span>
  );
}

function CartaoFerramenta({ to, Icone, nome, resumo, extra, rodape }: {
  to: string; Icone: ComponentType<{ className?: string }>; nome: string; resumo: string; extra?: ReactNode; rodape: ReactNode;
}) {
  return (
    <Link to={to}
      className="pressionavel sombra-cartao group flex h-full flex-col rounded-[14px] border border-white/10 bg-card p-4 transition-colors hover:border-menta-500/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5">
      <div className="flex flex-1 items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-menta-500/10 text-menta-400" aria-hidden>
          <Icone className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug">{nome}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{resumo}</p>
          {extra && <div className="mt-2">{extra}</div>}
        </div>
        <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
      </div>
      <div className="mt-4 flex min-h-5 items-center border-t border-white/10 pt-3 text-xs">{rodape}</div>
    </Link>
  );
}
