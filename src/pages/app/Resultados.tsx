import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Cabecalho } from "@/components/comum/Cabecalho";
import { Carregando, ErroCarga, Vazio } from "@/components/comum/Estados";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { moeda } from "@/lib/formato";
import { cn } from "@/lib/utils";

// Resultados (28/11/2026): uma tela só, simples. O período é sempre o atual (mês, trimestre ou ano), calculado pela data de hoje,
// então nada fica preso num trimestre. O banco entrega os números e a série dos últimos seis meses prontos (resultados_periodo).
type Dados = {
  numeros: { cadastros: number; novos_parceiros: number; indicacoes: number; clientes_fechados: number; comissoes_pagas: number; comissoes_a_pagar: number; parceiros_ativos: number };
  serie: { mes: string; cadastros: number; indicacoes: number; fechados: number }[];
};
type Periodo = "mes" | "trimestre" | "ano";
const PERIODOS: { id: Periodo; rotulo: string }[] = [{ id: "mes", rotulo: "Este mês" }, { id: "trimestre", rotulo: "Este trimestre" }, { id: "ano", rotulo: "Este ano" }];

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function intervalo(p: Periodo) {
  const hoje = new Date();
  const ini = p === "mes" ? new Date(hoje.getFullYear(), hoje.getMonth(), 1)
    : p === "trimestre" ? new Date(hoje.getFullYear(), Math.floor(hoje.getMonth() / 3) * 3, 1)
    : new Date(hoje.getFullYear(), 0, 1);
  return { inicio: iso(ini), fim: iso(hoje) };
}
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

const config = {
  cadastros: { label: "Cadastros", color: "hsl(var(--chart-2))" },
  indicacoes: { label: "Indicações", color: "hsl(var(--chart-1))" },
  fechados: { label: "Clientes fechados", color: "hsl(var(--chart-3))" },
} satisfies ChartConfig;

function Numero({ rotulo, valor, destaque, largo }: { rotulo: string; valor: string; destaque?: boolean; largo?: boolean }) {
  return (
    <div className={cn("min-w-0 rounded-[14px] border bg-card p-4", destaque ? "border-menta-500/30" : "border-white/10", largo && "col-span-2 lg:col-span-1")}>
      <dt className="text-sm text-muted-foreground">{rotulo}</dt>
      <dd className="mt-1 break-words text-[1.5rem] font-bold leading-tight tabular-nums sm:text-[1.75rem]">{valor}</dd>
    </div>
  );
}

export default function Resultados() {
  const { isParcerias } = useAuth();
  const [periodo, setPeriodo] = useState<Periodo>("trimestre");
  const { inicio, fim } = intervalo(periodo);
  const q = useQuery({
    queryKey: ["resultados", inicio, fim], enabled: isParcerias,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("resultados_periodo" as any, { p_inicio: inicio, p_fim: fim });
      if (error) throw error;
      return data as Dados;
    },
  });
  if (!isParcerias) return <div><Cabecalho titulo="Resultados" /><Vazio titulo="Sem permissão">Só a Gestão vê os resultados.</Vazio></div>;
  const n = q.data?.numeros;
  const serie = (q.data?.serie ?? []).map((s) => ({ ...s, rotulo: MESES[Number(s.mes.slice(5, 7)) - 1] }));
  const vazio = !!q.data && serie.every((s) => !s.cadastros && !s.indicacoes && !s.fechados);

  return (
    <div>
      <Cabecalho titulo="Resultados" descricao="O programa está trazendo empresas, indicações e clientes?"
        acoes={
          <div role="radiogroup" aria-label="Período" className="flex gap-1 rounded-[10px] border border-white/10 bg-card p-1">
            {PERIODOS.map((p) => (
              <button key={p.id} type="button" role="radio" aria-checked={periodo === p.id} onClick={() => setPeriodo(p.id)}
                className={cn("min-h-9 rounded-[8px] px-3 text-sm font-medium text-muted-foreground hover:text-foreground", periodo === p.id && "bg-white/10 text-foreground")}>{p.rotulo}</button>
            ))}
          </div>
        } />
      {q.isLoading && <Carregando />}
      {q.error && <ErroCarga erro={q.error} aoTentar={() => q.refetch()} />}
      {n && (
        <>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Numero rotulo="Cadastros pelas páginas" valor={n.cadastros.toLocaleString("pt-BR")} />
            <Numero rotulo="Novos parceiros com contrato" valor={n.novos_parceiros.toLocaleString("pt-BR")} />
            <Numero rotulo="Indicações recebidas" valor={n.indicacoes.toLocaleString("pt-BR")} />
            <Numero rotulo="Clientes fechados" valor={n.clientes_fechados.toLocaleString("pt-BR")} destaque />
            <Numero rotulo="Parceiros ativos hoje" valor={n.parceiros_ativos.toLocaleString("pt-BR")} />
            <Numero rotulo="Comissões pagas" valor={moeda(n.comissoes_pagas)} largo />
            <Numero rotulo="Comissões a pagar hoje" valor={moeda(n.comissoes_a_pagar)} largo />
          </dl>

          <section aria-labelledby="t-meses" className="mt-8 rounded-[18px] border border-white/10 bg-card p-4 sm:p-6">
            <h2 id="t-meses" className="text-[1.375rem] font-semibold tracking-[-0.019em]">Últimos seis meses</h2>
            <p className="mb-4 mt-1 text-sm text-muted-foreground">Cadastros, indicações e clientes fechados por mês.</p>
            {vazio ? (
              <p className="py-10 text-center text-sm text-muted-foreground">Ainda não há cadastros nem indicações nestes meses.</p>
            ) : (
              <ChartContainer config={config} className="h-[280px] w-full" aria-label="Cadastros, indicações e clientes fechados por mês">
                <BarChart data={serie} margin={{ left: -16, right: 8 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="rotulo" tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar dataKey="cadastros" fill="var(--color-cadastros)" radius={4} />
                  <Bar dataKey="indicacoes" fill="var(--color-indicacoes)" radius={4} />
                  <Bar dataKey="fechados" fill="var(--color-fechados)" radius={4} />
                </BarChart>
              </ChartContainer>
            )}
          </section>
        </>
      )}
    </div>
  );
}
