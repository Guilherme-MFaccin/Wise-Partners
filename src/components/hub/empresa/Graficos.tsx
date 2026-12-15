import { Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

// Gráficos da área da empresa (11/12/2026), carregados sob demanda pelas telas: o radar da maturidade por pilar (Plano)
// e a linha da nota geral nas autoavaliações (Minha empresa). Série principal em --chart-1; os dados chegam prontos.

const configRadar = { nota: { label: "Nota", color: "hsl(var(--chart-1))" } } satisfies ChartConfig;

// Rótulo do eixo em até duas linhas, para nomes longos (Engenharia de Remuneração) não saírem do gráfico
function RotuloPilar({ x, y, textAnchor, payload }: { x?: number; y?: number; textAnchor?: string; payload?: { value: string } }) {
  const palavras = String(payload?.value ?? "").split(" ");
  const linhas: string[] = [];
  for (const p of palavras) {
    const ult = linhas[linhas.length - 1];
    if (ult && (ult + " " + p).length <= 13) linhas[linhas.length - 1] = ult + " " + p; else linhas.push(p);
  }
  const ys = Number(y) - ((linhas.length - 1) * 14) / 2;
  return (
    <text x={x} y={ys} textAnchor={textAnchor as "start" | "middle" | "end" | undefined} fill="hsl(var(--chart-axis))" fontSize={11}>
      {linhas.map((l, i) => <tspan key={i} x={x} dy={i === 0 ? 4 : 14}>{l}</tspan>)}
    </text>
  );
}

/** Radar da maturidade por pilar (nota de 0 a `max`: 100 nos planos antigos, 3 na rubrica do Wise 360) */
export function RadarPilares({ dados, resumo, max = 100 }: { dados: { pilar: string; nota: number }[]; resumo: string; max?: number }) {
  return (
    <ChartContainer config={configRadar} className="mx-auto aspect-square h-[280px] w-full max-w-[380px] sm:h-[340px]" role="img" aria-label={resumo}>
      <RadarChart data={dados} outerRadius={dados.length > 6 ? "56%" : "72%"} margin={{ top: 16, right: 36, bottom: 16, left: 36 }}>
        <ChartTooltip cursor={false} content={<ChartTooltipContent formatter={(v) => <span className="font-semibold tabular-nums">{String(v)} de {max}</span>} />} />
        <PolarGrid stroke="hsl(var(--chart-grid))" />
        <PolarRadiusAxis domain={[0, max]} tick={false} axisLine={false} tickCount={max <= 5 ? max + 1 : 5} />
        <PolarAngleAxis dataKey="pilar" tick={RotuloPilar} />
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

const configSensibilidade = {
  efeito: { label: "Efeito na receita", color: "hsl(var(--chart-1))" },
  outros: { label: "Efeito na receita", color: "hsl(var(--chart-muted))" },
} satisfies ChartConfig;

/** Quanto a receita muda quando cada elo do motor melhora (em %). Os elos em destaque vão na cor principal. */
export function BarrasSensibilidade({ dados, resumo }: { dados: { elo: string; efeito: number; destaque?: boolean }[]; resumo: string }) {
  const altura = dados.length * 50 + 8;
  const max = Math.max(...dados.map((d) => d.efeito), 1);
  return (
    <ChartContainer config={configSensibilidade} className="w-full aspect-auto" style={{ height: altura }} role="img" aria-label={resumo}>
      <BarChart data={dados} layout="vertical" margin={{ left: 0, right: 48, top: 18, bottom: 0 }} barSize={12} barCategoryGap={0}>
        <XAxis type="number" domain={[0, max]} hide />
        <YAxis type="category" dataKey="elo" hide />
        <ChartTooltip cursor={{ fill: "hsl(var(--chart-grid))" }}
          content={<ChartTooltipContent hideIndicator formatter={(v) => <span className="tabular-nums">Receita sobe {Number(v).toLocaleString("pt-BR")}%</span>} />} />
        <Bar dataKey="efeito" radius={4} background={{ fill: "hsl(var(--muted))", radius: 4 }} isAnimationActive={false}>
          {dados.map((d) => <Cell key={d.elo} fill={d.destaque ? "var(--color-efeito)" : "var(--color-outros)"} />)}
          <LabelList dataKey="elo" position="top" content={({ x, y, value }) => (
            <text x={Number(x)} y={Number(y) - 6} fill="hsl(var(--chart-axis))" fontSize={12}>{String(value)}</text>
          )} />
          <LabelList dataKey="efeito" position="right" className="fill-foreground" fontSize={12}
            formatter={(v: number) => `+${v.toLocaleString("pt-BR")}%`} />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
