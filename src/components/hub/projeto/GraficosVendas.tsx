import { Bar, CartesianGrid, Cell, ComposedChart, Line, ReferenceLine, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { moedaCurta, moedaInteira, numeroBr } from "@/lib/formato";
import { mesCurto, mesLongo, type PontoVenda } from "./dados";

// Vendas mês a mês (01/2027), carregado sob demanda: os meses antes do plano em cinza, os depois na cor principal, o mês em andamento mais
// claro e a meta como linha tracejada. As séries chegam prontas do banco (resultados_empresa).
export type Metrica = "valor" | "por_vendedor" | "ticket" | "conversao";
const config = { valor: { label: "Vendas", color: "hsl(var(--chart-1))" }, antes: { label: "Antes do plano", color: "hsl(var(--chart-muted))" }, meta: { label: "Meta", color: "hsl(var(--chart-3))" } } satisfies ChartConfig;

export default function BarrasDeVendas({ serie, metrica, inicio, resumo }: { serie: PontoVenda[]; metrica: Metrica; inicio: string | null; resumo: string }) {
  const pct = metrica === "conversao";
  const eixo = (v: number) => (pct ? `${numeroBr(v)}%` : v >= 1000 ? moedaCurta(v).replace(/^R\$\s?/, "") : numeroBr(v));
  const comMeta = metrica === "valor" && serie.some((p) => p.meta);
  const corte = inicio && serie.some((p) => p.fase === "antes") ? serie.find((p) => p.fase === "depois")?.mes : undefined;
  // Perto da borda direita, o rótulo do corte vai para a esquerda da linha
  const aDireita = !!corte && serie.findIndex((p) => p.mes === corte) > serie.length * 0.6;
  return (
    <ChartContainer config={config} className="aspect-auto h-[240px] w-full sm:h-[300px]" role="img" aria-label={resumo}>
      <ComposedChart data={serie} margin={{ left: 0, right: 8, top: 24, bottom: 0 }} barCategoryGap="22%">
        <CartesianGrid vertical={false} stroke="hsl(var(--chart-grid))" />
        <XAxis dataKey="mes" tickFormatter={mesCurto} tickLine={false} axisLine={false} minTickGap={14} tick={{ fill: "hsl(var(--chart-axis))", fontSize: 12 }} />
        <YAxis width={52} tickFormatter={eixo} tickLine={false} axisLine={false} tick={{ fill: "hsl(var(--chart-axis))", fontSize: 12 }} domain={[0, "auto"]} />
        <ChartTooltip cursor={{ fill: "hsl(var(--chart-grid))" }} content={({ active, payload }) => {
          const p = payload?.[0]?.payload as PontoVenda | undefined;
          const v = p?.[metrica];
          if (!active || !p) return null;
          return (
            <div className="sombra-flutuante min-w-44 rounded-[12px] border border-border bg-popover px-3 py-2.5 text-sm text-popover-foreground">
              <p className="font-medium first-letter:uppercase">{mesLongo(p.mes)}</p>
              <p className="mt-1 text-base font-semibold tabular-nums">{v === null || v === undefined ? "Sem dado" : pct ? `${numeroBr(v)}%` : moedaInteira(Math.round(v))}</p>
              {comMeta && p.meta ? <p className="text-muted-foreground">Meta {moedaInteira(p.meta)}</p> : null}
              <p className="text-muted-foreground">{p.parcial ? "Mês em andamento" : p.fase === "antes" ? "Antes do plano" : "Com o plano"}{p.vendedores ? `, ${p.vendedores} vendedores` : ""}</p>
            </div>
          );
        }} />
        {corte && <ReferenceLine x={corte} stroke="hsl(var(--chart-axis))" strokeDasharray="3 3" position="start" label={{ value: "Plano começou", position: aDireita ? "insideTopRight" : "insideTopLeft", dy: -20, fill: "hsl(var(--chart-axis))", fontSize: 12 }} />}
        <Bar dataKey={metrica} radius={[5, 5, 0, 0]} maxBarSize={44} isAnimationActive={false}>
          {serie.map((p) => <Cell key={p.mes} fill={p.fase === "antes" ? "var(--color-antes)" : "var(--color-valor)"} fillOpacity={p.parcial ? 0.45 : 1} />)}
        </Bar>
        {comMeta && <Line dataKey="meta" stroke="var(--color-meta)" strokeWidth={2} strokeDasharray="5 4" dot={false} activeDot={false} connectNulls isAnimationActive={false} />}
      </ComposedChart>
    </ChartContainer>
  );
}
