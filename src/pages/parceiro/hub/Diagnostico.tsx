import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { useAuth } from "@/hooks/useAuth";
import { useDadosEmpresa, useMarcaAtual } from "@/components/hub/empresa/dados";
import { EsqueletoCartoes, MarcaParceiro, SemAcesso } from "@/components/hub/empresa/Partes";
import { useDadosPedidos, useMinhaJornada } from "@/components/hub/jornada/dados";
import { PassosJornada, QuemAcompanha, fraseDaJornada } from "@/components/hub/jornada/Jornada";
import { ListaDadosCliente } from "@/components/hub/jornada/ListaDados";
import { cn } from "@/lib/utils";

// Diagnóstico do cliente do parceiro (13/12/2026).
// Pergunta da tela: "O que a Wise precisa receber, e em que passo está o diagnóstico?"
// Ordem: a frase do momento e os quatro passos, quem acompanha, e a lista do que a Wise pediu, item por item.
// Estados: carregando (esqueleto), erro (tentar de novo), sem permissão (conta sem diagnóstico), vazio (lista ainda não
// montada), parcial (parte enviada: a contagem diz quanto falta).

export default function Diagnostico() {
  const { perfil } = useAuth();
  const dadosQ = useDadosEmpresa();
  const marcaQ = useMarcaAtual();
  const jornadaQ = useMinhaJornada();
  const j = jornadaQ.data;
  const itensQ = useDadosPedidos(j?.indicacao_id);
  const empresa = dadosQ.data?.nome ?? "a empresa";

  const cabecalho = (
    <Cabecalho titulo="Diagnóstico"
      descricao={`O que a Wise precisa receber de ${empresa}, e em que passo está o diagnóstico?`}
      acoes={<MarcaParceiro marca={marcaQ.data} />} />
  );

  if (!perfil?.parceiro_id) return <>{cabecalho}<SemAcesso /></>;
  if (jornadaQ.isLoading) return <>{cabecalho}<EsqueletoCartoes linhas={3} /></>;
  if (jornadaQ.error) return <>{cabecalho}<ErroCarga erro={jornadaQ.error} aoTentar={() => jornadaQ.refetch()} /></>;
  if (!j) return <>{cabecalho}<SemAcesso /></>;

  const faltam = j.dados.pendentes + j.dados.ajustar;
  const feitos = j.dados.enviados + j.dados.recebidos;
  const pct = j.dados.total ? Math.round((feitos / j.dados.total) * 100) : 0;

  return (
    <div className="space-y-6">
      {cabecalho}

      <section aria-labelledby="momento" className="sombra-cartao space-y-5 rounded-[14px] border border-border bg-card p-5 sm:p-6">
        <div>
          <h2 id="momento" className="text-lg font-semibold leading-tight">Onde está o diagnóstico</h2>
          <p className="mt-1 max-w-[65ch] text-sm text-muted-foreground" aria-live="polite">{fraseDaJornada(j)}</p>
        </div>
        <PassosJornada jornada={j} />
        <QuemAcompanha jornada={j} className="border-t border-border pt-4" />
      </section>

      <section aria-labelledby="pedidos" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h2 id="pedidos" className="text-lg font-semibold leading-tight">O que a Wise pediu</h2>
            <p className="mt-1 max-w-[65ch] text-sm text-muted-foreground">
              Responda aqui, item por item, com texto ou arquivos. A Wise é avisada a cada envio e confere o que chegou.
              Se algo estiver difícil de tirar do sistema, conte no item ou no grupo.
            </p>
          </div>
          {j.dados.total > 0 && (
            <div className="w-full shrink-0 sm:w-56">
              <p className="flex items-baseline justify-between text-sm">
                <span><span className="font-semibold tabular-nums">{feitos}</span> <span className="text-muted-foreground">de {j.dados.total} enviados</span></span>
                <span className={cn("text-xs tabular-nums", faltam ? "text-muted-foreground" : "text-primary")}>{pct}%</span>
              </p>
              <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Itens enviados"
                className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out motion-reduce:transition-none" style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}
        </div>

        {itensQ.isLoading ? <EsqueletoCartoes linhas={2} />
          : itensQ.error ? <ErroCarga erro={itensQ.error} aoTentar={() => itensQ.refetch()} />
          : !itensQ.data?.length ? (
            <div className="rounded-[14px] border border-dashed border-border p-6">
              <h3 className="font-semibold">A lista ainda não está pronta</h3>
              <p className="mt-1 max-w-[60ch] text-sm text-muted-foreground">
                {j.passo === 1
                  ? "Na conversa de diagnóstico a Wise combina com você o que precisa receber. A lista aparece aqui depois."
                  : "A Wise está montando a lista do que precisa receber. Ela aparece aqui assim que estiver pronta, e você é avisado no sino."}
              </p>
            </div>
          ) : <ListaDadosCliente itens={itensQ.data} />}
      </section>
    </div>
  );
}
