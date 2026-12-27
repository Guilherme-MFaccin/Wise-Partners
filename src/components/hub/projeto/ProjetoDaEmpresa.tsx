import { useSearchParams } from "react-router-dom";
import { Segmentado } from "@/components/comum/Visoes";
import { PainelCronograma } from "./Cronograma";
import { EmpresaDoProjeto } from "./dados";
import { PainelObjetivos } from "./Objetivos";
import { PainelVendas } from "./PainelVendas";
import { RelatorioProjeto } from "./Relatorio";

// O projeto de uma empresa, visto pela Wise (01/2027): as mesmas telas do cliente, para acompanhar, medir e lançar vendas no lugar dele.
const VISOES = [{ id: "objetivos", rotulo: "Objetivos" }, { id: "cronograma", rotulo: "Cronograma" }, { id: "resultados", rotulo: "Resultados" }, { id: "relatorio", rotulo: "Relatório" }];

export function ProjetoDaEmpresa({ empresa, nome }: { empresa: string; nome: string }) {
  const [params, setParams] = useSearchParams();
  const visao = VISOES.find((v) => v.id === params.get("projeto"))?.id ?? "objetivos";
  return (
    <section aria-labelledby="t-projeto" className="mt-4 space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between print:hidden">
        <div><h2 id="t-projeto" className="text-xl font-semibold tracking-[-0.018em]">Projeto de {nome}</h2><p className="mt-0.5 text-sm text-muted-foreground">O que a empresa vê no portal. O que você mudar aqui muda lá.</p></div>
        <Segmentado rotulo="Partes do projeto" opcoes={VISOES} valor={visao} className="max-sm:grid max-sm:grid-cols-2"
          onChange={(v) => setParams((p) => { const n = new URLSearchParams(p); if (v === "objetivos") n.delete("projeto"); else n.set("projeto", v); return n; }, { replace: true })} />
      </div>
      <EmpresaDoProjeto value={empresa}>
        {visao === "objetivos" ? <PainelObjetivos /> : visao === "cronograma" ? <PainelCronograma /> : visao === "resultados" ? <PainelVendas /> : <RelatorioProjeto />}
      </EmpresaDoProjeto>
    </section>
  );
}
