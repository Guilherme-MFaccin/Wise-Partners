import { GrupoLinhas, Linha } from "@/components/kit/Lista";
import { mesLongo, useProjeto } from "@/components/hub/projeto/dados";
import { ArrowDown, BarChart3 } from "lucide-react";
import { BannerDaTela } from "@/components/layout/TopoDaTela";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { ErroCarga } from "@/components/comum/Estados";
import { useAuth } from "@/hooks/useAuth";
import { useDadosEmpresa, useMarcaAtual } from "@/components/hub/empresa/dados";
import { EsqueletoCartoes, SemAcesso } from "@/components/hub/empresa/Partes";
import { SeloParceria } from "@/components/hub/empresa/Parceria";
import { useDadosPedidos, useMinhaJornada } from "@/components/hub/jornada/dados";
import { PassosCurtos, QuemAcompanha, fraseDaJornada, progressoDados } from "@/components/hub/jornada/Jornada";
import { ListaDadosCliente } from "@/components/hub/jornada/ListaDados";

// Levantamento do cliente do parceiro (13/12/2026; chamado Diagnóstico até 16/12/2026).
// Pergunta da tela: "O que ainda falta mandar para a Wise?"
// 26/12/2026: resumido. O banner, na cor do parceiro, diz quanto falta e leva ao primeiro item; depois o que falta, e recolhido o que
// a Wise já recebeu. Os passos do trabalho e quem acompanha ficam ao lado.
// Estados: carregando (esqueleto), erro (tentar de novo), sem permissão (conta sem diagnóstico), vazio (lista ainda não
// montada), parcial (parte enviada: a barra diz quanto falta).

// As vendas vão para Resultados, onde viram gráfico; o resto do levantamento continua aqui (01/2027)
function LinhaVendas() {
  const { perfil } = useAuth();
  const p = useProjeto(!!perfil?.is_responsavel_parceiro).data;
  if (!p?.vendas || (p.vendas.tem_dados && !p.vendas.falta_mes)) return null;
  return (
    <GrupoLinhas className="mt-6">
      <Linha icone={BarChart3} titulo={p.vendas.tem_dados ? `Faltam as vendas de ${mesLongo(p.vendas.falta_mes!)}` : "Mande as vendas dos últimos 12 meses"} detalhe="O portal compara o antes e o depois do plano" to="/parceiro/resultados" />
    </GrupoLinhas>
  );
}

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
      descricao={`O que ${empresa} ainda precisa mandar para a Wise?`}
      acoes={<SeloParceria marca={marcaQ.data} />} />
  );

  if (!perfil?.parceiro_id) return <>{cabecalho}<SemAcesso /></>;
  if (jornadaQ.isLoading) return <>{cabecalho}<EsqueletoCartoes linhas={3} /></>;
  if (jornadaQ.error) return <>{cabecalho}<ErroCarga erro={jornadaQ.error} aoTentar={() => jornadaQ.refetch()} /></>;
  if (!j) return <>{cabecalho}<SemAcesso /></>;

  const { feitos, faltam, total, pct } = progressoDados(j);
  const irAoQueFalta = () => {
    const alvo = document.getElementById("falta-titulo");
    alvo?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    alvo?.focus({ preventScroll: true });
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      <div>
        {cabecalho}
        {total > 0 && (
          <BannerDaTela foto="/banners/levantamento.webp" id="levantamento-banner"
            titulo={faltam === 0 ? "Tudo o que a Wise pediu chegou" : faltam === 1 ? "Falta só 1 informação" : `Faltam ${faltam} informações para fechar o seu diagnóstico`}
            texto={faltam === 0 ? "Com tudo em mãos, o diagnóstico e o plano ficam fechados com números reais."
              : j.plano_publicado ? "Hoje o plano parte do que foi contado na conversa. Com estes dados, as metas passam a usar os números reais da empresa."
              : "Com os números reais da empresa, a Wise monta um plano feito para ela, e não uma estimativa."}>
            <div className="mt-6 max-w-[22rem]">
              <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Informações que a Wise já recebeu" className="h-2 overflow-hidden rounded-full bg-puro/25">
                <div className="h-full rounded-full bg-puro" style={{ width: `${pct}%` }} />
              </div>
              <p className="mt-2 text-sm tabular-nums text-puro/85">{feitos} de {total} já recebidas</p>
            </div>
            {faltam > 0 && !!itensQ.data?.length && (
              <button type="button" onClick={irAoQueFalta} className="pressionavel mt-5 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full bg-puro/15 px-5 text-[0.9375rem] font-semibold backdrop-blur-md transition-colors hover:bg-puro/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-puro">
                Mandar agora<ArrowDown className="size-4" aria-hidden />
              </button>
            )}
          </BannerDaTela>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-10">
        <div className="min-w-0">
          {itensQ.isLoading ? <EsqueletoCartoes linhas={2} />
            : itensQ.error ? <ErroCarga erro={itensQ.error} aoTentar={() => itensQ.refetch()} />
            : !itensQ.data?.length ? (
              <section className="rounded-[20px] border border-dashed border-border p-6">
                <h2 className="font-semibold">A lista ainda não está pronta</h2>
                <p className="mt-1 max-w-[60ch] text-sm leading-relaxed text-muted-foreground">
                  {j.passo === 1
                    ? "Na conversa de diagnóstico a Wise combina com você o que precisa receber. A lista aparece aqui depois."
                    : "A Wise está montando a lista do que precisa receber. Ela aparece aqui assim que estiver pronta, e você é avisado no sino."}
                </p>
              </section>
            ) : <ListaDadosCliente itens={itensQ.data} />}
          <LinhaVendas />
        </div>
        <aside aria-labelledby="momento" className="sombra-cartao self-start rounded-[20px] border border-border bg-card p-5 sm:p-6 lg:sticky lg:top-24">
          <h2 id="momento" className="font-semibold">Em que passo estamos</h2>
          {total === 0 && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{fraseDaJornada(j)}</p>}
          <PassosCurtos jornada={j} className="mt-3" />
          <QuemAcompanha jornada={j} colunas={false} className="mt-4 border-t border-border pt-4" />
        </aside>
      </div>
    </div>
  );
}
