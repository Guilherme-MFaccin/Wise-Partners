import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { numeroCurto } from "@/lib/formato";
import { mesAno, mesCurto } from "./dados";

// Colunas por mês, carregadas sob demanda. Uma ou duas séries no mesmo eixo, lado a lado ou empilhadas; a série já chega pronta do banco.
export type SerieMes = { chave: string; nome: string; cor: string };

export default function ColunasPorMes({ dados, series, empilhar, dinheiro, formato, resumo }: { dados: Record<string, string | number>[]; series: SerieMes[]; empilhar?: boolean; dinheiro?: boolean; formato: (v: number) => string; resumo: string }) {
  const config = Object.fromEntries(series.map((s) => [s.chave, { label: s.nome, color: `hsl(var(${s.cor}))` }])) satisfies ChartConfig;
  return (
    <ChartContainer config={config} className="aspect-auto h-[220px] w-full sm:h-[260px]" role="img" aria-label={resumo}>
      <BarChart data={dados} margin={{ left: 0, right: 0, top: 8, bottom: 0 }} barGap={2} barCategoryGap="24%">
        <CartesianGrid vertical={false} stroke="hsl(var(--chart-grid))" />
        <XAxis dataKey="mes" tickFormatter={mesCurto} tickLine={false} axisLine={false} minTickGap={6} tick={{ fill: "hsl(var(--chart-axis))", fontSize: 12 }} />
        <YAxis width={dinheiro ? 52 : 32} allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "hsl(var(--chart-axis))", fontSize: 12 }} tickFormatter={(v: number) => (v >= 1000 ? `${numeroCurto(v / 1000)}\u00a0mil` : String(v))} />
        <ChartTooltip cursor={{ fill: "hsl(var(--chart-grid))" }} content={({ active, payload }) => {
          const p = payload?.[0]?.payload as Record<string, string | number> | undefined;
          if (!active || !p) return null;
          return (
            <div className="sombra-flutuante min-w-40 rounded-[12px] border border-border bg-popover px-3 py-2.5 text-sm text-popover-foreground">
              <p className="font-medium first-letter:uppercase">{mesAno(String(p.mes))}</p>
              {series.map((s) => (
                <p key={s.chave} className="mt-1 flex items-center gap-2 text-muted-foreground">
                  <span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: `hsl(var(${s.cor}))` }} />{s.nome}
                  <span className="ml-auto pl-3 font-semibold tabular-nums text-foreground">{formato(Number(p[s.chave]))}</span>
                </p>
              ))}
            </div>
          );
        }} />
        {series.map((s, i) => (
          <Bar key={s.chave} dataKey={s.chave} fill={`var(--color-${s.chave})`} stackId={empilhar ? "a" : undefined} radius={empilhar && i < series.length - 1 ? 0 : [4, 4, 0, 0]}
            stroke={empilhar ? "hsl(var(--card))" : undefined} strokeWidth={empilhar ? 1 : 0} maxBarSize={28} isAnimationActive={false} />
        ))}
      </BarChart>
    </ChartContainer>
  );
}
