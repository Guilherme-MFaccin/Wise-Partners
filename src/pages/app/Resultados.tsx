import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Chips } from "@/components/comum/Chips";
import { ErroCarga, Vazio } from "@/components/comum/Estados";
import { Segmentado } from "@/components/comum/Visoes";
import { EsqueletoTela } from "@/components/kit/Esqueleto";
import { ListaDoNumero } from "@/components/resultados/ListaDoNumero";
import { VisaoClientes } from "@/components/resultados/VisaoClientes";
import { VisaoDinheiro } from "@/components/resultados/VisaoDinheiro";
import { VisaoGeral } from "@/components/resultados/VisaoGeral";
import { VisaoParceiros } from "@/components/resultados/VisaoParceiros";
import { VisaoRfp } from "@/components/resultados/VisaoRfp";
import { VisaoTime } from "@/components/resultados/VisaoTime";
import { AbrirLista, Comparar, PERIODOS, VISOES, useResultados, type Dias, type PeriodoBi, type Resposta, type Visao } from "@/components/resultados/dados";
import { data } from "@/lib/formato";

// Resultados da Gestão (01/2027), refeito do zero como o BI do Wise Partners. Pergunta da tela: "O programa está dando resultado?".
// Seis visões, uma por lado do negócio. A visão (?ver=), o período (?dias=) e a lista aberta (?lista= e ?item=) ficam na URL.
// As contas vêm prontas do banco (migração 108). Cada número abre a lista que o explica.
export default function Resultados() {
  const { isParcerias } = useAuth();
  const [params, setParams] = useSearchParams();
  const visao = (VISOES.find((v) => v.id === params.get("ver"))?.id ?? "geral") as Visao;
  const dias = (PERIODOS.find((p) => p.id === params.get("dias"))?.id ?? "90") as Dias;
  const chips = useRef<HTMLDivElement>(null);
  // No celular as visões rolam de lado: a escolhida fica sempre à vista, sem mexer na rolagem da página
  useEffect(() => {
    const faixa = chips.current?.querySelector<HTMLElement>("[role=tablist]");
    const ativa = faixa?.querySelector<HTMLElement>("[aria-selected=true]");
    if (faixa && ativa) faixa.scrollLeft = ativa.offsetLeft - faixa.offsetLeft - (faixa.clientWidth - ativa.offsetWidth) / 2;
  }, [visao]);
  const q = useResultados(visao, dias, isParcerias);

  const com = (muda: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    p.delete("lista"); p.delete("item");
    Object.entries(muda).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    return p;
  };
  const cab = <Cabecalho titulo="Resultados" descricao={VISOES.find((v) => v.id === visao)!.pergunta} />;
  if (!isParcerias) return <div>{cab}<Vazio titulo="Sem permissão">Só a Gestão vê os resultados.</Vazio></div>;

  return (
    <div>
      {cab}
      <div className="mb-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div ref={chips} className="min-w-0"><Chips rotulo="Visões" opcoes={VISOES} valor={visao} onChange={(v) => setParams(com({ ver: v }))} /></div>
        <Segmentado rotulo="Período" className="w-full shrink-0 [&>button]:whitespace-nowrap dark:[&>[aria-selected=true]]:bg-white/15 sm:w-auto sm:self-start xl:self-auto" opcoes={PERIODOS as unknown as { id: Dias; rotulo: string }[]} valor={dias} onChange={(v) => setParams(com({ dias: v }), { replace: true })} />
      </div>

      {q.isLoading ? <EsqueletoTela blocos={["h-56", "h-80", "h-64"]} rotulo="Carregando os resultados" />
        : q.error || !q.data ? <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />
        : (
          <AbrirLista.Provider value={(chave, item) => setParams(com({ lista: chave, item: item ?? null }))}>
            <Comparar.Provider value={{ comparacao: q.data.periodo.comparacao, antes: `os ${PERIODOS.find((p) => p.id === dias)!.rotulo} anteriores` }}>
              <AvisoDePeriodo p={q.data.periodo} />
              <Conteudo r={q.data} dias={PERIODOS.find((p) => p.id === dias)!.rotulo} irPara={(v) => `?${com({ ver: v })}`} />
            </Comparar.Provider>
          </AbrirLista.Provider>
        )}
      <ListaDoNumero chave={params.get("lista")} item={params.get("item")} dias={dias} aoFechar={() => setParams(com({}), { replace: true })} />
    </div>
  );
}

// O programa é novo: enquanto não houver um período anterior inteiro, a tela diz por que não compara
function AvisoDePeriodo({ p }: { p: PeriodoBi }) {
  if (p.comparacao === "completa" || !p.programa_desde) return null;
  return (
    <p className="mb-4 rounded-[14px] bg-muted/60 px-4 py-3 text-[0.875rem] leading-relaxed text-muted-foreground">
      {p.comparacao === "sem" ? `O programa começou em ${data(p.programa_desde)}. Ainda não existe um período anterior para comparar.` : `O programa começou em ${data(p.programa_desde)}, no meio do período anterior. Leia as comparações com esse cuidado.`}
    </p>
  );
}

function Conteudo({ r, dias, irPara }: { r: Resposta; dias: string; irPara: (v: Visao) => string }) {
  switch (r.visao) {
    case "parceiros": return <VisaoParceiros d={r.dados} dias={dias} />;
    case "clientes": return <VisaoClientes d={r.dados} />;
    case "rfp": return <VisaoRfp d={r.dados} />;
    case "dinheiro": return <VisaoDinheiro d={r.dados} dias={dias} />;
    case "time": return <VisaoTime d={r.dados} dias={dias} />;
    default: return <VisaoGeral d={r.dados} dias={dias} irPara={irPara} />;
  }
}
