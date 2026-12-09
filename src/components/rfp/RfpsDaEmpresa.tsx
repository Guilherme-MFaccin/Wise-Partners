import { Link } from "react-router-dom";
import { Pilula } from "@/components/comum/Selos";
import { NOME_ETAPA_RFP, NOME_SITUACAO, TOM_SITUACAO, useRfpDaEmpresa } from "./funil";

// RFPs de uma empresa na ficha (09/12/2026): como cliente (o pedido dela) e como fornecedora (a situação dela no pedido).
// Some da ficha quando a empresa não tem RFP.
export function RfpsDaEmpresa({ parceiroId }: { parceiroId: string }) {
  const q = useRfpDaEmpresa(parceiroId);
  if (q.isLoading || !(q.data ?? []).length) {
    return q.error ? <p role="alert" className="text-sm text-destructive">Os RFPs da empresa não carregaram.</p> : null;
  }
  return (
    <section aria-labelledby="ficha-rfp" className="min-w-0">
      <h2 id="ficha-rfp" className="mb-3 text-[1.375rem] font-semibold tracking-[-0.019em]">RFP</h2>
      <ul className="divide-y rounded-[14px] border bg-card">
        {q.data!.map((r) => (
          <li key={`${r.id}-${r.papel}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
            <span className="min-w-0">
              <Link to={`/app/rfp/${r.id}`} className="font-medium hover:underline">{r.titulo}</Link>
              <span className="block text-xs text-muted-foreground">{r.papel === "cliente" ? "Como cliente" : "Como fornecedora"} · {NOME_ETAPA_RFP[r.etapa]}</span>
            </span>
            {r.situacao && <Pilula tom={TOM_SITUACAO[r.situacao]}>{NOME_SITUACAO[r.situacao]}</Pilula>}
          </li>
        ))}
      </ul>
    </section>
  );
}
