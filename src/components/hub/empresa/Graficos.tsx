import { CartesianGrid, Line, LineChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

// Gráficos da área da empresa (11/12/2026), carregados sob demanda pelas telas: o radar da maturidade por pilar (Plano)
// e a linha da nota geral nas autoavaliações (Minha empresa). Série principal em --chart-1; os dados chegam prontos.

const configRadar = { nota: { label: "Nota", color: "hsl(var(--chart-1))" } } satisfies ChartConfig;

/** Radar da maturidade por pilar (nota de 0 a 100) */
export function RadarPilares({ dados, resumo }: { dados: { pilar: string; nota: number }[]; resumo: string }) {
  return (
    <ChartContainer config={configRadar} className="mx-auto aspect-square h-[280px] w-full max-w-[380px] sm:h-[340px]" role="img" aria-label={resumo}>
      <RadarChart data={dados} outerRadius="72%" margin={{ top: 8, right: 24, bottom: 8, left: 24 }}>
        <ChartTooltip cursor={false} content={<ChartTooltipContent formatter={(v) => <span className="font-semibold tabular-nums">{String(v)} de 100</span>} />} />
        <PolarGrid stroke="hsl(var(--chart-grid))" />
        <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} tickCount={5} />
        <PolarAngleAxis dataKey="pilar" tick={{ fill: "hsl(var(--chart-axis))", fontSize: 12 }} />
        <Radar dataKey="nota" stroke="var(--color-nota)" strokeWidth={2} fill="var(--color-nota)" fillOpacity={0.18}
          dot={{ r: 3, fill: "var(--color-nota)", fillOpacity: 1 }} isAnimationActive={false} />
      </RadarChart>
    </ChartContainer>
  );
}

const configLinha = { valor: { label: "Nota geral", color: "hsl(var(--chart-1))" } } satisfies ChartConfig;

/** Linha da nota geral (0 a 100%) em cada autoavaliação */
export function LinhaEvolucao({ pontos, resumo }: { pontos: { rotulo: string; valor: number }[]; resumo: string }) {
  return (
    <ChartContainer config={configLinha} className="h-[220px] w-full sm:h-[240px]" role="img" aria-label={resumo}>
      <LineChart data={pontos} margin={{ left: -16, right: 12, top: 12, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="hsl(var(--chart-grid))" />
        <XAxis dataKey="rotulo" tickLine={false} axisLine={false} tick={{ fill: "hsl(var(--chart-axis))", fontSize: 12 }} interval="preserveStartEnd" />
        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} tick={{ fill: "hsl(var(--chart-axis))", fontSize: 12 }}
          tickFormatter={(v: number) => `${v}%`} />
        <ChartTooltip cursor={{ stroke: "hsl(var(--chart-grid))" }}
          content={<ChartTooltipContent formatter={(v) => <span className="font-semibold tabular-nums">Nota geral {String(v)}%</span>} />} />
        <Line dataKey="valor" type="linear" stroke="var(--color-valor)" strokeWidth={2.5} dot={{ r: 4, fill: "var(--color-valor)" }} activeDot={{ r: 5 }} isAnimationActive={false} />
      </LineChart>
    </ChartContainer>
  );
}
