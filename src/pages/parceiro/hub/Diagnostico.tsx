import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { useAuth } from "@/hooks/useAuth";
import { useDadosEmpresa, useMarcaAtual } from "@/components/hub/empresa/dados";
import { EsqueletoCartoes, SemAcesso } from "@/components/hub/empresa/Partes";
import { SeloParceria } from "@/components/hub/empresa/Parceria";
import { useDadosPedidos, useMinhaJornada } from "@/components/hub/jornada/dados";
import { PassosJornada, QuemAcompanha, fraseDaJornada, progressoDados } from "@/components/hub/jornada/Jornada";
import { ListaDadosCliente } from "@/components/hub/jornada/ListaDados";
import { cn } from "@/lib/utils";

// Levantamento do cliente do parceiro (13/12/2026; chamado Diagnóstico até 16/12/2026, quando ganhou o nome novo para não
// repetir a visão Diagnóstico de Meu plano).
// Pergunta da tela: "O que a Wise precisa receber, e em que passo está o trabalho?"
// 16/12/2026: o passo 2 tem o anel do que chegou e a barra dos dados ficou grande, dizendo que sem eles o plano é provisório.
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
    <Cabecalho titulo="Levantamento"
      descricao={`O que a Wise precisa receber de ${empresa}, e em que passo está o trabalho?`}
      acoes={<SeloParceria marca={marcaQ.data} />} />
  );

  if (!perfil?.parceiro_id) return <>{cabecalho}<SemAcesso /></>;
  if (jornadaQ.isLoading) return <>{cabecalho}<EsqueletoCartoes linhas={3} /></>;
  if (jornadaQ.error) return <>{cabecalho}<ErroCarga erro={jornadaQ.error} aoTentar={() => jornadaQ.refetch()} /></>;
  if (!j) return <>{cabecalho}<SemAcesso /></>;

  const { feitos, faltam, pct } = progressoDados(j);

  return (
    <div className="space-y-6">
      {cabecalho}

      <section aria-labelledby="momento" className="sombra-cartao space-y-5 rounded-[14px] border border-border bg-card p-5 sm:p-6">
        <div>
          <h2 id="momento" className="text-lg font-semibold leading-tight">Em que passo estamos</h2>
          <p className="mt-1 max-w-[65ch] text-sm text-muted-foreground" aria-live="polite">{fraseDaJornada(j)}</p>
        </div>
        <PassosJornada jornada={j} />
        <QuemAcompanha jornada={j} className="border-t border-border pt-4" />
      </section>

      {j.dados.total > 0 && <BarraDados feitos={feitos} faltam={faltam} total={j.dados.total} pct={pct} planoPublicado={j.plano_publicado} />}

      <section aria-labelledby="pedidos" className="space-y-4">
        <div className="min-w-0">
          <h2 id="pedidos" className="text-lg font-semibold leading-tight">O que a Wise pediu</h2>
          <p className="mt-1 max-w-[65ch] text-sm text-muted-foreground">
            Responda aqui, item por item, com texto ou arquivos. A Wise é avisada a cada envio e confere o que chegou.
            Se algo estiver difícil de tirar do sistema, conte no item ou no grupo.
          </p>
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

// ------------------------------------------------------------------ quanto dos dados chegou (16/12/2026)
// O número mais importante da tela: sem os dados, a Wise não consegue fechar o diagnóstico e o plano fica provisório.
function BarraDados({ feitos, faltam, total, pct, planoPublicado }: { feitos: number; faltam: number; total: number; pct: number; planoPublicado: boolean }) {
  const completo = faltam === 0;
  return (
    <section aria-labelledby="dados-titulo"
      className={cn("sombra-cartao rounded-[14px] border p-5 sm:p-6", completo ? "border-border bg-card" : "border-warning/50 bg-warning/[0.06]")}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 id="dados-titulo" className="text-sm font-medium text-muted-foreground">Dados enviados à Wise</h2>
          <p className="mt-1 flex items-baseline gap-3">
            <span className="font-display text-[3.5rem] font-bold leading-none tracking-[-0.03em] tabular-nums sm:text-[4.5rem]">{pct}%</span>
            <span className="text-base"><span className="font-semibold tabular-nums">{feitos} de {total}</span> <span className="text-muted-foreground">itens</span></span>
          </p>
        </div>
        {!completo && <p className="text-lg font-semibold text-warning tabular-nums">Faltam {faltam} {faltam === 1 ? "item" : "itens"}</p>}
      </div>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Dados enviados à Wise"
        className={cn("mt-4 h-5 overflow-hidden rounded-full", completo ? "bg-muted" : "bg-warning/25")}>
        <div className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out motion-reduce:transition-none" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-4 max-w-[70ch] text-sm leading-relaxed">
        {completo
          ? "Tudo o que a Wise pediu chegou. Com os dados completos, o diagnóstico e o plano ficam fechados com números reais."
          : planoPublicado
            ? <>Sem esses dados, a Wise não conseguiu fechar o diagnóstico com números reais. Por isso o plano em Meu plano é <strong>provisório</strong>: ele parte do que foi contado na conversa. Assim que os itens que faltam chegarem, a Wise revisa o diagnóstico e o plano.</>
            : <>Sem esses dados, a Wise não consegue fechar o diagnóstico com números reais e o plano sai <strong>provisório</strong>. Mande os itens que faltam logo abaixo.</>}
      </p>
    </section>
  );
}
