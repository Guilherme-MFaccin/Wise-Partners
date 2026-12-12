import { useState } from "react";
import { Bar, BarChart, LabelList, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

// Nota por pilar (0 a 100) da autoavaliação, em barras horizontais na ordem da configuração.
// O banco entrega as notas prontas (responder_diagnostico_rapido); aqui só se escolhe a frase de leitura.
type Pilar = { id: string; rotulo: string; nota: number };

const config = { nota: { label: "Nota do pilar", color: "hsl(var(--chart-1))" } } satisfies ChartConfig;

function leitura(pilares: Pilar[]) {
  if (pilares.length < 2) return "Nota do pilar avaliado";
  const ordem = [...pilares].sort((a, b) => b.nota - a.nota);
  const forte = ordem[0], fraco = ordem[ordem.length - 1];
  if (forte.nota === fraco.nota) return "Os pilares estão no mesmo patamar";
  return `${forte.rotulo} está mais forte; ${fraco.rotulo} pede atenção primeiro`;
}

export function GraficoPilares({ pilares }: { pilares: Pilar[] }) {
  const [verDados, setVerDados] = useState(false);
  if (!pilares.length) return null;
  const altura = Math.max(120, pilares.length * 44 + 16);
  const resumo = pilares.map((p) => `${p.rotulo} ${Math.round(p.nota)} de 100`).join(", ");
  return (
    <section aria-labelledby="pilares-titulo" className="min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 id="pilares-titulo" className="text-[1.0625rem] font-semibold tracking-[-0.01em]">{leitura(pilares)}</h3>
          <p className="mt-1 text-xs text-muted-foreground">Nota de cada pilar, de 0 a 100.</p>
        </div>
        <button type="button" onClick={() => setVerDados((v) => !v)} aria-expanded={verDados}
          className="rounded-md text-sm font-medium text-menta-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {verDados ? "Ver gráfico" : "Ver dados"}
        </button>
      </div>
      {verDados ? (
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="text-left text-muted-foreground"><th className="py-1 font-medium">Pilar</th><th className="py-1 text-right font-medium">Nota</th></tr>
          </thead>
          <tbody>
            {pilares.map((p) => (
              <tr key={p.id} className="border-t border-white/5">
                <td className="py-1.5">{p.rotulo}</td>
                <td className="py-1.5 text-right tabular-nums">{Math.round(p.nota)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <ChartContainer config={config} className="mt-3 w-full aspect-auto" style={{ height: altura }} role="img"
          aria-label={`Nota por pilar: ${resumo}.`}>
          <BarChart data={pilares} layout="vertical" margin={{ left: 0, right: 40, top: 4, bottom: 4 }} barCategoryGap={10}>
            <XAxis type="number" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} hide />
            <YAxis type="category" dataKey="rotulo" tickLine={false} axisLine={false} width={96}
              tick={{ fill: "hsl(var(--chart-axis))", fontSize: 12 }} />
            <ChartTooltip cursor={{ fill: "hsl(var(--chart-grid))" }}
              content={<ChartTooltipContent hideIndicator formatter={(v) => <span className="tabular-nums">Nota {Math.round(Number(v))} de 100</span>} />} />
            <Bar dataKey="nota" fill="var(--color-nota)" radius={4} background={{ fill: "hsl(var(--muted))", radius: 4 }}
              isAnimationActive={false}>
              <LabelList dataKey="nota" position="right" offset={8} className="fill-foreground"
                formatter={(v: number) => Math.round(v)} fontSize={12} fontWeight={600} />
            </Bar>
          </BarChart>
        </ChartContainer>
      )}
    </section>
  );
}
